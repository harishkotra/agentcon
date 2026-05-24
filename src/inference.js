import {
  BOOTHS,
  LOUNGE,
  VENUE_ZONES,
  VISITABLE_TARGETS,
  getConversationId,
  isBoothTarget,
  normalizeTargetId,
} from './store.js';
import { getModelPersona } from './modelPersonas.js';
import { describeObjectiveForPrompt } from './objectives.js';

const DEFAULT_TIMEOUT_MS = 8500;
const ALLOWED_ACTIONS = [
  'GO_TO_BOOTH',
  'GO_TO_LOUNGE',
  'GO_TO_ZONE',
  'GO_TO_STAGE',
  'GO_TO_ENTRY',
  'TAKE_SELFIE',
  'TALK_TO_AGENT',
  'BROWSE_BOOTH',
  'STAY_IDLE',
];

function pickObjectiveFallbackDestination(agent, objective) {
  if (!objective || objective.completed) return null;
  if (objective.id === 'ask_keynote_question') return VISITABLE_TARGETS.find((target) => target.id === 'Main-Stage');
  if (objective.id === 'avoid_salespeople') return VISITABLE_TARGETS.find((target) => target.id === 'Poster-Walk') ?? LOUNGE;
  if (objective.id === 'find_vendor') return BOOTHS.find((booth) => booth.id !== agent?.target_booth);
  if (objective.id === 'collect_stickers' || objective.id === 'compare_two_booths') {
    return BOOTHS.find((booth) => !objective.visitedBooths?.includes(booth.id)) ?? LOUNGE;
  }
  if (objective.id === 'recruit_maintainer') return VISITABLE_TARGETS.find((target) => target.id === 'Open-Source-Models-Booth');
  return null;
}

function pickFallbackDestination(agent, objective = null) {
  const objectiveDestination = pickObjectiveFallbackDestination(agent, objective);
  if (objectiveDestination) return objectiveDestination;
  const candidates = VISITABLE_TARGETS.filter((target) => target.id !== agent?.target_booth);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? LOUNGE;
}

export function fallbackDecision(reason = 'Endpoint unavailable', agent = null, objective = null) {
  const destination = pickFallbackDestination(agent, objective);
  const action = isBoothTarget(destination.id)
    ? 'GO_TO_BOOTH'
    : destination.id === LOUNGE.id
      ? 'GO_TO_LOUNGE'
      : 'GO_TO_ZONE';
  return {
    thought: `Fallback route planner active because ${reason}. I will keep moving through the venue.`,
    action,
    target: destination.id,
    dialogue: `Heading toward ${destination.name}.`,
  };
}

export function buildAgentPrompt({
  agent,
  agents,
  booths = BOOTHS,
  lounge = LOUNGE,
  nearbyAgents = [],
  activeConversation = null,
  conversationHistory = [],
  worldHistory = [],
  boothContext = null,
  directorEvent = null,
  socialMemory = null,
  objective = null,
}) {
  const otherAgents = agents
    .filter((item) => item.id !== agent.id)
    .map(
      (item) =>
        `${item.name}: state=${item.current_state}, position=(${item.position.x.toFixed(1)}, ${item.position.z.toFixed(1)})`,
    );

  const recentConversation = conversationHistory
    .slice(-3)
    .map((message) => `${message.speakerName}: ${message.text}`)
    .join('\n');

  const recentWorld = worldHistory
    .slice(-8)
    .map((message) => `${message.speakerName ?? 'System'}: ${message.text}`)
    .join('\n');

  const boothList = booths
    .map((booth) => `${booth.id} (${booth.name}): ${booth.description}`)
    .join('\n');

  const zoneList = VENUE_ZONES.map(
    (zone) => `${zone.id} (${zone.name}): ${zone.description}`,
  ).join('\n');

  const nearbyList = nearbyAgents.length
    ? nearbyAgents.map((item) => `${item.name} at ${item.distance.toFixed(1)}m`).join(', ')
    : 'No one is within 2 meters.';
  const modelPersona = getModelPersona(agent.model_name);
  const objectiveLine = describeObjectiveForPrompt(objective);

  const memoryLines = socialMemory
    ? [
        socialMemory.met.length ? `Met: ${socialMemory.met.join(', ')}` : '',
        socialMemory.liked.length ? `Liked: ${socialMemory.liked.join(', ')}` : '',
        socialMemory.boredBy.length ? `Bored by: ${socialMemory.boredBy.join(', ')}` : '',
        socialMemory.topics.length ? `Known interests: ${socialMemory.topics.join(', ')}` : '',
        socialMemory.convincedBooths.length
          ? `Booths currently convincing them: ${socialMemory.convincedBooths
              .map((booth) => booth.name)
              .join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const conversationInstruction = activeConversation
    ? `You are in CONVERSATION_EVENT ${activeConversation.id}. Reply to the conversation briefly. Prefer TALK_TO_AGENT unless the exchange should end.`
    : 'You are free to move, browse, or stay idle.';

  return [
    {
      role: 'system',
      content: [
        'You control one autonomous AI conference attendee in a 3D simulation.',
        'The frontend handles physics and movement. Never output raw coordinates.',
        'Return only valid JSON with exactly these keys: thought, action, target, dialogue.',
        `Allowed actions: ${ALLOWED_ACTIONS.join(', ')}.`,
        'Use GO_TO_BOOTH with target one of: AI-Infrastructure-Booth, DevTools-Booth, Open-Source-Models-Booth.',
        'Use GO_TO_LOUNGE with target Networking-Lounge.',
        'Use GO_TO_ZONE for Entry-Gate, Main-Stage, Poster-Walk, Coffee-Bar, or Selfie-Wall.',
        'Use GO_TO_STAGE with target Main-Stage when attending a keynote.',
        'Use GO_TO_ENTRY with target Entry-Gate when arriving or resetting to registration.',
        'Use TAKE_SELFIE with target Selfie-Wall when the agent wants a photo-op.',
        'Use TALK_TO_AGENT during conversations. Keep dialogue under 28 words.',
        'Your private mini objective should steer movement and dialogue unless a live conversation or director event is urgent.',
        'Dialogue should sound like a specific conference attendee, not a navigation status. Prefer witty, concrete, slightly opinionated remarks when natural.',
        `Model persona: ${modelPersona.label} / ${modelPersona.stance}. Let this affect decisions and dialogue: ${modelPersona.behavior}.`,
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Agent profile: ${agent.name}`,
        `Personality: ${agent.personality}`,
        `Current state: ${agent.current_state}`,
        `Current target: ${agent.target_booth ?? 'none'}`,
        `Current position: (${agent.position.x.toFixed(1)}, ${agent.position.z.toFixed(1)})`,
        `Networking lounge: ${lounge.description}`,
        '',
        'Booths:',
        boothList,
        '',
        'Other venue zones:',
        zoneList,
        '',
        `Nearby entities: ${nearbyList}`,
        '',
        'Other agents:',
        otherAgents.join('\n'),
        '',
        boothContext ? `Current booth context: ${boothContext.name}: ${boothContext.description}` : '',
        directorEvent
          ? `Active conference director event: ${directorEvent.title}. ${directorEvent.announcement}. Suggested target: ${directorEvent.target}. Topics: ${directorEvent.topics.join(', ')}.`
          : '',
        memoryLines ? `Your social memory:\n${memoryLines}` : '',
        objectiveLine ? `Your private mini objective:\n${objectiveLine}` : '',
        conversationInstruction,
        recentConversation ? `Previous conversation messages:\n${recentConversation}` : '',
        recentWorld ? `Recent world history:\n${recentWorld}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];
}

export function boothRepFallbackDecision(reason = 'Endpoint unavailable', rep = null, booth = null) {
  return {
    thought: `Booth rep fallback active because ${reason}. I will keep the conversation focused on the assigned booth.`,
    action: 'BOOTH_PITCH',
    target: booth?.id ?? rep?.booth_id ?? null,
    dialogue: `I can answer questions about ${booth?.name ?? 'this booth'} and its demos.`,
  };
}

export function buildBoothRepPrompt({
  rep,
  booth,
  activeConversation = null,
  conversationHistory = [],
  worldHistory = [],
  directorEvent = null,
}) {
  const recentConversation = conversationHistory
    .slice(-3)
    .map((message) => `${message.speakerName}: ${message.text}`)
    .join('\n');

  const recentWorld = worldHistory
    .slice(-6)
    .map((message) => `${message.speakerName ?? 'System'}: ${message.text}`)
    .join('\n');
  const modelPersona = getModelPersona(rep.model_name);

  return [
    {
      role: 'system',
      content: [
        'You control a stationary booth representative in a 3D AI conference simulator.',
        'You never move around the venue and never suggest coordinates.',
        'You only talk about the booth you represent. If asked about another booth, politely redirect to your booth.',
        'Return only valid JSON with exactly these keys: thought, action, target, dialogue.',
        'Allowed actions: BOOTH_PITCH, TALK_TO_AGENT, STAY_IDLE.',
        'Keep dialogue under 28 words.',
        'Dialogue should sound like a real booth rep with a sharp pitch, not generic helpdesk copy.',
        `Model persona: ${modelPersona.label} / ${modelPersona.stance}. Let this affect the booth pitch: ${modelPersona.behavior}.`,
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `Booth rep profile: ${rep.name}`,
        `Personality: ${rep.personality}`,
        `Assigned booth: ${booth?.id ?? rep.booth_id} (${booth?.name ?? 'Unknown booth'})`,
        `Booth description: ${booth?.description ?? 'No booth description available.'}`,
        `Current state: ${rep.current_state}`,
        directorEvent
          ? `Active conference event: ${directorEvent.title}. ${directorEvent.announcement}. Stay focused on your assigned booth while reacting.`
          : '',
        activeConversation ? `Conversation: ${activeConversation.id}` : 'No active conversation.',
        recentConversation ? `Previous conversation messages:\n${recentConversation}` : '',
        recentWorld ? `Recent world history:\n${recentWorld}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];
}

function endpointToChatCompletionsUrl(apiUrl) {
  const base = String(apiUrl ?? '').trim();
  if (!base) throw new Error('Missing api_url');
  if (/\/chat\/completions\/?$/.test(base)) return base.replace(/\/$/, '');
  return `${base.replace(/\/$/, '')}/chat/completions`;
}

function shouldSendApiKey(apiKey) {
  const value = String(apiKey ?? '').trim();
  if (!value) return false;
  return !/optional|none|null|undefined/i.test(value);
}

function stripMarkdownFence(text) {
  return text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
}

export function parseDecisionFromText(rawText, validator = validateDecision) {
  if (typeof rawText === 'object' && rawText !== null) {
    return validator(rawText);
  }

  const text = stripMarkdownFence(String(rawText ?? ''));
  if (!text) throw new Error('Empty LLM response');

  const candidates = [text];
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  let lastError = null;
  for (const candidate of candidates) {
    try {
      return validator(JSON.parse(candidate));
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error('Could not parse LLM JSON');
}

function validateDecision(decision) {
  const action = String(decision?.action ?? '').toUpperCase();
  if (!ALLOWED_ACTIONS.includes(action)) {
    throw new Error(`Unsupported action: ${action || 'missing'}`);
  }

  const target = decision?.target == null ? null : String(decision.target);
  if (action === 'GO_TO_BOOTH' && !isBoothTarget(target)) {
    throw new Error(`GO_TO_BOOTH requires a known target, got: ${target}`);
  }
  if (
    ['GO_TO_LOUNGE', 'GO_TO_ZONE', 'GO_TO_STAGE', 'GO_TO_ENTRY'].includes(action) &&
    !normalizeTargetId(target)
  ) {
    throw new Error(`${action} requires a known target, got: ${target}`);
  }
  if (action === 'TAKE_SELFIE' && normalizeTargetId(target) !== 'Selfie-Wall') {
    throw new Error(`TAKE_SELFIE requires Selfie-Wall target, got: ${target}`);
  }

  return {
    thought: String(decision?.thought ?? 'No thought provided.').slice(0, 600),
    action,
    target,
    dialogue: String(decision?.dialogue ?? '').slice(0, 240),
  };
}

function validateBoothRepDecision(decision) {
  const action = String(decision?.action ?? '').toUpperCase();
  const allowedActions = ['BOOTH_PITCH', 'TALK_TO_AGENT', 'STAY_IDLE'];
  if (!allowedActions.includes(action)) {
    throw new Error(`Unsupported booth rep action: ${action || 'missing'}`);
  }

  return {
    thought: String(decision?.thought ?? 'Staying focused on the assigned booth.').slice(0, 600),
    action,
    target: decision?.target == null ? null : String(decision.target).slice(0, 120),
    dialogue: String(decision?.dialogue ?? '').slice(0, 240),
  };
}

function readOpenAICompatibleContent(payload) {
  if (payload?.choices?.[0]?.message?.content) return payload.choices[0].message.content;
  if (payload?.choices?.[0]?.text) return payload.choices[0].text;
  if (payload?.message?.content) return payload.message.content;
  if (payload?.output_text) return payload.output_text;
  if (payload?.response) return payload.response;
  return payload;
}

async function requestOpenAICompatibleDecision({
  agent,
  messages,
  validator = validateDecision,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (shouldSendApiKey(agent.api_key)) {
      headers.Authorization = `Bearer ${agent.api_key}`;
    }

    const url = endpointToChatCompletionsUrl(agent.api_url);
    const body = {
      model: agent.model_name,
      messages,
      temperature: 0.7,
      stream: false,
      response_format: { type: 'json_object' },
    };

    let response = await fetch(url, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    if (response.status === 400 || response.status === 422) {
      const { response_format, ...bodyWithoutJsonMode } = body;
      response = await fetch(url, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify(bodyWithoutJsonMode),
      });
    }

    if (!response.ok) {
      throw new Error(`Inference HTTP ${response.status}`);
    }

    const payload = await response.json();
    const content = readOpenAICompatibleContent(payload);
    return parseDecisionFromText(content, validator);
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function queryAgentDecision({
  agent,
  agents,
  booths = BOOTHS,
  lounge = LOUNGE,
  nearbyAgents = [],
  activeConversation = null,
  chatHistories = {},
  worldHistory = [],
  boothContext = null,
  directorEvent = null,
  socialMemory = null,
  objective = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const conversationId = activeConversation
    ? activeConversation.id
    : nearbyAgents[0]?.id
      ? getConversationId(agent.id, nearbyAgents[0].id)
      : 'conference';

  const messages = buildAgentPrompt({
    agent,
    agents,
    booths,
    lounge,
    nearbyAgents,
    activeConversation,
    conversationHistory: chatHistories[conversationId] ?? [],
    worldHistory,
    boothContext,
    directorEvent,
    socialMemory,
    objective,
  });

  try {
    return await requestOpenAICompatibleDecision({
      agent,
      messages,
      validator: validateDecision,
      timeoutMs,
    });
  } catch (error) {
    return fallbackDecision(
      error?.name === 'AbortError' ? 'Inference request timed out' : error.message,
      agent,
      objective,
    );
  }
}

export async function queryBoothRepDecision({
  rep,
  booth,
  activeConversation = null,
  chatHistories = {},
  worldHistory = [],
  directorEvent = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const conversationId = activeConversation?.id ?? booth?.id ?? 'conference';
  const messages = buildBoothRepPrompt({
    rep,
    booth,
    activeConversation,
    conversationHistory: chatHistories[conversationId] ?? [],
    worldHistory,
    directorEvent,
  });

  try {
    return await requestOpenAICompatibleDecision({
      agent: rep,
      messages,
      validator: validateBoothRepDecision,
      timeoutMs,
    });
  } catch (error) {
    return boothRepFallbackDecision(
      error?.name === 'AbortError' ? 'Inference request timed out' : error.message,
      rep,
      booth,
    );
  }
}
