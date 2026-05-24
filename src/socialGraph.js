const TOPIC_PATTERNS = [
  ['infrastructure', /infra|gpu|routing|latency|observability|vector|deploy|production/i],
  ['developer tools', /devtools|developer|ide|eval|prompt|workflow|review|hackathon/i],
  ['open-source', /open.?source|oss|licens|governance|maintainer|community/i],
  ['models', /model|quant|fine.?tun|benchmark|serving|llama|gemma|nemotron/i],
  ['business', /investor|pricing|budget|traction|customer|lead|founder/i],
  ['conference life', /coffee|wifi|lounge|keynote|stage|selfie|demo/i],
];

const POSITIVE_PATTERN = /love|great|useful|sharp|excited|solid|convinc|sold|impressive|helpful|nice/i;
const NEGATIVE_PATTERN = /boring|vague|slow|expensive|confusing|skeptical|concern|doubt|risk|weak/i;
const FUNNY_PATTERN =
  /awkward|chaos|oops|lol|haha|free credits|hallway famous|panic|spicy|unhinged|acoustic|coffee.*(shortage|survival|panic)|wi.?fi.*(out|down|betray|chaos)/i;

export function getParticipantName(participants, id) {
  return participants.find((participant) => participant.id === id)?.name ?? id;
}

export function getSocialKey(firstId, secondId) {
  return [firstId, secondId].sort().join('__');
}

export function extractTopics(text) {
  const source = String(text ?? '');
  return TOPIC_PATTERNS.filter(([, pattern]) => pattern.test(source)).map(([topic]) => topic);
}

export function scoreMessage(text) {
  const source = String(text ?? '');
  return {
    affinity: POSITIVE_PATTERN.test(source) ? 1 : NEGATIVE_PATTERN.test(source) ? -1 : 0,
    boredom: NEGATIVE_PATTERN.test(source) ? 1 : 0,
    funny: (FUNNY_PATTERN.test(source) ? 2 : 0) + (/[!?]/.test(source) ? 0.5 : 0),
  };
}

function emptyTopicMap() {
  return {};
}

function incrementMap(map, keys, amount = 1) {
  const next = { ...map };
  keys.forEach((key) => {
    next[key] = (next[key] ?? 0) + amount;
  });
  return next;
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function createNode(participant) {
  return {
    id: participant.id,
    name: participant.name,
    role: participant.role ?? (participant.id === 'human_player' ? 'human' : 'attendee'),
    met: [],
    liked: [],
    boredBy: [],
    topics: emptyTopicMap(),
    messages: 0,
    lastSeenAt: null,
  };
}

function createBoothMemory() {
  return {
    visits: 0,
    conviction: 0,
    lastVisitedAt: null,
    reasons: [],
  };
}

export function createInitialSocialGraph(participants = [], booths = []) {
  return {
    nodes: Object.fromEntries(participants.map((participant) => [participant.id, createNode(participant)])),
    edges: {},
    boothAffinity: Object.fromEntries(
      participants.map((participant) => [
        participant.id,
        Object.fromEntries(booths.map((booth) => [booth.id, createBoothMemory()])),
      ]),
    ),
    topicCounts: {},
  };
}

function ensureNode(graph, participant) {
  if (graph.nodes[participant.id]) return graph.nodes[participant.id];
  return createNode(participant);
}

function ensureBoothMap(graph, participantId, booths = []) {
  if (graph.boothAffinity[participantId]) return graph.boothAffinity[participantId];
  return Object.fromEntries(booths.map((booth) => [booth.id, createBoothMemory()]));
}

function ensureBoothMemory(boothMap, boothId) {
  return boothMap[boothId] ?? createBoothMemory();
}

export function recordConversationStart(graph, first, second, contextTopics = []) {
  const key = getSocialKey(first.id, second.id);
  const now = Date.now();
  const firstNode = ensureNode(graph, first);
  const secondNode = ensureNode(graph, second);
  const edge = graph.edges[key] ?? {
    id: key,
    participants: [first.id, second.id],
    meetings: 0,
    exchanges: 0,
    affinity: 0,
    boredom: 0,
    topics: {},
    highlights: [],
    lastMetAt: null,
  };

  return {
    ...graph,
    nodes: {
      ...graph.nodes,
      [first.id]: {
        ...firstNode,
        name: first.name,
        met: unique([...firstNode.met, second.id]),
        lastSeenAt: now,
      },
      [second.id]: {
        ...secondNode,
        name: second.name,
        met: unique([...secondNode.met, first.id]),
        lastSeenAt: now,
      },
    },
    edges: {
      ...graph.edges,
      [key]: {
        ...edge,
        meetings: edge.meetings + 1,
        topics: incrementMap(edge.topics, contextTopics),
        lastMetAt: now,
      },
    },
    topicCounts: incrementMap(graph.topicCounts, contextTopics),
  };
}

export function recordConversationMessage(graph, threadId, message) {
  if (!threadId?.includes('__') || !message?.speakerId || message.speakerId === 'system') {
    return graph;
  }

  const edge = graph.edges[threadId];
  const node = graph.nodes[message.speakerId];
  if (!edge || !node) return graph;

  const topics = extractTopics(message.text);
  const score = scoreMessage(message.text);
  const nextAffinity = edge.affinity + score.affinity;
  const nextBoredom = edge.boredom + score.boredom;
  const otherId = edge.participants.find((id) => id !== message.speakerId);
  const liked = score.affinity > 0 && otherId ? unique([...node.liked, otherId]) : node.liked;
  const boredBy = score.boredom > 0 && otherId ? unique([...node.boredBy, otherId]) : node.boredBy;
  const highlight =
    score.funny >= 2 || score.affinity !== 0
      ? [{ speakerName: message.speakerName, text: message.text, score: score.funny + Math.abs(score.affinity) }]
      : [];

  return {
    ...graph,
    nodes: {
      ...graph.nodes,
      [message.speakerId]: {
        ...node,
        messages: node.messages + 1,
        liked,
        boredBy,
        topics: incrementMap(node.topics, topics),
        lastSeenAt: Date.now(),
      },
    },
    edges: {
      ...graph.edges,
      [threadId]: {
        ...edge,
        exchanges: edge.exchanges + 1,
        affinity: nextAffinity,
        boredom: nextBoredom,
        topics: incrementMap(edge.topics, topics),
        highlights: [...edge.highlights, ...highlight].slice(-6),
      },
    },
    topicCounts: incrementMap(graph.topicCounts, topics),
  };
}

export function recordBoothVisit(graph, participant, booth, reason = 'visit') {
  const now = Date.now();
  const topics = extractTopics(`${booth.name} ${booth.description}`);
  const node = ensureNode(graph, participant);
  const boothMap = ensureBoothMap(graph, participant.id, [booth]);
  const memory = ensureBoothMemory(boothMap, booth.id);

  return {
    ...graph,
    nodes: {
      ...graph.nodes,
      [participant.id]: {
        ...node,
        name: participant.name,
        topics: incrementMap(node.topics, topics),
        lastSeenAt: now,
      },
    },
    boothAffinity: {
      ...graph.boothAffinity,
      [participant.id]: {
        ...boothMap,
        [booth.id]: {
          ...memory,
          visits: memory.visits + 1,
          conviction: memory.conviction + (reason === 'rep_pitch' ? 2 : 1),
          lastVisitedAt: now,
          reasons: unique([...memory.reasons, reason]).slice(-4),
        },
      },
    },
    topicCounts: incrementMap(graph.topicCounts, topics),
  };
}

function topEntries(map, limit = 3) {
  return Object.entries(map ?? {})
    .sort(([, first], [, second]) => second - first)
    .slice(0, limit)
    .map(([key]) => key);
}

export function summarizeAgentSocialMemory(graph, participantId, participants = [], booths = []) {
  const node = graph.nodes[participantId];
  if (!node) return null;

  const boothMap = graph.boothAffinity[participantId] ?? {};
  const convincedBooths = Object.entries(boothMap)
    .map(([boothId, memory]) => ({
      boothId,
      name: booths.find((booth) => booth.id === boothId)?.name ?? boothId,
      score: memory.conviction + memory.visits,
    }))
    .filter((item) => item.score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, 3);

  return {
    met: node.met.map((id) => getParticipantName(participants, id)),
    liked: node.liked.map((id) => getParticipantName(participants, id)),
    boredBy: node.boredBy.map((id) => getParticipantName(participants, id)),
    topics: topEntries(node.topics),
    convincedBooths,
  };
}

export function getTopRelationship(graph, participants = []) {
  const edge = Object.values(graph.edges)
    .sort((first, second) => {
      const firstScore = first.exchanges + first.meetings * 2 + Math.abs(first.affinity) + first.boredom;
      const secondScore = second.exchanges + second.meetings * 2 + Math.abs(second.affinity) + second.boredom;
      return secondScore - firstScore;
    })[0];

  if (!edge) return null;
  return {
    ...edge,
    names: edge.participants.map((id) => getParticipantName(participants, id)),
    topTopics: topEntries(edge.topics),
  };
}
