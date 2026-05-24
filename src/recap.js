import { rankBoothMetrics } from './boothMetrics.js';
import { getTopRelationship, scoreMessage, summarizeAgentSocialMemory } from './socialGraph.js';

const MUNDANE_QUOTE_PATTERN =
  /^(heading|walking|browsing|talking|starting|snapping|checking|welcome to|i am checking|i can answer|arriving|going)\b/i;
const REAL_FUNNY_PATTERN =
  /chaos|awkward|oops|lol|haha|panic|spicy|unhinged|hot take|drama|free credits|hallway famous|somehow|accidentally|plot twist|acoustic|coffee.*(shortage|rush|out|panic|survival)|wi.?fi.*(out|down|unstable|betray|chaos)|benchmarks?.*(fight|war|drama|acoustic)|licens.*(fight|drama|lawyer)/i;
const SHARP_QUOTE_PATTERN = /actually|basically|please|never|always|somebody|everyone|nobody|why is|who let|sounds like/i;

function allMessages(chatHistories) {
  return Object.values(chatHistories)
    .flat()
    .filter((message) => message?.type !== 'system' && message?.text);
}

function isQuoteCandidate(message) {
  const text = String(message?.text ?? '').trim();
  if (text.length < 18 || text.length > 220) return false;
  if (MUNDANE_QUOTE_PATTERN.test(text)) return false;
  return text.split(/\s+/).length >= 4;
}

function quoteScore(message) {
  if (!isQuoteCandidate(message)) return -Infinity;
  const text = String(message.text);
  return (
    (REAL_FUNNY_PATTERN.test(text) ? 6 : 0) +
    (SHARP_QUOTE_PATTERN.test(text) ? 2 : 0) +
    (/[!?]/.test(text) ? 1 : 0) +
    Math.min(text.length / 160, 1)
  );
}

function buildChaosMoment(director, hottestBooth, topRelationship) {
  const latestEvent = director?.history?.[0];
  if (latestEvent) {
    return {
      text: `${latestEvent.title} hijacked the floor and sent everyone pretending this was absolutely part of their plan.`,
      speakerName: 'Conference Director',
      generated: true,
    };
  }
  if (topRelationship?.names?.length === 2) {
    return {
      text: `${topRelationship.names[0]} and ${topRelationship.names[1]} created the closest thing this expo had to a group chat argument.`,
      speakerName: 'Recap Bot',
      generated: true,
    };
  }
  if (hottestBooth) {
    return {
      text: `${hottestBooth.name} became the booth everyone drifted toward like it had better snacks than the lounge.`,
      speakerName: 'Recap Bot',
      generated: true,
    };
  }
  return null;
}

function pickFunniestQuote(messages, director, hottestBooth, topRelationship) {
  const quote = [...messages]
    .map((message) => ({ ...message, recapScore: quoteScore(message) }))
    .filter((message) => message.recapScore >= 3)
    .sort((first, second) => second.recapScore - first.recapScore)[0];

  return quote ?? buildChaosMoment(director, hottestBooth, topRelationship);
}

function boothScore(graph, boothId, chatHistories) {
  const affinityScore = Object.values(graph.boothAffinity ?? {}).reduce((sum, boothMap) => {
    const memory = boothMap?.[boothId];
    return sum + (memory?.visits ?? 0) * 2 + (memory?.conviction ?? 0);
  }, 0);
  return affinityScore + (chatHistories[boothId]?.length ?? 0);
}

function rankBooths(booths, graph, chatHistories) {
  return booths
    .map((booth) => ({
      id: booth.id,
      name: booth.name,
      score: boothScore(graph, booth.id, chatHistories),
    }))
    .sort((first, second) => second.score - first.score);
}

function rankModels(participants, messages, graph) {
  const rows = new Map();
  participants
    .filter((participant) => participant.model_name)
    .forEach((participant) => {
      const current = rows.get(participant.model_name) ?? {
        model: participant.model_name,
        score: 0,
        speakers: new Set(),
      };
      current.speakers.add(participant.name);
      current.score += graph.nodes[participant.id]?.met?.length ?? 0;
      current.score += graph.nodes[participant.id]?.messages ?? 0;
      rows.set(participant.model_name, current);
    });

  messages.forEach((message) => {
    const participant = participants.find((item) => item.id === message.speakerId);
    if (!participant?.model_name) return;
    const current = rows.get(participant.model_name);
    current.score += 1 + scoreMessage(message.text).funny * 0.25;
  });

  return [...rows.values()].sort((first, second) => second.score - first.score);
}

function mostSocialAgent(agents, graph) {
  return [...agents]
    .map((agent) => {
      const node = graph.nodes[agent.id];
      return {
        name: agent.name,
        score: (node?.met?.length ?? 0) * 3 + (node?.messages ?? 0),
        metCount: node?.met?.length ?? 0,
      };
    })
    .sort((first, second) => second.score - first.score)[0] ?? null;
}

function buildStorylines(agents, participants, booths, graph, hottestBooth, ignoredBooth, topRelationship) {
  const lines = [];
  if (topRelationship?.names?.length === 2) {
    lines.push(
      `${topRelationship.names[0]} and ${topRelationship.names[1]} produced the floor's best hallway drama${
        topRelationship.topTopics.length ? ` over ${topRelationship.topTopics.join(', ')}` : ''
      }.`,
    );
  }

  agents.forEach((agent) => {
    const memory = summarizeAgentSocialMemory(graph, agent.id, participants, booths);
    const booth = memory?.convincedBooths?.[0];
    if (booth) {
      lines.push(`${agent.name} got quietly converted by ${booth.name} and may deny it later.`);
    }
  });

  if (hottestBooth) lines.push(`${hottestBooth.name} had main-character energy on the expo floor.`);
  if (ignoredBooth && ignoredBooth.score === 0) {
    lines.push(`${ignoredBooth.name} entered witness protection. Nobody found it.`);
  } else if (ignoredBooth) {
    lines.push(`${ignoredBooth.name} stayed quiet enough to qualify as an indie film.`);
  }
  return lines.slice(0, 5);
}

export function generateConferenceRecap({
  agents = [],
  boothReps = [],
  booths = [],
  chatHistories = {},
  socialGraph,
  director,
  boothMetrics = null,
}) {
  const participants = [...agents, ...boothReps];
  const messages = allMessages(chatHistories);
  const rankedBooths = boothMetrics
    ? rankBoothMetrics(booths, boothMetrics)
    : rankBooths(booths, socialGraph, chatHistories);
  const hottestBooth = rankedBooths[0] ?? null;
  const ignoredBooth = rankedBooths[rankedBooths.length - 1] ?? null;
  const topRelationship = getTopRelationship(socialGraph, participants);
  const funniestQuote = pickFunniestQuote(messages, director, hottestBooth, topRelationship);
  const socialAgent = mostSocialAgent(agents, socialGraph);
  const topModel = rankModels(participants, messages, socialGraph)[0] ?? null;
  const storylines = buildStorylines(
    agents,
    participants,
    booths,
    socialGraph,
    hottestBooth,
    ignoredBooth,
    topRelationship,
  );

  const eventCount = director?.history?.length ?? 0;
  const shareText = [
    'Virtual AI Conference recap',
    hottestBooth ? `Booth with main-character energy: ${hottestBooth.name}` : null,
    socialAgent ? `Networking MVP: ${socialAgent.name}` : null,
    topModel ? `Model MVP: ${topModel.model}` : null,
    funniestQuote
      ? `${funniestQuote.generated ? 'Meme moment' : 'Best quote'}: "${funniestQuote.text}" - ${funniestQuote.speakerName}`
      : null,
    topRelationship?.names?.length === 2
      ? `Hallway drama: ${topRelationship.names[0]} x ${topRelationship.names[1]}`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    id: crypto?.randomUUID?.() ?? `recap_${Date.now()}`,
    createdAt: Date.now(),
    eventCount,
    funniestQuote,
    quoteCardLabel: funniestQuote?.generated ? 'Meme moment' : 'Best quote',
    hottestBooth,
    winningBooth: hottestBooth,
    ignoredBooth,
    bestDebate: topRelationship,
    mostSocialAgent: socialAgent,
    topModel: topModel
      ? {
          model: topModel.model,
          score: Math.round(topModel.score * 10) / 10,
          speakers: [...topModel.speakers],
        }
      : null,
    storylines,
    shareText,
  };
}
