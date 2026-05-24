const OBJECTIVE_ASSIGNMENTS = {
  agent_1: 'collect_stickers',
  agent_2: 'find_vendor',
  agent_3: 'ask_keynote_question',
  agent_4: 'compare_two_booths',
  agent_5: 'avoid_salespeople',
};

export const MINI_OBJECTIVES = {
  find_vendor: {
    id: 'find_vendor',
    title: 'Find a vendor',
    description: 'Identify one booth that can solve a real deployment problem, then ask a buying question.',
    prompt: 'Find a credible vendor, visit their booth, and ask a practical buying or deployment question.',
  },
  recruit_maintainer: {
    id: 'recruit_maintainer',
    title: 'Recruit a maintainer',
    description: 'Find someone who cares about open-source sustainability and start a maintainer conversation.',
    prompt: 'Look for OSS maintainers or open-model people and recruit help without sounding like a pitch deck.',
  },
  avoid_salespeople: {
    id: 'avoid_salespeople',
    title: 'Avoid salespeople',
    description: 'Prefer peer conversations, stage seats, coffee, and posters while dodging booth pitches.',
    prompt: 'Avoid salespeople when possible. Prefer peer conversations and technical spaces over rep pitches.',
  },
  collect_stickers: {
    id: 'collect_stickers',
    title: 'Collect stickers',
    description: 'Visit two different booths and leave with enough swag to prove it happened.',
    prompt: 'Collect stickers by visiting at least two different booths.',
  },
  ask_keynote_question: {
    id: 'ask_keynote_question',
    title: 'Ask a keynote question',
    description: 'Take a main-stage seat, then ask a pointed question when the moment is right.',
    prompt: 'Get to the main stage and ask a concise, pointed question about the keynote.',
  },
  compare_two_booths: {
    id: 'compare_two_booths',
    title: 'Compare two booths',
    description: 'Visit two different booths and compare which one is more useful.',
    prompt: 'Compare two booths before committing to a favorite.',
  },
};

function clampProgress(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function appendEvidence(objective, text) {
  if (!text) return objective.evidence;
  return [text, ...(objective.evidence ?? [])].slice(0, 4);
}

function createObjectiveState(objectiveId) {
  const definition = MINI_OBJECTIVES[objectiveId] ?? MINI_OBJECTIVES.compare_two_booths;
  return {
    id: definition.id,
    title: definition.title,
    description: definition.description,
    prompt: definition.prompt,
    progress: 0,
    completed: false,
    evidence: [],
    visitedBooths: [],
    peerChats: 0,
    repChats: 0,
    questionsAsked: 0,
    stageVisited: false,
  };
}

function complete(objective, evidence) {
  return {
    ...objective,
    progress: 100,
    completed: true,
    evidence: appendEvidence(objective, evidence),
  };
}

function withProgress(objective, progress, evidence, patch = {}) {
  const nextProgress = clampProgress(Math.max(objective.progress ?? 0, progress));
  return {
    ...objective,
    ...patch,
    progress: nextProgress,
    completed: nextProgress >= 100 || objective.completed,
    evidence: appendEvidence(objective, evidence),
  };
}

function boothVisit(objective, event) {
  const visitedBooths = unique([...(objective.visitedBooths ?? []), event.boothId]);
  return { visitedBooths, boothLabel: event.boothName ?? event.boothId };
}

function isQuestion(text) {
  return /\?|\bwhy\b|\bhow\b|\bwhat\b|\bwhich\b|\bcan\b|\bdoes\b|\bshould\b/i.test(String(text ?? ''));
}

function updateFindVendor(objective, event) {
  if (event.type === 'booth_visit') {
    const { visitedBooths, boothLabel } = boothVisit(objective, event);
    return withProgress(objective, 45, `Visited ${boothLabel} as a vendor candidate.`, { visitedBooths });
  }
  if (event.type === 'conversation_start' && event.isBoothRep) {
    return withProgress(objective, 75, `Started a vendor chat with ${event.otherName}.`, {
      repChats: (objective.repChats ?? 0) + 1,
    });
  }
  if (event.type === 'message' && event.boothId && isQuestion(event.text)) {
    return complete(
      {
        ...objective,
        questionsAsked: (objective.questionsAsked ?? 0) + 1,
      },
      'Asked a booth question that could qualify a vendor.',
    );
  }
  return objective;
}

function updateRecruitMaintainer(objective, event) {
  const source = `${event.otherName ?? ''} ${event.text ?? ''}`.toLowerCase();
  const maintainerSignal = /oss|open.?source|maintainer|governance|license|community/.test(source);
  if (event.type === 'conversation_start' && maintainerSignal) {
    return withProgress(objective, 80, `Found a maintainer-adjacent conversation with ${event.otherName}.`, {
      peerChats: (objective.peerChats ?? 0) + 1,
    });
  }
  if (event.type === 'message' && maintainerSignal) {
    return complete(objective, 'Turned the conversation toward OSS maintenance.');
  }
  return objective;
}

function updateAvoidSalespeople(objective, event) {
  if (event.type === 'conversation_start' && event.isBoothRep) {
    const repChats = (objective.repChats ?? 0) + 1;
    return {
      ...objective,
      repChats,
      progress: clampProgress(Math.max(0, (objective.progress ?? 0) - 25)),
      evidence: appendEvidence(objective, `Got pulled into a rep pitch with ${event.otherName}.`),
    };
  }
  if (event.type === 'conversation_start') {
    const peerChats = (objective.peerChats ?? 0) + 1;
    return withProgress(objective, peerChats * 45, `Kept it peer-to-peer with ${event.otherName}.`, {
      peerChats,
    });
  }
  if (event.type === 'zone_arrival' && ['Networking-Lounge', 'Poster-Walk', 'Coffee-Bar', 'Main-Stage'].includes(event.zoneId)) {
    return withProgress(objective, 25, `Moved to ${event.zoneName ?? event.zoneId} instead of a sales desk.`);
  }
  return objective;
}

function updateCollectStickers(objective, event) {
  if (event.type !== 'booth_visit') return objective;
  const { visitedBooths, boothLabel } = boothVisit(objective, event);
  return withProgress(objective, visitedBooths.length * 50, `Picked up swag at ${boothLabel}.`, {
    visitedBooths,
  });
}

function updateAskKeynoteQuestion(objective, event) {
  if (event.type === 'zone_arrival' && event.zoneId === 'Main-Stage') {
    return withProgress(objective, 50, 'Took a seat for the keynote.', { stageVisited: true });
  }
  if (event.type === 'message' && objective.stageVisited && isQuestion(event.text)) {
    return complete(
      {
        ...objective,
        questionsAsked: (objective.questionsAsked ?? 0) + 1,
      },
      'Asked a keynote-style question.',
    );
  }
  return objective;
}

function updateCompareTwoBooths(objective, event) {
  if (event.type !== 'booth_visit') return objective;
  const { visitedBooths, boothLabel } = boothVisit(objective, event);
  return withProgress(objective, visitedBooths.length * 50, `Added ${boothLabel} to the comparison.`, {
    visitedBooths,
  });
}

const UPDATERS = {
  find_vendor: updateFindVendor,
  recruit_maintainer: updateRecruitMaintainer,
  avoid_salespeople: updateAvoidSalespeople,
  collect_stickers: updateCollectStickers,
  ask_keynote_question: updateAskKeynoteQuestion,
  compare_two_booths: updateCompareTwoBooths,
};

export function createInitialObjectives(agents = []) {
  return Object.fromEntries(
    agents.map((agent, index) => {
      const fallbackId = Object.keys(MINI_OBJECTIVES)[index % Object.keys(MINI_OBJECTIVES).length];
      return [agent.id, createObjectiveState(OBJECTIVE_ASSIGNMENTS[agent.id] ?? fallbackId)];
    }),
  );
}

export function updateObjectiveProgress(objectives, agentId, event) {
  const objective = objectives?.[agentId];
  if (!objective || objective.completed) return objectives;
  const updater = UPDATERS[objective.id];
  if (!updater) return objectives;
  const nextObjective = updater(objective, event);
  if (nextObjective === objective) return objectives;
  return {
    ...objectives,
    [agentId]: nextObjective,
  };
}

export function describeObjectiveForPrompt(objective) {
  if (!objective) return '';
  const status = objective.completed ? 'complete' : `${objective.progress}% complete`;
  const evidence = objective.evidence?.length ? ` Recent signals: ${objective.evidence.join(' ')}` : '';
  return `${objective.title}: ${objective.prompt} Current status: ${status}.${evidence}`;
}
