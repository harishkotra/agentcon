export const DIRECTOR_EVENTS = [
  {
    id: 'keynote_starting',
    type: 'scheduled',
    title: 'Keynote Starting',
    announcement: 'The main-stage keynote is starting. Attendees are taking seats for the opening session.',
    target: 'Main-Stage',
    action: 'GO_TO_STAGE',
    priority: 1,
    durationMs: 22000,
    topics: ['keynote', 'product', 'strategy'],
  },
  {
    id: 'ai_infra_demo_launch',
    type: 'booth_demo',
    title: 'AI Infrastructure Demo Launch',
    announcement: 'The AI Infrastructure booth is running a live inference-routing demo.',
    target: 'AI-Infrastructure-Booth',
    action: 'GO_TO_BOOTH',
    priority: 0.85,
    durationMs: 20000,
    topics: ['infrastructure', 'gpu', 'latency', 'cost'],
  },
  {
    id: 'coffee_shortage',
    type: 'random',
    title: 'Coffee Shortage',
    announcement: 'The coffee bar is almost out. People are rushing over before the next refill.',
    target: 'Coffee-Bar',
    action: 'GO_TO_ZONE',
    priority: 0.55,
    durationMs: 18000,
    topics: ['coffee', 'break', 'networking'],
  },
  {
    id: 'wifi_outage',
    type: 'random',
    title: 'Wi-Fi Outage',
    announcement: 'The venue Wi-Fi is unstable. Attendees are clustering in the lounge to compare offline notes.',
    target: 'Networking-Lounge',
    action: 'GO_TO_LOUNGE',
    priority: 0.75,
    durationMs: 20000,
    topics: ['wifi', 'reliability', 'operations'],
  },
  {
    id: 'surprise_product_announcement',
    type: 'scheduled',
    title: 'Surprise Product Announcement',
    announcement: 'A surprise product announcement is happening on the main stage.',
    target: 'Main-Stage',
    action: 'GO_TO_STAGE',
    priority: 0.95,
    durationMs: 22000,
    topics: ['product', 'launch', 'strategy'],
  },
  {
    id: 'controversial_audience_question',
    type: 'random',
    title: 'Controversial Audience Question',
    announcement: 'A pointed audience question about benchmarks and licensing has pulled attention back to the stage.',
    target: 'Main-Stage',
    action: 'GO_TO_STAGE',
    priority: 0.9,
    durationMs: 20000,
    topics: ['benchmarks', 'licensing', 'debate'],
  },
  {
    id: 'hackathon_challenge',
    type: 'scheduled',
    title: 'Hackathon Challenge',
    announcement: 'The DevTools booth announced a 20-minute agent workflow hackathon.',
    target: 'DevTools-Booth',
    action: 'GO_TO_BOOTH',
    priority: 0.8,
    durationMs: 22000,
    topics: ['hackathon', 'developer tools', 'evals'],
  },
  {
    id: 'investor_walkthrough',
    type: 'random',
    title: 'Investor Walkthrough',
    announcement: 'An investor walkthrough is moving through the expo floor. Founders and booth reps are sharpening their pitches.',
    target: 'Networking-Lounge',
    action: 'GO_TO_LOUNGE',
    priority: 0.7,
    durationMs: 20000,
    topics: ['investor', 'pricing', 'traction'],
  },
  {
    id: 'oss_models_demo_launch',
    type: 'booth_demo',
    title: 'Open Source Models Demo Launch',
    announcement: 'The Open Source Models booth is showing quantized local model benchmarks.',
    target: 'Open-Source-Models-Booth',
    action: 'GO_TO_BOOTH',
    priority: 0.82,
    durationMs: 20000,
    topics: ['open-source', 'benchmarks', 'quantization', 'licensing'],
  },
];

export const CHAOS_PRESETS = [
  {
    id: 'chaos_security_breach',
    type: 'chaos',
    title: 'Security Breach Rumor',
    announcement: 'A rumor about a leaked API key just hit the floor. Everyone is suddenly an incident commander.',
    target: 'AI-Infrastructure-Booth',
    action: 'GO_TO_BOOTH',
    priority: 1,
    durationMs: 24000,
    topics: ['security', 'infrastructure', 'reliability'],
  },
  {
    id: 'chaos_start_keynote',
    type: 'chaos',
    title: 'Emergency Keynote',
    announcement: 'The human operator forced an unscheduled keynote. Agents are heading to the stage for the chaos briefing.',
    target: 'Main-Stage',
    action: 'GO_TO_STAGE',
    priority: 1,
    durationMs: 22000,
    topics: ['keynote', 'chaos', 'product'],
  },
  {
    id: 'chaos_free_credits',
    type: 'chaos_offer',
    title: 'Free Credits Drop',
    announcement: 'A booth rep just offered free credits. The expo floor has become a conversion funnel with shoes.',
    target: 'AI-Infrastructure-Booth',
    action: 'GO_TO_BOOTH',
    priority: 0.95,
    durationMs: 22000,
    topics: ['pricing', 'credits', 'infrastructure'],
    repDirective: 'Free credits are live. I can offer a trial if you ask one serious production question.',
  },
  {
    id: 'chaos_licensing_question',
    type: 'chaos',
    title: 'Licensing Hot Seat',
    announcement: 'The human operator asked everyone about model licensing. The open-source people are suddenly very awake.',
    target: 'Open-Source-Models-Booth',
    action: 'GO_TO_BOOTH',
    priority: 0.95,
    durationMs: 22000,
    topics: ['licensing', 'open-source', 'debate'],
  },
];

export const SCHEDULED_DIRECTOR_EVENT_IDS = [
  'keynote_starting',
  'ai_infra_demo_launch',
  'wifi_outage',
  'hackathon_challenge',
  'controversial_audience_question',
  'oss_models_demo_launch',
  'investor_walkthrough',
  'surprise_product_announcement',
];

export function getDirectorEvent(id) {
  return [...DIRECTOR_EVENTS, ...CHAOS_PRESETS].find((event) => event.id === id) ?? null;
}

export function getScheduledDirectorEvent(index) {
  return getDirectorEvent(SCHEDULED_DIRECTOR_EVENT_IDS[index % SCHEDULED_DIRECTOR_EVENT_IDS.length]);
}

export function pickRandomDirectorEvent(history = []) {
  const recentIds = new Set(history.slice(-3).map((event) => event.eventId));
  const candidates = DIRECTOR_EVENTS.filter((event) => !recentIds.has(event.id));
  return candidates[Math.floor(Math.random() * candidates.length)] ?? DIRECTOR_EVENTS[0];
}

export function isDirectorSequenceComplete(index) {
  return index >= SCHEDULED_DIRECTOR_EVENT_IDS.length;
}

export function createChaosEventFromText(text) {
  const value = String(text ?? '').trim();
  if (!value) return null;
  const lower = value.toLowerCase();
  if (/security|breach|leak|api key/.test(lower)) return { ...getDirectorEvent('chaos_security_breach') };
  if (/keynote|stage|announce/.test(lower)) return { ...getDirectorEvent('chaos_start_keynote') };
  if (/free|credit|coupon|discount/.test(lower)) return { ...getDirectorEvent('chaos_free_credits') };
  if (/licens|open.?source|oss/.test(lower)) return { ...getDirectorEvent('chaos_licensing_question') };

  return {
    id: `chaos_custom_${Date.now()}`,
    type: 'chaos',
    title: 'Human Chaos Injection',
    announcement: value,
    target: 'Networking-Lounge',
    action: 'GO_TO_LOUNGE',
    priority: 0.8,
    durationMs: 20000,
    topics: ['chaos', 'networking'],
  };
}
