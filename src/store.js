import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  createInitialBoothMetrics,
  rankBoothMetrics,
  recordMetricDwell,
  recordMetricMessage,
  recordMetricVisit,
} from './boothMetrics.js';
import {
  getDirectorEvent,
  getScheduledDirectorEvent,
  isDirectorSequenceComplete,
  pickRandomDirectorEvent,
} from './directorEvents.js';
import { generateConferenceRecap } from './recap.js';
import {
  createInitialSocialGraph,
  recordBoothVisit as recordSocialBoothVisit,
  recordConversationMessage,
  recordConversationStart,
} from './socialGraph.js';
import { getModelPersona } from './modelPersonas.js';
import { createInitialObjectives, updateObjectiveProgress } from './objectives.js';

export const BOOTHS = [
  {
    id: 'AI-Infrastructure-Booth',
    name: 'AI Infrastructure',
    position: { x: -9.2, y: 0, z: 1.2 },
    visitPosition: { x: -9.2, y: 0, z: 2.75 },
    visitPositions: [
      { x: -9.85, y: 0, z: 2.75 },
      { x: -9.2, y: 0, z: 2.85 },
      { x: -8.55, y: 0, z: 2.75 },
    ],
    size: { x: 3.8, y: 2.35, z: 2.5 },
    color: '#2563eb',
    description:
      'GPU orchestration, vector database hosting, observability, inference routing, and cost controls for production AI systems.',
  },
  {
    id: 'DevTools-Booth',
    name: 'DevTools',
    position: { x: 9.2, y: 0, z: 1.2 },
    visitPosition: { x: 9.2, y: 0, z: 2.75 },
    visitPositions: [
      { x: 8.55, y: 0, z: 2.75 },
      { x: 9.2, y: 0, z: 2.85 },
      { x: 9.85, y: 0, z: 2.75 },
    ],
    size: { x: 3.8, y: 2.35, z: 2.5 },
    color: '#059669',
    description:
      'Agent IDE plugins, eval harnesses, prompt regression suites, code review copilots, and local developer workflows.',
  },
  {
    id: 'Open-Source-Models-Booth',
    name: 'Open Source Models',
    position: { x: -9.2, y: 0, z: 7.7 },
    visitPosition: { x: -9.2, y: 0, z: 9.45 },
    visitPositions: [
      { x: -10.1, y: 0, z: 9.45 },
      { x: -9.2, y: 0, z: 9.55 },
      { x: -8.3, y: 0, z: 9.45 },
    ],
    size: { x: 4.8, y: 2.35, z: 2.5 },
    color: '#dc2626',
    description:
      'Small and mid-sized open-weight models, quantization strategies, fine-tuning recipes, and model-serving benchmarks.',
  },
];

export const LOUNGE = {
  id: 'Networking-Lounge',
  name: 'Networking Lounge',
  position: { x: 0, y: 0, z: 3.9 },
  visitPositions: [
    { x: -3.05, y: 0, z: 3.0 },
    { x: 3.0, y: 0, z: 3.25 },
    { x: -2.35, y: 0, z: 5.95 },
    { x: 2.25, y: 0, z: 6.1 },
    { x: 0, y: 0, z: 2.1 },
  ],
  radius: 2.7,
  color: '#f59e0b',
  description:
    'Central meetup area where attendees trade notes, compare demos, and start short hallway conversations.',
};

export const VENUE_ZONES = [
  {
    id: 'Entry-Gate',
    name: 'Entry Gate',
    position: { x: 0, y: 0, z: 11.2 },
    visitPositions: [
      { x: -1.6, y: 0, z: 9.75 },
      { x: 0, y: 0, z: 9.75 },
      { x: 1.6, y: 0, z: 9.75 },
    ],
    radius: 1.8,
    description: 'Registration and badge pickup at the front entrance.',
  },
  {
    id: 'Main-Stage',
    name: 'Main Stage',
    position: { x: 0, y: 0, z: -8.8 },
    radius: 3.5,
    description: 'Keynote stage with rows of audience seating and demo talks.',
  },
  {
    id: 'Poster-Walk',
    name: 'Poster Walk',
    position: { x: -6.8, y: 0, z: 6.2 },
    visitPositions: [
      { x: -6.2, y: 0, z: 5.45 },
      { x: -6.8, y: 0, z: 5.35 },
      { x: -7.4, y: 0, z: 5.45 },
    ],
    radius: 1.7,
    description: 'Standing poster area for hallway demos and research notes.',
  },
  {
    id: 'Coffee-Bar',
    name: 'Coffee Bar',
    position: { x: 6.8, y: 0, z: 6.2 },
    visitPositions: [
      { x: 6.2, y: 0, z: 5.25 },
      { x: 6.8, y: 0, z: 5.2 },
      { x: 7.4, y: 0, z: 5.25 },
    ],
    radius: 1.7,
    description: 'Coffee counter where attendees take short breaks between sessions.',
  },
  {
    id: 'Selfie-Wall',
    name: 'Selfie Wall',
    position: { x: 8.9, y: 0, z: 8.6 },
    visitPosition: { x: 7.35, y: 0, z: 8.45 },
    visitPositions: [
      { x: 7.35, y: 0, z: 8.05 },
      { x: 7.25, y: 0, z: 8.55 },
      { x: 7.35, y: 0, z: 9.05 },
    ],
    radius: 1.8,
    description: 'Photo-op wall with a cutout frame, ring light, sponsor logos, and a floor marker for selfies.',
  },
  LOUNGE,
];

export const STAGE_SEATS = [
  { id: 'stage-seat-1', x: -3, y: 0, z: -5.75 },
  { id: 'stage-seat-2', x: -2, y: 0, z: -5.75 },
  { id: 'stage-seat-3', x: -1, y: 0, z: -5.75 },
  { id: 'stage-seat-4', x: 1, y: 0, z: -5.75 },
  { id: 'stage-seat-5', x: 2, y: 0, z: -5.75 },
  { id: 'stage-seat-6', x: 3, y: 0, z: -5.75 },
  { id: 'stage-seat-7', x: -2.55, y: 0, z: -4.9 },
  { id: 'stage-seat-8', x: -1.55, y: 0, z: -4.9 },
  { id: 'stage-seat-9', x: -0.55, y: 0, z: -4.9 },
  { id: 'stage-seat-10', x: 0.55, y: 0, z: -4.9 },
  { id: 'stage-seat-11', x: 1.55, y: 0, z: -4.9 },
  { id: 'stage-seat-12', x: 2.55, y: 0, z: -4.9 },
  { id: 'stage-seat-13', x: -3, y: 0, z: -4.05 },
  { id: 'stage-seat-14', x: -2, y: 0, z: -4.05 },
  { id: 'stage-seat-15', x: -1, y: 0, z: -4.05 },
  { id: 'stage-seat-16', x: 1, y: 0, z: -4.05 },
  { id: 'stage-seat-17', x: 2, y: 0, z: -4.05 },
  { id: 'stage-seat-18', x: 3, y: 0, z: -4.05 },
];

export const VISITABLE_TARGETS = [...BOOTHS, ...VENUE_ZONES];

export const AGENT_VISUALS = {
  agent_1: { jacket: '#1d4ed8', shirt: '#e0f2fe', hair: '#f97316', accent: '#38bdf8' },
  agent_2: { jacket: '#6d28d9', shirt: '#ede9fe', hair: '#166534', accent: '#a78bfa' },
  agent_3: { jacket: '#be123c', shirt: '#ffe4e6', hair: '#0f766e', accent: '#fb7185' },
  agent_4: { jacket: '#047857', shirt: '#d1fae5', hair: '#7f1d1d', accent: '#34d399' },
  agent_5: { jacket: '#b45309', shirt: '#fef3c7', hair: '#312e81', accent: '#fbbf24' },
  rep_ai_1: { jacket: '#1e40af', shirt: '#dbeafe', hair: '#111827', accent: '#60a5fa' },
  rep_devtools_1: { jacket: '#047857', shirt: '#d1fae5', hair: '#78350f', accent: '#34d399' },
  rep_oss_1: { jacket: '#991b1b', shirt: '#fee2e2', hair: '#1f2937', accent: '#f87171' },
};

export const LOCAL_LM_STUDIO_MODELS = ['nvidia/nemotron-3-nano-4b', 'google/gemma-4-e4b'];

const AGENT_SEEDS = [
  {
    id: 'agent_1',
    name: 'Sarah (DevRel)',
    personalityOptions: [
      'High-energy DevRel lead who hunts for demos, introduces strangers, and asks pointed integration questions.',
      'Conference connector who loves open-source launches, hallway conversations, and crisp technical pitches.',
    ],
    entryOffset: -1.6,
    firstTarget: 'AI-Infrastructure-Booth',
  },
  {
    id: 'agent_2',
    name: 'Miguel (Founder)',
    personalityOptions: [
      'Pragmatic startup founder comparing vendors, watching budget, and looking for fast go-to-market leverage.',
      'Restless founder who wants customer leads, infra discounts, and practical shortcuts more than theory.',
    ],
    entryOffset: -0.8,
    firstTarget: 'DevTools-Booth',
  },
  {
    id: 'agent_3',
    name: 'Priya (Researcher)',
    personalityOptions: [
      'Careful ML researcher who checks benchmarks, reproducibility, eval design, and dataset provenance.',
      'Curious applied scientist who listens first, then asks precise questions about failure cases and methodology.',
    ],
    entryOffset: 0,
    firstTarget: 'Main-Stage',
  },
  {
    id: 'agent_4',
    name: 'Noah (Platform Eng)',
    personalityOptions: [
      'Systems-minded platform engineer focused on reliability, deployment topology, observability, and incident response.',
      'Skeptical infra engineer who asks about latency, rollbacks, cost ceilings, and operational blast radius.',
    ],
    entryOffset: 0.8,
    firstTarget: 'Networking-Lounge',
  },
  {
    id: 'agent_5',
    name: 'Akira (OSS Maintainer)',
    personalityOptions: [
      'Direct open-source maintainer who cares about licensing, governance, contributor experience, and maintenance cost.',
      'Practical OSS lead who probes community health, packaging friction, docs quality, and sustainability.',
    ],
    entryOffset: 1.6,
    firstTarget: 'Open-Source-Models-Booth',
  },
];

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export const DEFAULT_AGENTS = AGENT_SEEDS.map((seed) => ({
  id: seed.id,
  name: seed.name,
  personality: pickRandom(seed.personalityOptions),
  inference_type: 'local',
  api_url: 'http://localhost:1234/v1',
  model_name: pickRandom(LOCAL_LM_STUDIO_MODELS),
  api_key: 'lm-studio-optional',
  current_state: 'MOVING_TO_ZONE',
  position: { x: seed.entryOffset, y: 0, z: 11.2 },
  target_booth: seed.firstTarget,
}));

export const DEFAULT_BOOTH_REPS = [
  {
    id: 'rep_ai_1',
    role: 'booth_rep',
    booth_id: 'AI-Infrastructure-Booth',
    name: 'Maya (AI Infra Rep)',
    personality:
      'Concise solutions engineer for the AI Infrastructure booth. Talks only about GPU orchestration, inference routing, observability, vector storage, and production cost controls.',
    inference_type: 'local',
    api_url: 'http://localhost:1234/v1',
    model_name: pickRandom(LOCAL_LM_STUDIO_MODELS),
    api_key: 'lm-studio-optional',
    current_state: 'MANNING_BOOTH',
    position: { x: -9.2, y: 0, z: 1.35 },
    target_booth: 'AI-Infrastructure-Booth',
  },
  {
    id: 'rep_devtools_1',
    role: 'booth_rep',
    booth_id: 'DevTools-Booth',
    name: 'Jordan (DevTools Rep)',
    personality:
      'Practical developer advocate for the DevTools booth. Talks only about agent IDE plugins, evals, prompt regression, code review workflows, and local developer tooling.',
    inference_type: 'local',
    api_url: 'http://localhost:1234/v1',
    model_name: pickRandom(LOCAL_LM_STUDIO_MODELS),
    api_key: 'lm-studio-optional',
    current_state: 'MANNING_BOOTH',
    position: { x: 9.2, y: 0, z: 1.35 },
    target_booth: 'DevTools-Booth',
  },
  {
    id: 'rep_oss_1',
    role: 'booth_rep',
    booth_id: 'Open-Source-Models-Booth',
    name: 'Leena (OSS Models Rep)',
    personality:
      'Friendly model specialist for the Open Source Models booth. Talks only about open-weight models, quantization, fine-tuning recipes, serving benchmarks, and licensing.',
    inference_type: 'local',
    api_url: 'http://localhost:1234/v1',
    model_name: pickRandom(LOCAL_LM_STUDIO_MODELS),
    api_key: 'lm-studio-optional',
    current_state: 'MANNING_BOOTH',
    position: { x: -9.2, y: 0, z: 7.85 },
    target_booth: 'Open-Source-Models-Booth',
  },
];

const DEFAULT_PLAYER = {
  id: 'human_player',
  name: 'Human Player',
  position: { x: 0, y: 0, z: 10.2 },
  dialogue: '',
};

const ALLOWED_PROFILE_KEYS = new Set([
  'id',
  'name',
  'personality',
  'inference_type',
  'api_url',
  'model_name',
  'api_key',
  'current_state',
  'position',
  'target_booth',
]);

const BOOTH_REP_ALLOWED_PROFILE_KEYS = new Set([
  'id',
  'role',
  'booth_id',
  'name',
  'personality',
  'inference_type',
  'api_url',
  'model_name',
  'api_key',
  'current_state',
  'position',
  'target_booth',
]);

const CLIENT_ID = crypto?.randomUUID?.() ?? `peer_${Math.random().toString(36).slice(2)}`;

function cleanPosition(position) {
  return {
    x: Number.isFinite(Number(position?.x)) ? Number(position.x) : 0,
    y: Number.isFinite(Number(position?.y)) ? Number(position.y) : 0,
    z: Number.isFinite(Number(position?.z)) ? Number(position.z) : 0,
  };
}

function sanitizeAgentPatch(patch) {
  const clean = {};
  Object.entries(patch ?? {}).forEach(([key, value]) => {
    if (!ALLOWED_PROFILE_KEYS.has(key) || key === 'id') return;
    clean[key] = key === 'position' ? cleanPosition(value) : value;
  });
  return clean;
}

function sanitizeBoothRepPatch(patch) {
  const clean = {};
  Object.entries(patch ?? {}).forEach(([key, value]) => {
    if (!BOOTH_REP_ALLOWED_PROFILE_KEYS.has(key) || key === 'id' || key === 'role') return;
    clean[key] = key === 'position' ? cleanPosition(value) : value;
  });
  return clean;
}

function targetKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function normalizeTargetId(target) {
  const key = targetKey(target);
  if (!key) return null;
  if (targetKey(LOUNGE.id) === key || targetKey(LOUNGE.name) === key || key === 'lounge') {
    return LOUNGE.id;
  }
  const destination = VISITABLE_TARGETS.find((item) => {
    const aliases = [
      item.id,
      item.name,
      `${item.name}-Booth`,
      item.name.replace(/\s+/g, ''),
    ];
    return aliases.some((alias) => targetKey(alias) === key);
  });
  return destination?.id ?? null;
}

function agentSeatIndex(agentId) {
  const value = String(agentId ?? '')
    .split('')
    .reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return value % STAGE_SEATS.length;
}

function agentSpotIndex(agentId, total) {
  if (!total) return 0;
  const value = String(agentId ?? '')
    .split('')
    .reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return value % total;
}

export function getTargetPosition(target, agentId = null) {
  const normalized = normalizeTargetId(target);
  if (normalized === 'Main-Stage') {
    return STAGE_SEATS[agentSeatIndex(agentId)];
  }
  const destination = VISITABLE_TARGETS.find((item) => item.id === normalized);
  if (destination?.visitPositions?.length) {
    return destination.visitPositions[agentSpotIndex(agentId, destination.visitPositions.length)];
  }
  return destination?.visitPosition ?? destination?.position ?? null;
}

export function getTargetName(target) {
  const normalized = normalizeTargetId(target);
  if (!normalized) return null;
  const destination = VISITABLE_TARGETS.find((item) => item.id === normalized);
  return destination?.name ?? normalized;
}

export function isBoothTarget(target) {
  const normalized = normalizeTargetId(target);
  return BOOTHS.some((item) => item.id === normalized);
}

export function getBoothById(target) {
  const normalized = normalizeTargetId(target);
  return BOOTHS.find((item) => item.id === normalized) ?? null;
}

export function getConversationId(firstId, secondId) {
  return [firstId, secondId].sort().join('__');
}

function createRuntime(agent, index) {
  if (agent.role === 'booth_rep') {
    return {
      action: 'MANNING_BOOTH',
      thought: `Ready to represent ${getTargetName(agent.booth_id) ?? 'the booth'}.`,
      dialogue: '',
      visibleUntil: 0,
      lastHeartbeatAt: 0,
      lastError: null,
      lastDecisionSource: 'default',
    };
  }

  return {
    action: 'GO_TO_ZONE',
    thought: 'Arriving from the entry gate and heading to a first stop.',
    dialogue:
      index === 0
        ? 'Walking in from registration.'
        : index === 1
          ? 'Heading to my first stop.'
          : '',
    visibleUntil: Date.now() + 5000,
    lastHeartbeatAt: 0,
    lastError: null,
    lastDecisionSource: 'default',
  };
}

function normalizeDecision(decision) {
  const fallback = {
    thought: 'Waiting for a useful next move.',
    action: 'GO_TO_ZONE',
    target: null,
    dialogue: 'I am taking a moment to observe the floor.',
  };
  const safe = { ...fallback, ...(decision ?? {}) };
  const action = String(safe.action ?? fallback.action).toUpperCase();
  const allowed = new Set([
    'GO_TO_BOOTH',
    'GO_TO_LOUNGE',
    'GO_TO_ZONE',
    'GO_TO_STAGE',
    'GO_TO_ENTRY',
    'TAKE_SELFIE',
    'TALK_TO_AGENT',
    'BROWSE_BOOTH',
    'WATCHING_STAGE',
    'STAY_IDLE',
  ]);
  return {
    thought: String(safe.thought ?? fallback.thought).slice(0, 600),
    action: allowed.has(action) ? action : fallback.action,
    target: safe.target ? String(safe.target).slice(0, 120) : null,
    dialogue: String(safe.dialogue ?? fallback.dialogue).slice(0, 240),
  };
}

function isBoothRep(participant) {
  return participant?.role === 'booth_rep' && participant?.booth_id;
}

function buildBoothRepPitch(rep, listener) {
  const booth = getBoothById(rep.booth_id);
  const focus = booth?.description?.split(',').slice(0, 3).join(',') ?? 'the booth demos';
  return `Welcome to ${booth?.name ?? 'our booth'}, ${listener.name}. I can walk you through ${focus}.`;
}

function hashScore(value) {
  const hash = String(value ?? '')
    .split('')
    .reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) % 1000, 17);
  return hash / 1000;
}

function movementStateForTarget(target) {
  if (isBoothTarget(target)) return 'MOVING_TO_BOOTH';
  if (target === LOUNGE.id) return 'MOVING_TO_LOUNGE';
  return 'MOVING_TO_ZONE';
}

function shouldReactToDirectorEvent(agent, event, index) {
  if (!agent || agent.current_state === 'CONVERSATION_EVENT') return false;
  const modelPersona = getModelPersona(agent.model_name);
  if (event.priority >= 0.9) return true;
  const personality = `${agent.personality} ${agent.name}`.toLowerCase();
  if (event.topics.some((topic) => personality.includes(topic))) return true;
  if (event.topics.some((topic) => modelPersona.eventBias.includes(topic))) return true;
  return hashScore(`${agent.id}:${event.id}:${index}`) <= event.priority;
}

function buildDirectorRuntime(agent, event) {
  const targetName = getTargetName(event.target) ?? event.target;
  const modelPersona = getModelPersona(agent.model_name);
  const dialogue =
    modelPersona.label === 'Nemotron'
      ? `${agent.name.split(' ')[0]} wants proof before buying ${event.title}.`
      : modelPersona.label === 'Gemma'
        ? `${agent.name.split(' ')[0]} is summarizing the ${event.title} tradeoff.`
        : `${agent.name.split(' ')[0]} is reacting to ${event.title} at ${targetName}.`;
  return {
    action: `EVENT_${event.type}`.toUpperCase(),
    thought: `${event.title}: ${event.announcement} Model lens: ${modelPersona.stance}.`,
    dialogue,
    visibleUntil: Date.now() + 7500,
    lastDecisionSource: 'director',
  };
}

function eventOccurrence(event, source) {
  const now = Date.now();
  return {
    ...event,
    occurrenceId: crypto?.randomUUID?.() ?? `event_${now}_${Math.random()}`,
    eventId: event.id,
    source,
    createdAt: now,
    expiresAt: now + event.durationMs,
  };
}

function getBoothIdForThread(state, threadId) {
  if (BOOTHS.some((booth) => booth.id === threadId)) return threadId;
  const conversation = state.activeConversations[threadId];
  if (!conversation) return null;
  const rep = state.boothReps.find((candidate) => conversation.participants.includes(candidate.id));
  return rep?.booth_id ?? null;
}

export const useConferenceStore = create(
  subscribeWithSelector((set, get) => ({
    clientId: CLIENT_ID,
    agents: DEFAULT_AGENTS.map((agent) => ({ ...agent, position: { ...agent.position } })),
    boothReps: DEFAULT_BOOTH_REPS.map((rep) => ({ ...rep, position: { ...rep.position } })),
    booths: BOOTHS,
    lounge: LOUNGE,
    player: { ...DEFAULT_PLAYER, position: { ...DEFAULT_PLAYER.position } },
    agentRuntime: Object.fromEntries(
      [...DEFAULT_AGENTS, ...DEFAULT_BOOTH_REPS].map((agent, index) => [
        agent.id,
        createRuntime(agent, index),
      ]),
    ),
    activeConversations: {},
    conversationCooldowns: {},
    chatHistories: {
      conference: [],
    },
    worldHistory: [],
    director: {
      running: true,
      startedAt: Date.now(),
      nextEventAt: Date.now() + 14000,
      activeEvent: null,
      history: [],
      scheduledIndex: 0,
    },
    socialGraph: createInitialSocialGraph(
      [...DEFAULT_AGENTS, ...DEFAULT_BOOTH_REPS, DEFAULT_PLAYER],
      BOOTHS,
    ),
    objectives: createInitialObjectives(DEFAULT_AGENTS),
    boothMetrics: createInitialBoothMetrics(BOOTHS),
    highlightReel: null,
    network: {
      connected: false,
      peers: 0,
      lastSyncAt: null,
      error: null,
    },
    selectedAgentId: null,

    selectAgent: (id) => {
      set({ selectedAgentId: id });
    },

    clearSelectedAgent: () => {
      set({ selectedAgentId: null });
    },

    recordObjectiveEvent: (agentId, event) => {
      if (!get().agents.some((agent) => agent.id === agentId)) return;
      set((state) => ({
        objectives: updateObjectiveProgress(state.objectives, agentId, event),
      }));
    },

    updateAgentPosition: (id, position) => {
      const next = cleanPosition(position);
      set((state) => ({
        agents: state.agents.map((agent) => {
          if (agent.id !== id) return agent;
          const current = agent.position;
          const moved =
            Math.abs(current.x - next.x) > 0.01 ||
            Math.abs(current.y - next.y) > 0.01 ||
            Math.abs(current.z - next.z) > 0.01;
          return moved ? { ...agent, position: next } : agent;
        }),
      }));
    },

    updatePlayerPosition: (position) => {
      set((state) => ({
        player: { ...state.player, position: cleanPosition(position) },
      }));
    },

    updateAgentProfile: (id, patch) => {
      const clean = sanitizeAgentPatch(patch);
      set((state) => ({
        agents: state.agents.map((agent) => (agent.id === id ? { ...agent, ...clean } : agent)),
      }));
    },

    updateBoothRepProfile: (id, patch) => {
      const clean = sanitizeBoothRepPatch(patch);
      set((state) => ({
        boothReps: state.boothReps.map((rep) => (rep.id === id ? { ...rep, ...clean } : rep)),
      }));
    },

    setAgentState: (id, current_state) => {
      set((state) => ({
        agents: state.agents.map((agent) =>
          agent.id === id ? { ...agent, current_state } : agent,
        ),
      }));
    },

    setAgentTarget: (id, target_booth) => {
      const normalized = target_booth ? normalizeTargetId(target_booth) : null;
      set((state) => ({
        agents: state.agents.map((agent) =>
          agent.id === id ? { ...agent, target_booth: normalized } : agent,
        ),
      }));
    },

    setAgentRuntime: (id, patch) => {
      set((state) => ({
        agentRuntime: {
          ...state.agentRuntime,
          [id]: {
            ...(state.agentRuntime[id] ?? {}),
            ...patch,
          },
        },
      }));
    },

    clearAgentDialogue: (id) => {
      set((state) => ({
        agentRuntime: {
          ...state.agentRuntime,
          [id]: {
            ...(state.agentRuntime[id] ?? {}),
            dialogue: '',
            visibleUntil: 0,
          },
        },
      }));
    },

    applyAgentDecision: (id, rawDecision, source = 'llm') => {
      const decision = normalizeDecision(rawDecision);
      const targetId = normalizeTargetId(decision.target);
      const runtimePatch = {
        action: decision.action,
        thought: decision.thought,
        dialogue: decision.dialogue,
        visibleUntil: Date.now() + 8000,
        lastHeartbeatAt: Date.now(),
        lastError: null,
        lastDecisionSource: source,
      };

      set((state) => {
        const agents = state.agents.map((agent) => {
          if (agent.id !== id) return agent;
          if (decision.action === 'GO_TO_BOOTH' && isBoothTarget(targetId)) {
            return { ...agent, current_state: 'MOVING_TO_BOOTH', target_booth: targetId };
          }
          if (decision.action === 'GO_TO_LOUNGE') {
            return { ...agent, current_state: 'MOVING_TO_LOUNGE', target_booth: LOUNGE.id };
          }
          if (decision.action === 'GO_TO_STAGE') {
            return { ...agent, current_state: 'MOVING_TO_ZONE', target_booth: 'Main-Stage' };
          }
          if (decision.action === 'GO_TO_ENTRY') {
            return { ...agent, current_state: 'MOVING_TO_ZONE', target_booth: 'Entry-Gate' };
          }
          if (decision.action === 'TAKE_SELFIE') {
            return { ...agent, current_state: 'MOVING_TO_ZONE', target_booth: 'Selfie-Wall' };
          }
          if (decision.action === 'GO_TO_ZONE' && targetId) {
            const nextState = targetId === LOUNGE.id ? 'MOVING_TO_LOUNGE' : 'MOVING_TO_ZONE';
            return { ...agent, current_state: nextState, target_booth: targetId };
          }
          if (decision.action === 'BROWSE_BOOTH') {
            return {
              ...agent,
              current_state: 'BROWSING_BOOTH',
              target_booth: targetId && targetId !== LOUNGE.id ? targetId : agent.target_booth,
            };
          }
          if (decision.action === 'TALK_TO_AGENT') {
            return { ...agent, current_state: 'CONVERSATION_EVENT', target_booth: null };
          }
          if (agent.current_state === 'CONVERSATION_EVENT') {
            return { ...agent, current_state: 'CONVERSATION_EVENT', target_booth: null };
          }
          return { ...agent, current_state: 'IDLE', target_booth: null };
        });

        return {
          agents,
          agentRuntime: {
            ...state.agentRuntime,
            [id]: {
              ...(state.agentRuntime[id] ?? {}),
              ...runtimePatch,
            },
          },
        };
      });
    },

    markAgentError: (id, errorMessage) => {
      set((state) => ({
        agentRuntime: {
          ...state.agentRuntime,
          [id]: {
            ...(state.agentRuntime[id] ?? {}),
            action: 'OFFLINE_FALLBACK',
            thought: 'The configured inference endpoint did not return a usable decision.',
            dialogue: 'My model endpoint is unavailable, so I am idling for now.',
            visibleUntil: Date.now() + 7000,
            lastHeartbeatAt: Date.now(),
            lastError: errorMessage,
            lastDecisionSource: 'fallback',
          },
        },
      }));
    },

    addChatMessage: (threadId, message) => {
      const entry = {
        id: crypto?.randomUUID?.() ?? `msg_${Date.now()}_${Math.random()}`,
        timestamp: Date.now(),
        ...message,
        text: String(message?.text ?? '').slice(0, 500),
      };
      set((state) => {
        const thread = state.chatHistories[threadId] ?? [];
        const boothId = getBoothIdForThread(state, threadId);
        const speakerIsAttendee = state.agents.some((agent) => agent.id === entry.speakerId);
        const objectives = speakerIsAttendee
          ? updateObjectiveProgress(state.objectives, entry.speakerId, {
              type: 'message',
              threadId,
              boothId,
              text: entry.text,
            })
          : state.objectives;
        return {
          chatHistories: {
            ...state.chatHistories,
            [threadId]: [...thread, entry].slice(-80),
          },
          worldHistory: [...state.worldHistory, { ...entry, threadId }].slice(-100),
          socialGraph: recordConversationMessage(state.socialGraph, threadId, entry),
          objectives,
          boothMetrics: boothId
            ? recordMetricMessage(state.boothMetrics, boothId, entry)
            : state.boothMetrics,
        };
      });
    },

    maybeStartConversation: (firstId, secondId) => {
      if (!firstId || !secondId || firstId === secondId) return null;
      const id = getConversationId(firstId, secondId);
      const state = get();
      if (state.activeConversations[id]) return id;
      if ((state.conversationCooldowns[id] ?? 0) > Date.now()) return null;

      const participants = [...state.agents, ...state.boothReps, state.player];
      const first = participants.find((participant) => participant.id === firstId);
      const second = participants.find((participant) => participant.id === secondId);
      if (!first || !second) return null;

      const firstIsRep = isBoothRep(first);
      const secondIsRep = isBoothRep(second);
      const repParticipant = firstIsRep ? first : secondIsRep ? second : null;
      const repListener = firstIsRep ? second : first;
      const repPitch = repParticipant ? buildBoothRepPitch(repParticipant, repListener) : null;
      const eventTopics = state.director.activeEvent?.topics ?? [];

      set((current) => ({
        activeConversations: {
          ...current.activeConversations,
          [id]: {
            id,
            participants: [firstId, secondId],
            exchangeCount: 0,
            lastExchangeAt: Date.now(),
          },
        },
        agents: current.agents.map((agent) =>
          agent.id === firstId || agent.id === secondId
            ? { ...agent, current_state: 'CONVERSATION_EVENT', target_booth: null }
            : agent,
        ),
        boothReps: current.boothReps.map((rep) =>
          rep.id === firstId || rep.id === secondId
            ? { ...rep, current_state: 'BOOTH_CONVERSATION', target_booth: rep.booth_id }
            : rep,
        ),
        agentRuntime: Object.fromEntries(
          Object.entries(current.agentRuntime).map(([agentId, runtime]) => {
            if (agentId === firstId) {
              return [
                agentId,
                {
                  ...runtime,
                  action: firstIsRep ? 'BOOTH_PITCH' : 'TALK_TO_AGENT',
                  dialogue: firstIsRep && repPitch ? repPitch : `Starting a quick chat with ${second.name}.`,
                  visibleUntil: Date.now() + 5000,
                },
              ];
            }
            if (agentId === secondId) {
              return [
                agentId,
                {
                  ...runtime,
                  action: secondIsRep ? 'BOOTH_PITCH' : 'TALK_TO_AGENT',
                  dialogue: secondIsRep && repPitch ? repPitch : `Talking with ${first.name}.`,
                  visibleUntil: Date.now() + 5000,
                },
              ];
            }
            return [agentId, runtime];
          }),
        ),
        objectives: (() => {
          let objectives = current.objectives;
          const firstIsAttendee = current.agents.some((agent) => agent.id === firstId);
          const secondIsAttendee = current.agents.some((agent) => agent.id === secondId);
          if (firstIsAttendee) {
            objectives = updateObjectiveProgress(objectives, firstId, {
              type: 'conversation_start',
              otherId: secondId,
              otherName: second.name,
              otherRole: second.role ?? 'attendee',
              isBoothRep: secondIsRep,
              boothId: secondIsRep ? second.booth_id : null,
              topics: eventTopics,
            });
          }
          if (secondIsAttendee) {
            objectives = updateObjectiveProgress(objectives, secondId, {
              type: 'conversation_start',
              otherId: firstId,
              otherName: first.name,
              otherRole: first.role ?? 'attendee',
              isBoothRep: firstIsRep,
              boothId: firstIsRep ? first.booth_id : null,
              topics: eventTopics,
            });
          }
          return objectives;
        })(),
        ...(() => {
          const started = recordConversationStart(current.socialGraph, first, second, eventTopics);
          if (!repParticipant || repListener.id === current.player.id) {
            return { socialGraph: started, boothMetrics: current.boothMetrics };
          }
          const booth = getBoothById(repParticipant.booth_id);
          if (!booth) return { socialGraph: started, boothMetrics: current.boothMetrics };
          return {
            socialGraph: recordSocialBoothVisit(started, repListener, booth, 'rep_pitch'),
            boothMetrics: recordMetricVisit(current.boothMetrics, booth.id, repListener.id, 'rep_pitch'),
          };
        })(),
      }));

      get().addChatMessage(id, {
        speakerId: 'system',
        speakerName: 'System',
        type: 'system',
        text: `${first.name} and ${second.name} started a hallway conversation.`,
      });
      if (repParticipant && repPitch) {
        get().addChatMessage(id, {
          speakerId: repParticipant.id,
          speakerName: repParticipant.name,
          type: 'agent',
          text: repPitch,
        });
      }
      return id;
    },

    advanceConversation: (conversationId) => {
      const conversation = get().activeConversations[conversationId];
      if (!conversation) return;
      const nextCount = conversation.exchangeCount + 1;
      if (nextCount >= 4) {
        get().endConversation(conversationId);
        return;
      }
      set((state) => ({
        activeConversations: {
          ...state.activeConversations,
          [conversationId]: {
            ...conversation,
            exchangeCount: nextCount,
            lastExchangeAt: Date.now(),
          },
        },
      }));
    },

    endConversation: (conversationId) => {
      const conversation = get().activeConversations[conversationId];
      if (!conversation) return;
      const participants = new Set(conversation.participants);
      set((state) => {
        const nextConversations = { ...state.activeConversations };
        delete nextConversations[conversationId];
        return {
          activeConversations: nextConversations,
          conversationCooldowns: {
            ...state.conversationCooldowns,
            [conversationId]: Date.now() + 30000,
          },
          agents: state.agents.map((agent) =>
            participants.has(agent.id)
              ? { ...agent, current_state: 'IDLE', target_booth: null }
              : agent,
          ),
          boothReps: state.boothReps.map((rep) =>
            participants.has(rep.id)
              ? { ...rep, current_state: 'MANNING_BOOTH', target_booth: rep.booth_id }
              : rep,
          ),
          agentRuntime: Object.fromEntries(
            Object.entries(state.agentRuntime).map(([agentId, runtime]) => {
              if (!participants.has(agentId)) return [agentId, runtime];
              const rep = state.boothReps.find((item) => item.id === agentId);
              return [
                agentId,
                {
                  ...runtime,
                  action: rep ? 'MANNING_BOOTH' : 'STAY_IDLE',
                  dialogue: '',
                  visibleUntil: 0,
                },
              ];
            }),
          ),
        };
      });
    },

    recordBoothVisit: (agentId, boothId, reason = 'visit') => {
      const state = get();
      const participant = [...state.agents, ...state.boothReps, state.player].find((item) => item.id === agentId);
      const booth = getBoothById(boothId);
      if (!participant || !booth) return;

      set((current) => ({
        socialGraph: recordSocialBoothVisit(current.socialGraph, participant, booth, reason),
        boothMetrics: recordMetricVisit(current.boothMetrics, booth.id, participant.id, reason),
        objectives: current.agents.some((agent) => agent.id === agentId)
          ? updateObjectiveProgress(current.objectives, agentId, {
              type: 'booth_visit',
              boothId: booth.id,
              boothName: booth.name,
              reason,
            })
          : current.objectives,
      }));
    },

    sampleBoothDwell: (dwellMs) => {
      if (!Number.isFinite(dwellMs) || dwellMs <= 0) return;
      set((state) => {
        const activeBoothIds = state.agents
          .filter((agent) => agent.current_state === 'BROWSING_BOOTH' && isBoothTarget(agent.target_booth))
          .map((agent) => agent.target_booth);
        if (!activeBoothIds.length) return {};
        return {
          boothMetrics: activeBoothIds.reduce(
            (metrics, boothId) => recordMetricDwell(metrics, boothId, dwellMs),
            state.boothMetrics,
          ),
        };
      });
    },

    getRankedBooths: () => rankBoothMetrics(get().booths, get().boothMetrics),

    setDirectorRunning: (running) => {
      set((state) => ({
        director: {
          ...state.director,
          running,
          nextEventAt: running ? Date.now() + 6000 : state.director.nextEventAt,
        },
      }));
    },

    dismissDirectorEvent: () => {
      set((state) => ({
        director: {
          ...state.director,
          activeEvent: null,
        },
      }));
    },

    triggerDirectorEvent: (eventId, source = 'manual') => {
      const event = typeof eventId === 'string' ? getDirectorEvent(eventId) : eventId;
      if (!event) return null;
      const occurrence = eventOccurrence(event, source);

      set((state) => {
        const nextRuntime = { ...state.agentRuntime };
        const agents = state.agents.map((agent, index) => {
          if (!shouldReactToDirectorEvent(agent, event, index)) return agent;
          nextRuntime[agent.id] = {
            ...(nextRuntime[agent.id] ?? {}),
            ...buildDirectorRuntime(agent, event),
          };
          return {
            ...agent,
            current_state: movementStateForTarget(event.target),
            target_booth: normalizeTargetId(event.target),
          };
        });

        const boothReps = state.boothReps.map((rep) => {
          if (rep.booth_id !== event.target && event.id !== 'investor_walkthrough') return rep;
          const dialogue =
            event.repDirective ??
            (event.type === 'booth_demo'
              ? `${getTargetName(rep.booth_id)} demo is live. Ask me for the practical walkthrough.`
              : 'Investor walkthrough is live, so I am tightening the booth pitch.');
          nextRuntime[rep.id] = {
            ...(nextRuntime[rep.id] ?? {}),
            action: event.type === 'booth_demo' ? 'BOOTH_DEMO' : event.type === 'chaos_offer' ? 'CHAOS_OFFER' : 'BOOTH_PITCH',
            thought: `${event.title}: keep the booth pitch tight and relevant.`,
            dialogue,
            visibleUntil: Date.now() + 7500,
            lastDecisionSource: 'director',
          };
          return rep;
        });

        return {
          agents,
          boothReps,
          agentRuntime: nextRuntime,
          director: {
            ...state.director,
            activeEvent: occurrence,
            history: [occurrence, ...state.director.history].slice(0, 24),
            scheduledIndex:
              source === 'scheduled' ? state.director.scheduledIndex + 1 : state.director.scheduledIndex,
            nextEventAt: Date.now() + 24000,
          },
          socialGraph: {
            ...state.socialGraph,
            topicCounts: {
              ...state.socialGraph.topicCounts,
              ...Object.fromEntries(
                event.topics.map((topic) => [
                  topic,
                  (state.socialGraph.topicCounts[topic] ?? 0) + 1,
                ]),
              ),
            },
          },
        };
      });

      get().addChatMessage('conference', {
        speakerId: 'conference_director',
        speakerName: 'Conference Director',
        type: 'system',
        text: occurrence.announcement,
      });

      return occurrence;
    },

    triggerNextDirectorEvent: () => {
      const state = get();
      if (isDirectorSequenceComplete(state.director.scheduledIndex)) {
        get().generateHighlightReel();
        get().setDirectorRunning(false);
        return null;
      }
      const event = getScheduledDirectorEvent(state.director.scheduledIndex);
      return get().triggerDirectorEvent(event, 'scheduled');
    },

    triggerRandomDirectorEvent: () => {
      const event = pickRandomDirectorEvent(get().director.history);
      return get().triggerDirectorEvent(event, 'random');
    },

    generateHighlightReel: () => {
      const state = get();
      const highlightReel = generateConferenceRecap({
        agents: state.agents,
        boothReps: state.boothReps,
        booths: state.booths,
        chatHistories: state.chatHistories,
        socialGraph: state.socialGraph,
        director: state.director,
        boothMetrics: state.boothMetrics,
      });
      set({ highlightReel });
      return highlightReel;
    },

    closeHighlightReel: () => {
      set({ highlightReel: null });
    },

    setNetworkStatus: (patch) => {
      set((state) => ({
        network: {
          ...state.network,
          ...patch,
        },
      }));
    },

    applyRemoteSnapshot: (snapshot) => {
      if (!snapshot || snapshot.clientId === get().clientId || !Array.isArray(snapshot.agents)) {
        return;
      }
      set((state) => ({
        agents: state.agents.map((agent) => {
          const remote = snapshot.agents.find((item) => item.id === agent.id);
          if (!remote) return agent;
          return {
            ...agent,
            current_state: remote.current_state ?? agent.current_state,
            position: cleanPosition(remote.position ?? agent.position),
            target_booth:
              remote.target_booth === null
                ? null
                : normalizeTargetId(remote.target_booth) ?? agent.target_booth,
          };
        }),
        boothReps: state.boothReps.map((rep) => {
          const remote = snapshot.boothReps?.find?.((item) => item.id === rep.id);
          if (!remote) return rep;
          return {
            ...rep,
            current_state: remote.current_state ?? rep.current_state,
            position: cleanPosition(remote.position ?? rep.position),
            target_booth: normalizeTargetId(remote.target_booth ?? rep.target_booth) ?? rep.target_booth,
          };
        }),
        agentRuntime: Object.fromEntries(
          Object.entries(state.agentRuntime).map(([id, runtime]) => {
            const remote = snapshot.runtime?.[id];
            return [
              id,
              remote
                ? {
                    ...runtime,
                    action: remote.action ?? runtime.action,
                    dialogue: remote.dialogue ?? runtime.dialogue,
                    visibleUntil: remote.dialogue ? Date.now() + 5000 : runtime.visibleUntil,
                  }
                : runtime,
            ];
          }),
        ),
        network: {
          ...state.network,
          lastSyncAt: Date.now(),
        },
      }));
    },

    exportAgentConfig: () => ({
      agents: get().agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        personality: agent.personality,
        inference_type: agent.inference_type,
        api_url: agent.api_url,
        model_name: agent.model_name,
        api_key: agent.api_key,
        current_state: agent.current_state,
        position: { ...agent.position },
        target_booth: agent.target_booth,
      })),
      boothReps: get().boothReps.map((rep) => ({
        id: rep.id,
        role: rep.role,
        booth_id: rep.booth_id,
        name: rep.name,
        personality: rep.personality,
        inference_type: rep.inference_type,
        api_url: rep.api_url,
        model_name: rep.model_name,
        api_key: rep.api_key,
        current_state: rep.current_state,
        position: { ...rep.position },
        target_booth: rep.target_booth,
      })),
    }),
  })),
);
