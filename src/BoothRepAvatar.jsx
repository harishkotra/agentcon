import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { queryBoothRepDecision } from './inference.js';
import { AGENT_VISUALS, getBoothById, useConferenceStore } from './store.js';

function getActiveConversationForRep(state, repId) {
  return Object.values(state.activeConversations).find((conversation) =>
    conversation.participants.includes(repId),
  );
}

function shortBoothName(name) {
  return String(name ?? '').replace(/\s+Booth$/i, '');
}

export default function BoothRepAvatar({ repId, index }) {
  const rep = useConferenceStore((state) => state.boothReps.find((item) => item.id === repId));
  const groupRef = useRef(null);
  const torsoRef = useRef(null);
  const lastReplyKey = useRef('');
  const selectAgent = useConferenceStore((state) => state.selectAgent);
  const visuals = AGENT_VISUALS[repId] ?? AGENT_VISUALS.agent_1;
  const booth = getBoothById(rep?.booth_id);

  useEffect(() => {
    let disposed = false;
    let timeoutId = null;

    const schedule = (delay = 4200 + index * 350) => {
      timeoutId = window.setTimeout(runRepLoop, delay);
    };

    const runRepLoop = async () => {
      const state = useConferenceStore.getState();
      const currentRep = state.boothReps.find((item) => item.id === repId);
      if (!currentRep) return;

      const activeConversation = getActiveConversationForRep(state, repId);
      const messages = activeConversation ? state.chatHistories[activeConversation.id] ?? [] : [];
      const lastMessage = messages[messages.length - 1];

      if (
        !activeConversation ||
        !lastMessage ||
        lastMessage.speakerId === repId ||
        lastMessage.speakerId === 'system'
      ) {
        if (!disposed) schedule(3600);
        return;
      }

      const replyKey = `${activeConversation.id}:${lastMessage.id}`;
      if (lastReplyKey.current === replyKey) {
        if (!disposed) schedule(3000);
        return;
      }
      lastReplyKey.current = replyKey;

      const assignedBooth = getBoothById(currentRep.booth_id);
      const decision = await queryBoothRepDecision({
        rep: currentRep,
        booth: assignedBooth,
        activeConversation,
        chatHistories: state.chatHistories,
        worldHistory: state.worldHistory,
        directorEvent: state.director.activeEvent,
      });

      if (disposed) return;

      const latestState = useConferenceStore.getState();
      latestState.setAgentRuntime(repId, {
        action: decision.action,
        thought: decision.thought,
        dialogue: decision.dialogue,
        visibleUntil: Date.now() + 8000,
        lastHeartbeatAt: Date.now(),
        lastError: null,
        lastDecisionSource: decision.thought.startsWith('Booth rep fallback') ? 'fallback' : 'llm',
      });

      if (decision.dialogue) {
        latestState.addChatMessage(activeConversation.id, {
          speakerId: currentRep.id,
          speakerName: currentRep.name,
          type: 'agent',
          text: decision.dialogue,
        });
        latestState.advanceConversation(activeConversation.id);
      }

      if (!disposed) schedule(4200);
    };

    schedule();
    return () => {
      disposed = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [repId, index]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group || !booth) return;
    group.lookAt(booth.visitPosition?.x ?? booth.position.x, 0, booth.visitPosition?.z ?? booth.position.z + 1);
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.83 + Math.sin(clock.elapsedTime * 2 + index) * 0.012;
    }
  });

  if (!rep || !booth) return null;

  const handleSelect = (event) => {
    event.stopPropagation();
    selectAgent(repId);
  };

  return (
    <group ref={groupRef} position={[rep.position.x, 0, rep.position.z]} onClick={handleSelect}>
      <group ref={torsoRef} position={[0, 0.83, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.54, 0.72, 0.28]} />
          <meshStandardMaterial color={visuals.jacket} roughness={0.68} metalness={0.02} />
        </mesh>
        <mesh position={[0, 0.03, 0.151]}>
          <boxGeometry args={[0.32, 0.5, 0.025]} />
          <meshStandardMaterial color={visuals.shirt} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.12, 0.18]}>
          <boxGeometry args={[0.22, 0.18, 0.035]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.15, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.012, 8, 22]} />
          <meshStandardMaterial color={visuals.accent} roughness={0.4} />
        </mesh>
      </group>

      <mesh position={[-0.42, 0.73, 0]} castShadow>
        <boxGeometry args={[0.16, 0.56, 0.16]} />
        <meshStandardMaterial color={visuals.jacket} roughness={0.7} />
      </mesh>
      <mesh position={[0.42, 0.73, 0]} castShadow>
        <boxGeometry args={[0.16, 0.56, 0.16]} />
        <meshStandardMaterial color={visuals.jacket} roughness={0.7} />
      </mesh>
      <mesh position={[-0.14, 0.25, 0]} castShadow>
        <boxGeometry args={[0.18, 0.48, 0.18]} />
        <meshStandardMaterial color="#111827" roughness={0.72} />
      </mesh>
      <mesh position={[0.14, 0.25, 0]} castShadow>
        <boxGeometry args={[0.18, 0.48, 0.18]} />
        <meshStandardMaterial color="#111827" roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <boxGeometry args={[0.44, 0.44, 0.44]} />
        <meshStandardMaterial color="#f0c7a8" roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <boxGeometry args={[0.5, 0.16, 0.5]} />
        <meshStandardMaterial color={visuals.hair} roughness={0.62} />
      </mesh>
      <mesh position={[-0.1, 1.43, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <mesh position={[0.1, 1.43, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <mesh position={[0.22, 1.31, 0.22]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.18, 0.035, 0.018]} />
        <meshStandardMaterial color="#111827" roughness={0.4} />
      </mesh>

      <Html position={[0, 2.55, 0]} center distanceFactor={9} occlude={false}>
        <div
          className="pointer-events-auto w-40 cursor-pointer select-none rounded-md border border-emerald-200/25 bg-slate-950/90 px-2.5 py-1.5 text-center shadow-xl backdrop-blur"
          onClick={handleSelect}
        >
          <div className="truncate text-[12px] font-bold leading-tight text-white">{rep.name}</div>
          <div className="mt-0.5 truncate text-[11px] font-semibold leading-tight text-emerald-200">
            {shortBoothName(booth.name)} rep
          </div>
        </div>
      </Html>
    </group>
  );
}
