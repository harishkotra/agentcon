import { scoreMessage } from './socialGraph.js';

function createBoothMetric(booth) {
  return {
    id: booth.id,
    visits: 0,
    dwellMs: 0,
    questions: 0,
    leads: 0,
    conversions: 0,
    sentiment: 0,
    visitorIds: [],
    leadIds: [],
    conversionIds: [],
  };
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function scoreBooth(metric) {
  return Math.max(0,
    metric.visits * 5 +
    Math.floor(metric.dwellMs / 5000) +
    metric.questions * 3 +
    metric.leads * 8 +
    metric.conversions * 12 +
    metric.sentiment * 2,
  );
}

export function createInitialBoothMetrics(booths = []) {
  return Object.fromEntries(booths.map((booth) => [booth.id, createBoothMetric(booth)]));
}

export function recordMetricVisit(metrics, boothId, visitorId, reason = 'visit') {
  const metric = metrics[boothId];
  if (!metric) return metrics;
  const isLead = reason === 'rep_pitch' || reason === 'chaos_offer';
  const isConversion = reason === 'rep_pitch' || reason === 'conversion' || reason === 'chaos_offer';

  return {
    ...metrics,
    [boothId]: {
      ...metric,
      visits: reason === 'visit' ? metric.visits + 1 : metric.visits,
      leads: isLead && !metric.leadIds.includes(visitorId) ? metric.leads + 1 : metric.leads,
      conversions:
        isConversion && !metric.conversionIds.includes(visitorId)
          ? metric.conversions + 1
          : metric.conversions,
      visitorIds: unique([...metric.visitorIds, visitorId]),
      leadIds: isLead ? unique([...metric.leadIds, visitorId]) : metric.leadIds,
      conversionIds: isConversion ? unique([...metric.conversionIds, visitorId]) : metric.conversionIds,
    },
  };
}

export function recordMetricDwell(metrics, boothId, dwellMs) {
  const metric = metrics[boothId];
  if (!metric || dwellMs <= 0) return metrics;
  return {
    ...metrics,
    [boothId]: {
      ...metric,
      dwellMs: metric.dwellMs + dwellMs,
    },
  };
}

export function recordMetricMessage(metrics, boothId, message) {
  const metric = metrics[boothId];
  if (!metric || !message?.text) return metrics;
  const text = String(message.text);
  const score = scoreMessage(text);
  const isQuestion = text.includes('?');
  const isConversion = /sold|convinced|sign me up|ship it|we should use|i want this|free credits/i.test(text);

  return {
    ...metrics,
    [boothId]: {
      ...metric,
      questions: metric.questions + (isQuestion ? 1 : 0),
      sentiment: metric.sentiment + score.affinity,
      conversions:
        isConversion && !metric.conversionIds.includes(message.speakerId)
          ? metric.conversions + 1
          : metric.conversions,
      conversionIds: isConversion ? unique([...metric.conversionIds, message.speakerId]) : metric.conversionIds,
    },
  };
}

export function rankBoothMetrics(booths = [], metrics = {}) {
  return booths
    .map((booth) => {
      const metric = metrics[booth.id] ?? createBoothMetric(booth);
      return {
        ...metric,
        name: booth.name,
        color: booth.color,
        score: scoreBooth(metric),
      };
    })
    .sort((first, second) => second.score - first.score);
}
