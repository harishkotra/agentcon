import { BOOTHS, LOUNGE, getTargetPosition } from './store.js';

export const HEATMAP_TOPICS = [
  {
    id: 'evals',
    label: 'Evals',
    color: '#a78bfa',
    pattern: /eval|benchmark|score|regression|harness|reproduc|failure case/i,
  },
  {
    id: 'infra-cost',
    label: 'Infra Cost',
    color: '#38bdf8',
    pattern: /infra|gpu|cost|latency|routing|observability|production|pricing|budget|credit/i,
  },
  {
    id: 'open-models',
    label: 'Open Models',
    color: '#f87171',
    pattern: /open.?source|oss|open.?weight|model|llama|gemma|nemotron|quant|fine.?tun|serving/i,
  },
  {
    id: 'governance',
    label: 'Governance',
    color: '#facc15',
    pattern: /governance|licens|policy|safety|security|responsib|community|maintainer/i,
  },
  {
    id: 'developer-tools',
    label: 'Developer Tools',
    color: '#34d399',
    pattern: /devtools|developer|ide|prompt|workflow|code|review|hackathon|tool/i,
  },
];

const TOPIC_BY_ID = Object.fromEntries(HEATMAP_TOPICS.map((topic) => [topic.id, topic]));

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function classifyTopics(text, fallbackTopicIds = []) {
  const source = String(text ?? '');
  const direct = HEATMAP_TOPICS.filter((topic) => topic.pattern.test(source)).map((topic) => topic.id);
  const fallback = fallbackTopicIds.flatMap((topic) => {
    const topicText = String(topic ?? '').toLowerCase();
    return HEATMAP_TOPICS.filter((candidate) => candidate.pattern.test(topicText)).map((candidate) => candidate.id);
  });
  return [...new Set([...direct, ...fallback])].slice(0, 3);
}

function participantMap(participants) {
  return Object.fromEntries(participants.map((participant) => [participant.id, participant]));
}

function averagePosition(ids, participantsById) {
  const positioned = ids.map((id) => participantsById[id]?.position).filter(Boolean);
  if (!positioned.length) return null;
  return {
    x: positioned.reduce((sum, position) => sum + position.x, 0) / positioned.length,
    y: 0,
    z: positioned.reduce((sum, position) => sum + position.z, 0) / positioned.length,
  };
}

function makePoint({ id, position, topicIds, intensity, label, messageCount = 0 }) {
  if (!position || !topicIds.length) return null;
  const primary = TOPIC_BY_ID[topicIds[0]];
  return {
    id,
    x: position.x,
    z: position.z,
    label,
    topicIds,
    primaryTopic: primary,
    messageCount,
    intensity: clamp(intensity, 0.18, 1),
  };
}

function conversationText(conversation, chatHistories, socialGraph) {
  const messages = (chatHistories[conversation.id] ?? [])
    .slice(-6)
    .map((message) => message.text)
    .join(' ');
  const edgeTopics = Object.keys(socialGraph.edges?.[conversation.id]?.topics ?? {}).join(' ');
  return `${messages} ${edgeTopics}`;
}

function boothText(booth, chatHistories) {
  const messages = (chatHistories[booth.id] ?? [])
    .slice(-8)
    .map((message) => message.text)
    .join(' ');
  return `${booth.name} ${booth.description} ${messages}`;
}

export function buildTopicHeatmapPoints({
  agents = [],
  boothReps = [],
  player = null,
  booths = BOOTHS,
  activeConversations = {},
  chatHistories = {},
  socialGraph = { edges: {} },
  boothMetrics = {},
  director = {},
}) {
  const participants = [...agents, ...boothReps, player].filter(Boolean);
  const byId = participantMap(participants);
  const points = [];

  Object.values(activeConversations).forEach((conversation) => {
    const text = conversationText(conversation, chatHistories, socialGraph);
    const topicIds = classifyTopics(text, director.activeEvent?.topics ?? []);
    const position = averagePosition(conversation.participants, byId);
    const messageCount = chatHistories[conversation.id]?.length ?? 0;
    const point = makePoint({
      id: `conversation-${conversation.id}`,
      position,
      topicIds,
      intensity: 0.45 + messageCount * 0.08,
      label: 'Live conversation',
      messageCount,
    });
    if (point) points.push(point);
  });

  booths.forEach((booth) => {
    const metrics = boothMetrics[booth.id] ?? {};
    const messages = chatHistories[booth.id] ?? [];
    const hasActivity = messages.length || metrics.visits || metrics.dwellMs;
    if (!hasActivity) return;
    const topicIds = classifyTopics(boothText(booth, chatHistories));
    const point = makePoint({
      id: `booth-${booth.id}`,
      position: booth.visitPosition ?? booth.position,
      topicIds,
      intensity: 0.24 + (metrics.visits ?? 0) * 0.05 + Math.min(0.3, (metrics.dwellMs ?? 0) / 90000),
      label: booth.name,
      messageCount: messages.length,
    });
    if (point) points.push(point);
  });

  if (director.activeEvent) {
    const event = director.activeEvent;
    const topicIds = classifyTopics(`${event.title} ${event.announcement}`, event.topics);
    const point = makePoint({
      id: `director-${event.occurrenceId ?? event.id}`,
      position: getTargetPosition(event.target) ?? LOUNGE.position,
      topicIds,
      intensity: 0.72,
      label: event.title,
      messageCount: 1,
    });
    if (point) points.push(point);
  }

  return points
    .sort((first, second) => second.intensity - first.intensity)
    .slice(0, 8);
}
