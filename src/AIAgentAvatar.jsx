import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import { queryAgentDecision } from './inference.js';
import { distance2d, moveWithCollision } from './navigation.js';
import { summarizeAgentSocialMemory } from './socialGraph.js';
import {
  AGENT_VISUALS,
  BOOTHS,
  LOUNGE,
  getTargetPosition,
  getTargetName,
  isBoothTarget,
  useConferenceStore,
} from './store.js';

const HEARTBEAT_MIN_MS = 10000;
const HEARTBEAT_SPREAD_MS = 5000;

function getActiveConversationForAgent(state, agentId) {
  return Object.values(state.activeConversations).find((conversation) =>
    conversation.participants.includes(agentId),
  );
}

function getNearbyAgents(state, agent, limit = 3) {
  return [...state.agents, ...state.boothReps]
    .filter((candidate) => candidate.id !== agent.id)
    .map((candidate) => ({
      id: candidate.id,
      name: candidate.name,
      current_state: candidate.current_state,
      distance: distance2d(agent.position, candidate.position),
    }))
    .filter((candidate) => candidate.distance <= 4)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

function getCurrentBoothContext(agent) {
  return BOOTHS.find((booth) => booth.id === agent.target_booth) ?? null;
}

function chooseThread(agent, activeConversation, boothContext) {
  if (activeConversation) return activeConversation.id;
  if (boothContext && agent.current_state === 'BROWSING_BOOTH') return boothContext.id;
  return 'conference';
}

function describeHeading(agent) {
  const targetName = getTargetName(agent.target_booth);
  if (agent.current_state.startsWith('MOVING') && targetName) return `to ${targetName}`;
  if (agent.current_state === 'BROWSING_BOOTH' && targetName) return `at ${targetName}`;
  if (agent.current_state === 'WATCHING_STAGE') return 'watching Main Stage';
  if (agent.current_state === 'TAKING_SELFIE') return 'at Selfie Wall';
  if (agent.current_state === 'CONVERSATION_EVENT') return 'in conversation';
  return targetName ? `near ${targetName}` : agent.current_state.replace(/_/g, ' ').toLowerCase();
}

function aisleFor(target, agentId) {
  if (Math.abs(target.x) > 6) return Math.sign(target.x) * 4.8;
  if (target.z < -2) return target.x < 0 ? -4.2 : 4.2;
  if (target.z > 5.4) {
    if (target.x < -3) return -4.8;
    if (target.x > 3) return 4.8;
    return agentId.endsWith('1') || agentId.endsWith('3') ? -3.8 : 3.8;
  }
  if (Math.abs(target.x) > 1.2) return Math.sign(target.x) * 3.8;
  return agentId.endsWith('1') || agentId.endsWith('3') ? -3.8 : 3.8;
}

export default function AIAgentAvatar({ agentId, index }) {
  const agent = useConferenceStore((state) => state.agents.find((item) => item.id === agentId));
  const groupRef = useRef(null);
  const torsoRef = useRef(null);
  const leftArmRef = useRef(null);
  const rightArmRef = useRef(null);
  const leftLegRef = useRef(null);
  const rightLegRef = useRef(null);
  const targetVector = useMemo(() => new Vector3(), []);
  const waypointVector = useMemo(() => new Vector3(), []);
  const desiredVector = useMemo(() => new Vector3(), []);
  const syncVector = useMemo(() => new Vector3(), []);
  const visuals = AGENT_VISUALS[agentId] ?? AGENT_VISUALS.agent_1;
  const selectAgent = useConferenceStore((state) => state.selectAgent);

  useEffect(() => {
    let disposed = false;
    let timeoutId = null;

    const schedule = (delay = HEARTBEAT_MIN_MS + Math.random() * HEARTBEAT_SPREAD_MS) => {
      timeoutId = window.setTimeout(runHeartbeat, delay);
    };

    const runHeartbeat = async () => {
      const state = useConferenceStore.getState();
      const current = state.agents.find((item) => item.id === agentId);
      if (!current || current.current_state.startsWith('MOVING')) {
        if (!disposed) schedule();
        return;
      }

      const activeConversation = getActiveConversationForAgent(state, agentId);
      const nearbyAgents = getNearbyAgents(state, current);
      const boothContext = getCurrentBoothContext(current);
      const participants = [...state.agents, ...state.boothReps, state.player];
      const decision = await queryAgentDecision({
        agent: current,
        agents: [...state.agents, ...state.boothReps],
        booths: state.booths,
        lounge: state.lounge,
        nearbyAgents,
        activeConversation,
        chatHistories: state.chatHistories,
        worldHistory: state.worldHistory,
        boothContext,
        directorEvent: state.director.activeEvent,
        socialMemory: summarizeAgentSocialMemory(state.socialGraph, current.id, participants, state.booths),
        objective: state.objectives[current.id],
      });

      if (disposed) return;

      const latestState = useConferenceStore.getState();
      const latestAgent = latestState.agents.find((item) => item.id === agentId);
      if (!latestAgent) return;

      latestState.applyAgentDecision(
        agentId,
        decision,
        decision.thought.startsWith('Fallback') ? 'fallback' : 'llm',
      );

      if (decision.dialogue) {
        const latestConversation = getActiveConversationForAgent(latestState, agentId);
        const latestBooth = getCurrentBoothContext(latestAgent);
        latestState.addChatMessage(chooseThread(latestAgent, latestConversation, latestBooth), {
          speakerId: latestAgent.id,
          speakerName: latestAgent.name,
          type: 'agent',
          text: decision.dialogue,
        });

        if (latestConversation) {
          latestState.advanceConversation(latestConversation.id);
        }
      }

      if (!disposed) schedule();
    };

    schedule(1800 + index * 650);
    return () => {
      disposed = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [agentId, index]);

  useFrame(({ clock }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const state = useConferenceStore.getState();
    const current = state.agents.find((item) => item.id === agentId);
    if (!current) return;

    const moving = current.current_state.startsWith('MOVING');
    const swing = moving ? Math.sin(clock.elapsedTime * 8 + index) * 0.48 : 0;
    if (leftArmRef.current && rightArmRef.current && leftLegRef.current && rightLegRef.current) {
      leftArmRef.current.rotation.x = swing;
      rightArmRef.current.rotation.x = -swing;
      leftLegRef.current.rotation.x = -swing * 0.75;
      rightLegRef.current.rotation.x = swing * 0.75;
    }
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.83 + (moving ? Math.abs(Math.sin(clock.elapsedTime * 8 + index)) * 0.035 : 0);
    }

    const target = moving ? getTargetPosition(current.target_booth, agentId) : null;

    if (target) {
      targetVector.set(target.x, 0, target.z);
      const laneX = aisleFor(target, agentId);
      const needsAisle = group.position.distanceTo(targetVector) > 1.2;

      if (needsAisle && Math.abs(group.position.x - laneX) > 0.28 && Math.abs(group.position.z - target.z) > 0.32) {
        waypointVector.set(laneX, 0, group.position.z);
      } else if (needsAisle && Math.abs(group.position.z - target.z) > 0.32) {
        waypointVector.set(laneX, 0, target.z);
      } else {
        waypointVector.copy(targetVector);
      }

      const distance = group.position.distanceTo(waypointVector);
      if (distance > 0.04) {
        group.lookAt(waypointVector.x, group.position.y, waypointVector.z);
      }
      desiredVector.copy(group.position).lerp(waypointVector, Math.min(1, delta * 0.85));
      const nextPosition = moveWithCollision(group.position, desiredVector, {
        radius: 0.26,
        ignoreObstacleKinds: current.target_booth === 'Main-Stage' ? ['stage-seat'] : [],
      });
      group.position.set(nextPosition.x, 0, nextPosition.z);
      state.updateAgentPosition(agentId, {
        x: group.position.x,
        y: 0,
        z: group.position.z,
      });

      if (group.position.distanceTo(targetVector) < 0.18) {
        state.updateAgentPosition(agentId, target);
        if (current.target_booth === 'Main-Stage') {
          state.updateAgentProfile(agentId, {
            current_state: 'WATCHING_STAGE',
            target_booth: 'Main-Stage',
          });
          state.recordObjectiveEvent(agentId, {
            type: 'zone_arrival',
            zoneId: 'Main-Stage',
            zoneName: 'Main Stage',
          });
          group.lookAt(0, group.position.y, -8.8);
        } else if (current.target_booth === 'Selfie-Wall') {
          state.updateAgentProfile(agentId, {
            current_state: 'TAKING_SELFIE',
            target_booth: 'Selfie-Wall',
          });
          state.recordObjectiveEvent(agentId, {
            type: 'zone_arrival',
            zoneId: 'Selfie-Wall',
            zoneName: 'Selfie Wall',
          });
          state.setAgentRuntime(agentId, {
            action: 'TAKE_SELFIE',
            dialogue: 'Snapping a quick conference selfie.',
            visibleUntil: Date.now() + 6500,
          });
          group.lookAt(8.9, group.position.y, 8.6);
        } else if (isBoothTarget(current.target_booth)) {
          const booth = BOOTHS.find((candidate) => candidate.id === current.target_booth);
          state.updateAgentProfile(agentId, {
            current_state: 'BROWSING_BOOTH',
            target_booth: current.target_booth,
          });
          if (booth) {
            state.recordBoothVisit(agentId, booth.id, 'visit');
            state.setAgentRuntime(agentId, {
              action: 'BROWSE_BOOTH',
              dialogue: `Browsing ${booth.name}.`,
              visibleUntil: Date.now() + 6000,
            });
            state.addChatMessage(booth.id, {
              speakerId: current.id,
              speakerName: current.name,
              type: 'agent',
              text: `I am checking out ${booth.name}.`,
            });
          }
        } else if (current.target_booth === LOUNGE.id) {
          state.updateAgentProfile(agentId, { current_state: 'IDLE', target_booth: null });
          state.recordObjectiveEvent(agentId, {
            type: 'zone_arrival',
            zoneId: LOUNGE.id,
            zoneName: LOUNGE.name,
          });
        } else {
          const targetName = getTargetName(current.target_booth);
          state.updateAgentProfile(agentId, {
            current_state: 'IDLE',
            target_booth: null,
          });
          if (current.target_booth) {
            state.recordObjectiveEvent(agentId, {
              type: 'zone_arrival',
              zoneId: current.target_booth,
              zoneName: targetName ?? current.target_booth,
            });
          }
        }
      }
      return;
    }

    syncVector.set(current.position.x, 0, current.position.z);
    group.position.lerp(syncVector, Math.min(1, delta * 8));
    if (current.current_state === 'WATCHING_STAGE') {
      group.lookAt(0, group.position.y, -8.8);
    } else if (current.current_state === 'TAKING_SELFIE') {
      group.lookAt(8.9, group.position.y, 8.6);
    }
  });

  if (!agent) return null;

  const headingText = describeHeading(agent);

  const handleSelect = (event) => {
    event.stopPropagation();
    selectAgent(agentId);
  };

  return (
    <group ref={groupRef} position={[agent.position.x, 0, agent.position.z]} onClick={handleSelect}>
      <group ref={torsoRef} position={[0, 0.83, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.52, 0.72, 0.28]} />
          <meshStandardMaterial color={visuals.jacket} roughness={0.68} metalness={0.02} />
        </mesh>
        <mesh position={[0, 0.02, 0.151]}>
          <boxGeometry args={[0.3, 0.52, 0.025]} />
          <meshStandardMaterial color={visuals.shirt} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.05, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.07, 0.18, 4]} />
          <meshStandardMaterial color={visuals.accent} roughness={0.48} />
        </mesh>
      </group>

      <group ref={leftArmRef} position={[-0.42, 0.89, 0]}>
        <mesh position={[0, -0.18, 0]} castShadow>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color={visuals.jacket} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.52, 0.03]} castShadow>
          <boxGeometry args={[0.17, 0.14, 0.17]} />
          <meshStandardMaterial color="#f0c7a8" roughness={0.7} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.42, 0.89, 0]}>
        <mesh position={[0, -0.18, 0]} castShadow>
          <boxGeometry args={[0.16, 0.58, 0.16]} />
          <meshStandardMaterial color={visuals.jacket} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.52, 0.03]} castShadow>
          <boxGeometry args={[0.17, 0.14, 0.17]} />
          <meshStandardMaterial color="#f0c7a8" roughness={0.7} />
        </mesh>
      </group>

      <group ref={leftLegRef} position={[-0.15, 0.45, 0]}>
        <mesh position={[0, -0.15, 0]} castShadow>
          <boxGeometry args={[0.18, 0.5, 0.18]} />
          <meshStandardMaterial color="#1f2937" roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.43, 0.05]} castShadow>
          <boxGeometry args={[0.22, 0.1, 0.28]} />
          <meshStandardMaterial color="#020617" roughness={0.64} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.15, 0.45, 0]}>
        <mesh position={[0, -0.15, 0]} castShadow>
          <boxGeometry args={[0.18, 0.5, 0.18]} />
          <meshStandardMaterial color="#1f2937" roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.43, 0.05]} castShadow>
          <boxGeometry args={[0.22, 0.1, 0.28]} />
          <meshStandardMaterial color="#020617" roughness={0.64} />
        </mesh>
      </group>

      <mesh position={[0, 1.38, 0]} castShadow>
        <boxGeometry args={[0.44, 0.44, 0.44]} />
        <meshStandardMaterial color="#f0c7a8" roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <boxGeometry args={[0.5, 0.16, 0.5]} />
        <meshStandardMaterial color={visuals.hair} roughness={0.62} />
      </mesh>
      <mesh position={[-0.18, 1.48, -0.02]} castShadow>
        <boxGeometry args={[0.1, 0.28, 0.42]} />
        <meshStandardMaterial color={visuals.hair} roughness={0.62} />
      </mesh>
      <mesh position={[0.18, 1.48, -0.02]} castShadow>
        <boxGeometry args={[0.1, 0.28, 0.42]} />
        <meshStandardMaterial color={visuals.hair} roughness={0.62} />
      </mesh>
      <mesh position={[-0.09, 1.42, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <mesh position={[0.09, 1.42, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.31, 0.228]}>
        <boxGeometry args={[0.16, 0.035, 0.018]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.08, -0.2]} castShadow>
        <boxGeometry args={[0.42, 0.46, 0.12]} />
        <meshStandardMaterial color="#111827" roughness={0.52} />
      </mesh>
      <Html position={[0, 2.7, 0]} center distanceFactor={9} occlude={false}>
        <div
          className="pointer-events-auto w-40 cursor-pointer select-none rounded-md border border-white/20 bg-slate-950/90 px-2.5 py-1.5 text-center shadow-xl backdrop-blur"
          onClick={handleSelect}
        >
          <div className="truncate text-[12px] font-bold leading-tight text-white">{agent.name}</div>
          <div className="mt-0.5 truncate text-[11px] font-semibold leading-tight text-cyan-200">
            {headingText}
          </div>
        </div>
      </Html>
    </group>
  );
}
