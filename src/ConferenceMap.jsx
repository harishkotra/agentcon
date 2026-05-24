import { Html, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Mesh, Vector3 } from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import AIAgentAvatar from './AIAgentAvatar.jsx';
import BoothRepAvatar from './BoothRepAvatar.jsx';
import { FLOOR_LIMITS, distance2d, moveWithCollision } from './navigation.js';
import { BOOTHS, LOUNGE, STAGE_SEATS, useConferenceStore } from './store.js';
import { buildTopicHeatmapPoints } from './topicHeatmap.js';

BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
Mesh.prototype.raycast = acceleratedRaycast;

function Floor() {
  const floorRef = useRef(null);

  useEffect(() => {
    const geometry = floorRef.current?.geometry;
    geometry?.computeBoundsTree?.();
    return () => geometry?.disposeBoundsTree?.();
  }, []);

  return (
    <group>
      <mesh ref={floorRef} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 24, 72, 72]} />
        <meshStandardMaterial color="#242b33" roughness={0.82} metalness={0.04} />
      </mesh>
      <gridHelper args={[24, 24, '#64748b', '#334155']} position={[0, 0.012, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 1.6]}>
        <planeGeometry args={[3.8, 20]} />
        <meshBasicMaterial color="#1e293b" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 11.15]}>
        <planeGeometry args={[6.5, 1.25]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.82} />
      </mesh>
    </group>
  );
}

function TopicHeatmap() {
  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);
  const player = useConferenceStore((state) => state.player);
  const booths = useConferenceStore((state) => state.booths);
  const activeConversations = useConferenceStore((state) => state.activeConversations);
  const chatHistories = useConferenceStore((state) => state.chatHistories);
  const socialGraph = useConferenceStore((state) => state.socialGraph);
  const boothMetrics = useConferenceStore((state) => state.boothMetrics);
  const director = useConferenceStore((state) => state.director);

  const points = useMemo(
    () =>
      buildTopicHeatmapPoints({
        agents,
        boothReps,
        player,
        booths,
        activeConversations,
        chatHistories,
        socialGraph,
        boothMetrics,
        director,
      }),
    [agents, boothReps, player, booths, activeConversations, chatHistories, socialGraph, boothMetrics, director],
  );

  return (
    <group>
      {points.map((point) => {
        const radius = 1.0 + point.intensity * 1.25;
        const opacity = 0.12 + point.intensity * 0.26;
        return (
          <group key={point.id} position={[point.x, 0, point.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]} renderOrder={1}>
              <circleGeometry args={[radius, 48]} />
              <meshBasicMaterial
                color={point.primaryTopic.color}
                transparent
                opacity={opacity}
                depthWrite={false}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]} renderOrder={2}>
              <ringGeometry args={[radius * 0.88, radius, 48]} />
              <meshBasicMaterial
                color={point.primaryTopic.color}
                transparent
                opacity={Math.min(0.7, opacity + 0.18)}
                depthWrite={false}
              />
            </mesh>
            <Html position={[0, 0.16, 0]} center distanceFactor={15}>
              <div
                className="pointer-events-none whitespace-nowrap rounded-md border border-white/15 bg-slate-950/82 px-2 py-1 text-[10px] font-semibold text-white shadow-lg"
                style={{ boxShadow: `0 0 18px ${point.primaryTopic.color}55` }}
              >
                <span style={{ color: point.primaryTopic.color }}>{point.primaryTopic.label}</span>
                <span className="ml-1 text-slate-300">{point.label}</span>
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function Booth({ booth }) {
  const propColor = booth.color;

  return (
    <group position={[booth.position.x, 0, booth.position.z]}>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[booth.size.x + 0.75, 0.04, booth.size.z + 0.75]} />
        <meshBasicMaterial color={booth.color} transparent opacity={0.18} />
      </mesh>
      <mesh position={[0, booth.size.y / 2, -booth.size.z / 2]} castShadow receiveShadow>
        <boxGeometry args={[booth.size.x, booth.size.y, 0.18]} />
        <meshStandardMaterial color={booth.color} roughness={0.58} metalness={0.08} />
      </mesh>
      <mesh position={[-booth.size.x / 2, booth.size.y / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, booth.size.y, booth.size.z]} />
        <meshStandardMaterial color={booth.color} roughness={0.6} metalness={0.05} />
      </mesh>
      <mesh position={[booth.size.x / 2, booth.size.y / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, booth.size.y, booth.size.z]} />
        <meshStandardMaterial color={booth.color} roughness={0.6} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.36, 0.48]} castShadow receiveShadow>
        <boxGeometry args={[booth.size.x * 0.82, 0.72, 0.48]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.56} metalness={0.03} />
      </mesh>
      <mesh position={[0, 0.76, 0.23]} castShadow>
        <boxGeometry args={[booth.size.x * 0.7, 0.08, 0.42]} />
        <meshStandardMaterial color="#0f172a" roughness={0.42} />
      </mesh>
      <mesh position={[0, 1.48, -booth.size.z / 2 - 0.1]} castShadow>
        <boxGeometry args={[booth.size.x * 0.58, 0.78, 0.08]} />
        <meshStandardMaterial color="#0f172a" emissive={booth.color} emissiveIntensity={0.12} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.5, -booth.size.z / 2 - 0.16]}>
        <boxGeometry args={[booth.size.x * 0.48, 0.58, 0.035]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#0891b2" emissiveIntensity={0.28} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.08, -booth.size.z / 2 + 0.02]} castShadow>
        <boxGeometry args={[0.08, 0.5, 0.08]} />
        <meshStandardMaterial color="#020617" roughness={0.42} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.83, -booth.size.z / 2 + 0.02]} castShadow>
        <boxGeometry args={[0.55, 0.06, 0.24]} />
        <meshStandardMaterial color="#020617" roughness={0.42} metalness={0.25} />
      </mesh>
      {[-0.95, -0.65, -0.35].map((x, itemIndex) => (
        <mesh key={`brochure-${x}`} position={[x, 0.84 + itemIndex * 0.012, 0.45]} rotation={[0, 0.18, 0]}>
          <boxGeometry args={[0.24, 0.018, 0.34]} />
          <meshStandardMaterial color={itemIndex === 1 ? '#f8fafc' : propColor} roughness={0.62} />
        </mesh>
      ))}
      {[0.25, 0.47, 0.69].map((x, itemIndex) => (
        <mesh key={`sticker-${x}`} position={[x, 0.83 + itemIndex * 0.01, 0.25]} rotation={[0, -0.2, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.012, 16]} />
          <meshStandardMaterial color={itemIndex === 2 ? '#facc15' : propColor} roughness={0.58} />
        </mesh>
      ))}
      {[-1.25, 1.18].map((x, itemIndex) => (
        <group key={`swag-bag-${x}`} position={[x, 0.98, 0.2]} rotation={[0, itemIndex ? -0.16 : 0.16, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.42, 0.12]} />
            <meshStandardMaterial color={itemIndex ? '#f8fafc' : propColor} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <torusGeometry args={[0.14, 0.015, 6, 18, Math.PI]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[1.0, 0.98, 0.52]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.28, 14]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.42} transparent opacity={0.88} />
      </mesh>
      <mesh position={[1.0, 1.14, 0.52]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.05, 14]} />
        <meshStandardMaterial color={propColor} roughness={0.48} />
      </mesh>
      <mesh position={[-0.08, 0.9, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.018, 8, 28]} />
        <meshStandardMaterial color="#111827" roughness={0.48} />
      </mesh>
      <mesh position={[-0.08, 0.9, 0.55]}>
        <boxGeometry args={[0.18, 0.04, 0.08]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <mesh position={[0, booth.size.y + 0.18, -booth.size.z / 2 - 0.1]} castShadow>
        <boxGeometry args={[booth.size.x + 0.28, 0.36, 0.18]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <Html position={[0, booth.size.y + 0.52, -booth.size.z / 2 - 0.14]} center distanceFactor={11}>
        <div className="whitespace-nowrap rounded-md border border-white/25 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-white shadow-lg">
          {booth.name}
        </div>
      </Html>
    </group>
  );
}

function Chair({ x, z, rotation = 0, color = '#475569' }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.46, 0.12, 0.42]} />
        <meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.58, -0.16]} castShadow>
        <boxGeometry args={[0.46, 0.6, 0.1]} />
        <meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
      {[-0.16, 0.16].map((legX) =>
        [-0.12, 0.12].map((legZ) => (
          <mesh key={`${legX}-${legZ}`} position={[legX, 0.11, legZ]} castShadow>
            <boxGeometry args={[0.06, 0.22, 0.06]} />
            <meshStandardMaterial color="#111827" roughness={0.55} />
          </mesh>
        )),
      )}
    </group>
  );
}

function MainStage() {
  return (
    <group position={[0, 0, -8.8]}>
      <mesh position={[0, 0.24, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.6, 0.48, 2.5]} />
        <meshStandardMaterial color="#334155" roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[0, 1.65, -1.05]} castShadow>
        <boxGeometry args={[7.4, 2.4, 0.18]} />
        <meshStandardMaterial color="#020617" emissive="#1d4ed8" emissiveIntensity={0.2} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.65, -0.93]}>
        <boxGeometry args={[5.9, 1.55, 0.04]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} roughness={0.28} />
      </mesh>
      <mesh position={[-2.6, 0.78, 0.34]} castShadow>
        <boxGeometry args={[0.62, 1.08, 0.46]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
      <mesh position={[-2.6, 1.42, 0.31]} castShadow>
        <boxGeometry args={[0.78, 0.2, 0.52]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.52, 1.38]}>
        <boxGeometry args={[9.5, 0.06, 0.18]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.55} />
      </mesh>
      <Html position={[0, 2.95, -1.05]} center distanceFactor={14}>
        <div className="whitespace-nowrap rounded-md border border-cyan-200/40 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-cyan-100 shadow-lg">
          Main Stage
        </div>
      </Html>
      <group>
        {STAGE_SEATS.map((chair) => (
          <Chair
            key={chair.id}
            x={chair.x}
            z={chair.z + 8.8}
            rotation={Math.PI}
          />
        ))}
      </group>
    </group>
  );
}

function HighChair({ x, z, rotation = 0 }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.78, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.12, 12]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.52} />
      </mesh>
      <mesh position={[0, 1.02, -0.18]} castShadow>
        <boxGeometry args={[0.42, 0.34, 0.08]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.76, 8]} />
        <meshStandardMaterial color="#111827" roughness={0.42} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.22, 0.018, 6, 18]} />
        <meshStandardMaterial color="#111827" roughness={0.42} metalness={0.2} />
      </mesh>
    </group>
  );
}

function RoundTable({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.58, 0.58, 0.08, 24]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.7, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.08, 18]} />
        <meshStandardMaterial color="#0f172a" roughness={0.42} />
      </mesh>
      {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((rotation, index) => (
        <HighChair
          key={rotation}
          x={Math.cos(rotation) * 1.0}
          z={Math.sin(rotation) * 1.0}
          rotation={rotation + Math.PI}
        />
      ))}
    </group>
  );
}

function NetworkingLounge() {
  return (
    <group position={[LOUNGE.position.x, 0, LOUNGE.position.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[LOUNGE.radius, 64]} />
        <meshBasicMaterial color={LOUNGE.color} transparent opacity={0.26} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <torusGeometry args={[LOUNGE.radius, 0.025, 8, 80]} />
        <meshBasicMaterial color="#fcd34d" />
      </mesh>
      <RoundTable x={-1.15} z={-0.2} />
      <RoundTable x={1.15} z={0.55} />
      <RoundTable x={0.1} z={1.55} />
      <Html position={[0, 0.35, 0]} center distanceFactor={12}>
        <div className="rounded-md border border-amber-200/40 bg-slate-950/80 px-3 py-1 text-xs font-semibold text-amber-100 shadow-lg">
          Networking Lounge
        </div>
      </Html>
    </group>
  );
}

function EntryGate() {
  return (
    <group position={[0, 0, 11.2]}>
      <mesh position={[-2.8, 1.1, 0]} castShadow>
        <boxGeometry args={[0.28, 2.2, 0.28]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.52} />
      </mesh>
      <mesh position={[2.8, 1.1, 0]} castShadow>
        <boxGeometry args={[0.28, 2.2, 0.28]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.52} />
      </mesh>
      <mesh position={[0, 2.18, 0]} castShadow>
        <boxGeometry args={[5.9, 0.32, 0.38]} />
        <meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.16} roughness={0.46} />
      </mesh>
      <mesh position={[-1.2, 0.45, -0.6]} castShadow>
        <boxGeometry args={[1.4, 0.9, 0.48]} />
        <meshStandardMaterial color="#0f172a" roughness={0.52} />
      </mesh>
      <mesh position={[1.2, 0.45, -0.6]} castShadow>
        <boxGeometry args={[1.4, 0.9, 0.48]} />
        <meshStandardMaterial color="#0f172a" roughness={0.52} />
      </mesh>
      <Html position={[0, 2.62, 0]} center distanceFactor={14}>
        <div className="whitespace-nowrap rounded-md border border-cyan-200/40 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-cyan-100 shadow-lg">
          Entry Gate
        </div>
      </Html>
    </group>
  );
}

function SideVenueDetails() {
  return (
    <>
      <group position={[-6.8, 0, 6.2]}>
        {[-0.8, 0, 0.8].map((x, index) => (
          <mesh key={x} position={[x, 0.78, 0]} castShadow>
            <boxGeometry args={[0.48, 1.45, 0.08]} />
            <meshStandardMaterial color={index === 1 ? '#38bdf8' : '#e2e8f0'} roughness={0.58} />
          </mesh>
        ))}
        <Html position={[0, 1.75, 0]} center distanceFactor={12}>
          <div className="whitespace-nowrap rounded-md border border-white/25 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-white shadow-lg">
            Poster Walk
          </div>
        </Html>
      </group>
      <group position={[6.8, 0, 6.2]}>
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[2.1, 0.96, 0.58]} />
          <meshStandardMaterial color="#92400e" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.06, -0.22]} castShadow>
          <boxGeometry args={[2.3, 0.22, 0.18]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        {[-0.55, 0, 0.55].map((x) => (
          <mesh key={x} position={[x, 1.24, -0.25]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.24, 12]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.55} />
          </mesh>
        ))}
        <Html position={[0, 1.78, 0]} center distanceFactor={12}>
          <div className="whitespace-nowrap rounded-md border border-white/25 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-white shadow-lg">
            Coffee Bar
          </div>
        </Html>
      </group>
    </>
  );
}

function SelfieWall() {
  return (
    <group position={[8.9, 0, 8.6]}>
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 2.5, 3.3]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      {[-1.15, -0.4, 0.35, 1.1].map((z, index) => (
        <mesh key={`logo-${z}`} position={[-0.105, 1.85 - (index % 2) * 0.55, z]}>
          <boxGeometry args={[0.03, 0.2, 0.48]} />
          <meshStandardMaterial
            color={index % 2 ? '#22c55e' : '#2563eb'}
            emissive={index % 2 ? '#16a34a' : '#1d4ed8'}
            emissiveIntensity={0.08}
            roughness={0.48}
          />
        </mesh>
      ))}
      <mesh position={[-0.13, 1.2, -0.86]} castShadow>
        <boxGeometry args={[0.1, 1.28, 0.12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} />
      </mesh>
      <mesh position={[-0.13, 1.2, 0.86]} castShadow>
        <boxGeometry args={[0.1, 1.28, 0.12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} />
      </mesh>
      <mesh position={[-0.13, 1.82, 0]} castShadow>
        <boxGeometry args={[0.1, 0.12, 1.85]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} />
      </mesh>
      <mesh position={[-0.13, 0.58, 0]} castShadow>
        <boxGeometry args={[0.1, 0.12, 1.85]} />
        <meshStandardMaterial color="#0f172a" roughness={0.44} />
      </mesh>
      <mesh position={[-0.2, 1.32, -1.3]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.34, 0.028, 12, 34]} />
        <meshStandardMaterial color="#fef3c7" emissive="#facc15" emissiveIntensity={0.45} roughness={0.28} />
      </mesh>
      <mesh position={[-0.52, 0.74, -1.3]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 1.18, 8]} />
        <meshStandardMaterial color="#020617" roughness={0.42} metalness={0.25} />
      </mesh>
      <mesh position={[-0.52, 0.14, -1.3]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.22, 0.016, 6, 18]} />
        <meshStandardMaterial color="#020617" roughness={0.42} />
      </mesh>
      <mesh position={[-0.24, 1.32, -1.3]} castShadow>
        <boxGeometry args={[0.12, 0.16, 0.22]} />
        <meshStandardMaterial color="#020617" roughness={0.38} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.55, 0.028, -0.15]}>
        <circleGeometry args={[0.55, 32]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.34} />
      </mesh>
      <mesh position={[-1.5, 0.06, -0.15]}>
        <torusGeometry args={[0.55, 0.018, 8, 36]} />
        <meshStandardMaterial color="#67e8f9" emissive="#0891b2" emissiveIntensity={0.2} roughness={0.3} />
      </mesh>
      <Html position={[-0.2, 2.72, 0]} center distanceFactor={13}>
        <div className="whitespace-nowrap rounded-md border border-pink-200/40 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-pink-100 shadow-lg">
          Selfie Wall
        </div>
      </Html>
    </group>
  );
}

function HumanPlayer() {
  const player = useConferenceStore((state) => state.player);
  const groupRef = useRef(null);
  const keys = useRef(new Set());
  const nextPosition = useMemo(() => new Vector3(player.position.x, 0, player.position.z), []);

  useEffect(() => {
    const readKeys = (event) => [event.key.toLowerCase(), event.code.toLowerCase()];
    const isFormField = (element) =>
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement ||
      element?.isContentEditable;
    const onKeyDown = (event) => {
      if (isFormField(event.target)) return;
      readKeys(event).forEach((key) => keys.current.add(key));
    };
    const onKeyUp = (event) => {
      readKeys(event).forEach((key) => keys.current.delete(key));
    };
    const onBlur = () => keys.current.clear();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const xAxis =
      (keys.current.has('d') || keys.current.has('keyd') || keys.current.has('arrowright') ? 1 : 0) -
      (keys.current.has('a') || keys.current.has('keya') || keys.current.has('arrowleft') ? 1 : 0);
    const zAxis =
      (keys.current.has('s') || keys.current.has('keys') || keys.current.has('arrowdown') ? 1 : 0) -
      (keys.current.has('w') || keys.current.has('keyw') || keys.current.has('arrowup') ? 1 : 0);

    if (xAxis === 0 && zAxis === 0) return;

    const length = Math.sqrt(xAxis * xAxis + zAxis * zAxis) || 1;
    nextPosition.set(
      Math.min(FLOOR_LIMITS.maxX, Math.max(FLOOR_LIMITS.minX, group.position.x + (xAxis / length) * delta * 3.2)),
      0,
      Math.min(FLOOR_LIMITS.maxZ, Math.max(FLOOR_LIMITS.minZ, group.position.z + (zAxis / length) * delta * 3.2)),
    );
    const next = moveWithCollision(group.position, nextPosition, { radius: 0.32 });
    nextPosition.set(next.x, 0, next.z);
    if (group.position.distanceTo(nextPosition) > 0.01) {
      group.lookAt(nextPosition.x + xAxis, 0, nextPosition.z + zAxis);
    }
    group.position.copy(nextPosition);
    useConferenceStore.getState().updatePlayerPosition({
      x: nextPosition.x,
      y: 0,
      z: nextPosition.z,
    });
  });

  return (
    <group ref={groupRef} position={[player.position.x, 0, player.position.z]}>
      <mesh position={[0, 0.82, 0]} castShadow>
        <boxGeometry args={[0.54, 0.76, 0.3]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.56} />
      </mesh>
      <mesh position={[0, 0.86, 0.17]}>
        <boxGeometry args={[0.32, 0.5, 0.025]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.5} />
      </mesh>
      <mesh position={[-0.38, 0.78, 0]} castShadow>
        <boxGeometry args={[0.16, 0.58, 0.16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.58} />
      </mesh>
      <mesh position={[0.38, 0.78, 0]} castShadow>
        <boxGeometry args={[0.16, 0.58, 0.16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.58} />
      </mesh>
      <mesh position={[-0.14, 0.25, 0]} castShadow>
        <boxGeometry args={[0.18, 0.48, 0.18]} />
        <meshStandardMaterial color="#1f2937" roughness={0.68} />
      </mesh>
      <mesh position={[0.14, 0.25, 0]} castShadow>
        <boxGeometry args={[0.18, 0.48, 0.18]} />
        <meshStandardMaterial color="#1f2937" roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <boxGeometry args={[0.44, 0.44, 0.44]} />
        <meshStandardMaterial color="#f0c7a8" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <boxGeometry args={[0.52, 0.16, 0.5]} />
        <meshStandardMaterial color="#ca8a04" roughness={0.6} />
      </mesh>
      <mesh position={[-0.09, 1.42, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <mesh position={[0.09, 1.42, 0.225]}>
        <boxGeometry args={[0.055, 0.055, 0.018]} />
        <meshStandardMaterial color="#020617" roughness={0.3} />
      </mesh>
      <Html position={[0, 2.0, 0]} center distanceFactor={10}>
        <div className="rounded-md border border-white/25 bg-white/90 px-2 py-1 text-xs font-semibold text-slate-900 shadow-lg">
          You
        </div>
      </Html>
    </group>
  );
}

function SpatialMonitor() {
  const accumulator = useRef(0);
  const dwellAccumulator = useRef(0);

  useFrame((_, delta) => {
    dwellAccumulator.current += delta;
    if (dwellAccumulator.current >= 1) {
      useConferenceStore.getState().sampleBoothDwell(dwellAccumulator.current * 1000);
      dwellAccumulator.current = 0;
    }

    accumulator.current += delta;
    if (accumulator.current < 0.25) return;
    accumulator.current = 0;

    const state = useConferenceStore.getState();
    const busyParticipants = new Set(
      Object.values(state.activeConversations).flatMap((conversation) => conversation.participants),
    );

    for (let i = 0; i < state.agents.length; i += 1) {
      for (let j = i + 1; j < state.agents.length; j += 1) {
        const first = state.agents[i];
        const second = state.agents[j];
        if (first.current_state.startsWith('MOVING') || second.current_state.startsWith('MOVING')) continue;
        if (busyParticipants.has(first.id) || busyParticipants.has(second.id)) continue;
        if (distance2d(first.position, second.position) <= 2) {
          const conversationId = state.maybeStartConversation(first.id, second.id);
          if (conversationId) {
            busyParticipants.add(first.id);
            busyParticipants.add(second.id);
          }
        }
      }
    }

    state.agents.forEach((agent) => {
      if (agent.current_state.startsWith('MOVING')) return;
      if (busyParticipants.has(agent.id) || busyParticipants.has(state.player.id)) return;
      if (distance2d(agent.position, state.player.position) <= 2) {
        const conversationId = state.maybeStartConversation(agent.id, state.player.id);
        if (conversationId) {
          busyParticipants.add(agent.id);
          busyParticipants.add(state.player.id);
        }
      }
    });

    state.agents.forEach((agent) => {
      if (agent.current_state.startsWith('MOVING')) return;
      state.boothReps.forEach((rep) => {
        if (busyParticipants.has(agent.id) || busyParticipants.has(rep.id)) return;
        if (distance2d(agent.position, rep.position) <= 2) {
          const conversationId = state.maybeStartConversation(agent.id, rep.id);
          if (conversationId) {
            busyParticipants.add(agent.id);
            busyParticipants.add(rep.id);
          }
        }
      });
    });

    state.boothReps.forEach((rep) => {
      if (busyParticipants.has(rep.id) || busyParticipants.has(state.player.id)) return;
      if (distance2d(rep.position, state.player.position) <= 2) {
        const conversationId = state.maybeStartConversation(rep.id, state.player.id);
        if (conversationId) {
          busyParticipants.add(rep.id);
          busyParticipants.add(state.player.id);
        }
      }
    });
  });

  return null;
}

function PeerSync() {
  useEffect(() => {
    let room = null;
    let unsubscribe = null;
    let sendState = null;
    let sendTimer = null;
    let lastSentAt = 0;
    const originalConsoleError = console.error;

    console.error = (...args) => {
      const isBenignRtcNoise = args.some((arg) => {
        const label = arg?.constructor?.name ?? String(arg);
        return label.includes('RTCErrorEvent');
      });
      if (!isBenignRtcNoise) originalConsoleError(...args);
    };

    const buildSnapshot = () => {
      const state = useConferenceStore.getState();
      return {
        clientId: state.clientId,
        agents: state.agents.map((agent) => ({
          id: agent.id,
          current_state: agent.current_state,
          position: agent.position,
          target_booth: agent.target_booth,
        })),
        boothReps: state.boothReps.map((rep) => ({
          id: rep.id,
          current_state: rep.current_state,
          position: rep.position,
          target_booth: rep.target_booth,
        })),
        runtime: Object.fromEntries(
          Object.entries(state.agentRuntime).map(([id, runtime]) => [
            id,
            {
              action: runtime.action,
              dialogue: runtime.dialogue,
            },
          ]),
        ),
      };
    };

    const publish = () => {
      if (!sendState) return;
      const now = Date.now();
      const flush = () => {
        lastSentAt = Date.now();
        sendTimer = null;
        sendState(buildSnapshot());
      };

      if (now - lastSentAt > 800) {
        flush();
      } else if (!sendTimer) {
        sendTimer = window.setTimeout(flush, 800 - (now - lastSentAt));
      }
    };

    import('trystero')
      .then(({ joinRoom }) => {
        room = joinRoom({ appId: 'virtual-ai-conference-simulator' }, 'main-floor');
        const [sendAgentState, getAgentState] = room.makeAction('agent-state');
        sendState = sendAgentState;
        getAgentState((payload) => {
          useConferenceStore.getState().applyRemoteSnapshot(payload);
        });

        room.onPeerJoin?.(() => {
          const state = useConferenceStore.getState();
          state.setNetworkStatus({ connected: true, peers: state.network.peers + 1, error: null });
          publish();
        });
        room.onPeerLeave?.(() => {
          const state = useConferenceStore.getState();
          state.setNetworkStatus({ peers: Math.max(0, state.network.peers - 1) });
        });

        useConferenceStore.getState().setNetworkStatus({ connected: true, error: null });
        unsubscribe = useConferenceStore.subscribe(
          (state) => [
            ...state.agents.map((agent) => [agent.id, agent.position, agent.current_state, agent.target_booth]),
            ...state.boothReps.map((rep) => [rep.id, rep.current_state]),
          ],
          publish,
        );
        publish();
      })
      .catch((error) => {
        useConferenceStore.getState().setNetworkStatus({
          connected: false,
          error: error.message,
        });
      });

    return () => {
      if (sendTimer) window.clearTimeout(sendTimer);
      unsubscribe?.();
      room?.leave?.();
      console.error = originalConsoleError;
    };
  }, []);

  return null;
}

function SceneLights() {
  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[6, 12, 8]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[0, 4, -8]} intensity={0.9} color="#93c5fd" />
      <pointLight position={[-8, 4, 2]} intensity={0.65} color="#bbf7d0" />
      <pointLight position={[8, 4, 2]} intensity={0.65} color="#fde68a" />
    </>
  );
}

function ResponsiveCameraRig() {
  const { camera, size } = useThree();

  useEffect(() => {
    const narrow = size.width < 640;
    camera.position.set(0, narrow ? 18 : 14, narrow ? 20 : 16);
    camera.fov = narrow ? 58 : 50;
    camera.updateProjectionMatrix();
  }, [camera, size.width]);

  return null;
}

export default function ConferenceMap() {
  const agents = useConferenceStore((state) => state.agents);
  const boothReps = useConferenceStore((state) => state.boothReps);

  return (
    <div className="absolute inset-0">
      <Canvas shadows dpr={[1, 1.8]} gl={{ antialias: true }}>
        <color attach="background" args={['#111827']} />
        <PerspectiveCamera makeDefault position={[0, 8.5, 9.6]} fov={48} />
        <ResponsiveCameraRig />
        <SceneLights />
        <Floor />
        <TopicHeatmap />
        <MainStage />
        <EntryGate />
        <SideVenueDetails />
        <SelfieWall />
        <NetworkingLounge />
        {BOOTHS.map((booth) => (
          <Booth key={booth.id} booth={booth} />
        ))}
        {agents.map((agent, index) => (
          <AIAgentAvatar key={agent.id} agentId={agent.id} index={index} />
        ))}
        {boothReps.map((rep, index) => (
          <BoothRepAvatar key={rep.id} repId={rep.id} index={index} />
        ))}
        <HumanPlayer />
        <SpatialMonitor />
        <PeerSync />
        <OrbitControls
          makeDefault
          enablePan
          enableDamping
          dampingFactor={0.08}
          minDistance={6}
          maxDistance={30}
          maxPolarAngle={Math.PI / 2.25}
          target={[0, 0, 1.2]}
        />
      </Canvas>
    </div>
  );
}
