const MODEL_PERSONAS = [
  {
    match: /gemma/i,
    label: 'Gemma',
    stance: 'Concise mediator',
    behavior: 'summarizes tradeoffs quickly, asks practical follow-ups, and avoids long speeches',
    eventBias: ['developer tools', 'open-source', 'community', 'product'],
  },
  {
    match: /nemotron/i,
    label: 'Nemotron',
    stance: 'Skeptical operator',
    behavior: 'stress-tests claims, pushes on reliability, and asks for evidence before buying the pitch',
    eventBias: ['infrastructure', 'benchmarks', 'licensing', 'reliability', 'operations'],
  },
];

const DEFAULT_PERSONA = {
  label: 'OpenAI-compatible',
  stance: 'Generalist',
  behavior: 'balances curiosity with practical conference networking',
  eventBias: ['networking', 'product'],
};

function allMessages(chatHistories) {
  return Object.values(chatHistories ?? {})
    .flat()
    .filter((message) => message?.speakerId && message?.text && message.type !== 'system');
}

export function getModelPersona(modelName) {
  return MODEL_PERSONAS.find((persona) => persona.match.test(String(modelName ?? ''))) ?? DEFAULT_PERSONA;
}

export function getModelLabel(modelName) {
  return getModelPersona(modelName).label;
}

export function getModelDramaRows(participants = [], socialGraph, chatHistories = {}) {
  const messages = allMessages(chatHistories);
  const rows = new Map();

  participants
    .filter((participant) => participant.model_name)
    .forEach((participant) => {
      const persona = getModelPersona(participant.model_name);
      const current = rows.get(participant.model_name) ?? {
        model: participant.model_name,
        label: persona.label,
        stance: persona.stance,
        behavior: persona.behavior,
        agents: [],
        questions: 0,
        conciseLines: 0,
        skepticalLines: 0,
        score: 0,
      };
      const node = socialGraph?.nodes?.[participant.id];
      current.agents.push(participant.name);
      current.score += (node?.met?.length ?? 0) * 2 + (node?.messages ?? 0);
      rows.set(participant.model_name, current);
    });

  messages.forEach((message) => {
    const participant = participants.find((item) => item.id === message.speakerId);
    if (!participant?.model_name) return;
    const row = rows.get(participant.model_name);
    const text = String(message.text);
    if (text.includes('?')) row.questions += 1;
    if (text.split(/\s+/).length <= 14) row.conciseLines += 1;
    if (/skeptic|prove|evidence|benchmark|latency|risk|cost|licens/i.test(text)) row.skepticalLines += 1;
    row.score += 1 + (text.includes('?') ? 0.5 : 0);
  });

  return [...rows.values()].sort((first, second) => second.score - first.score);
}
