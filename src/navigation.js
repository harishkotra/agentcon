import { BOOTHS, LOUNGE, STAGE_SEATS } from './store.js';

export const FLOOR_LIMITS = {
  minX: -12.5,
  maxX: 12.5,
  minZ: -10.8,
  maxZ: 12.2,
};

export function distance2d(first, second) {
  const dx = first.x - second.x;
  const dz = first.z - second.z;
  return Math.sqrt(dx * dx + dz * dz);
}

const LOUNGE_TABLES = [
  { id: 'lounge-table-west', x: LOUNGE.position.x - 1.15, z: LOUNGE.position.z - 0.2 },
  { id: 'lounge-table-east', x: LOUNGE.position.x + 1.15, z: LOUNGE.position.z + 0.55 },
  { id: 'lounge-table-north', x: LOUNGE.position.x + 0.1, z: LOUNGE.position.z + 1.55 },
];

function chairRing(table) {
  return [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((angle, index) => ({
    id: `${table.id}-chair-${index + 1}`,
    kind: 'lounge-chair',
    type: 'circle',
    center: {
      x: table.x + Math.cos(angle) * 1.0,
      z: table.z + Math.sin(angle) * 1.0,
    },
    radius: 0.28,
  }));
}

export const STATIC_OBSTACLES = [
  ...BOOTHS.map((booth) => ({
    id: `${booth.id}-structure`,
    kind: 'booth',
    type: 'rect',
    center: { x: booth.position.x, z: booth.position.z },
    half: { x: booth.size.x / 2, z: booth.size.z / 2 },
  })),
  {
    id: 'main-stage-platform',
    kind: 'stage',
    type: 'rect',
    center: { x: 0, z: -8.8 },
    half: { x: 4.3, z: 1.25 },
  },
  ...STAGE_SEATS.map((seat) => ({
    id: seat.id,
    kind: 'stage-seat',
    type: 'rect',
    center: { x: seat.x, z: seat.z },
    half: { x: 0.26, z: 0.24 },
  })),
  ...LOUNGE_TABLES.map((table) => ({
    id: table.id,
    kind: 'lounge-table',
    type: 'circle',
    center: { x: table.x, z: table.z },
    radius: 0.68,
  })),
  ...LOUNGE_TABLES.flatMap(chairRing),
  {
    id: 'coffee-bar-counter',
    kind: 'counter',
    type: 'rect',
    center: { x: 6.8, z: 6.2 },
    half: { x: 1.15, z: 0.36 },
  },
  {
    id: 'poster-walk-boards',
    kind: 'poster-wall',
    type: 'rect',
    center: { x: -6.8, z: 6.2 },
    half: { x: 1.45, z: 0.18 },
  },
  {
    id: 'selfie-wall-panel',
    kind: 'selfie-wall',
    type: 'rect',
    center: { x: 8.9, z: 8.6 },
    half: { x: 0.16, z: 1.72 },
  },
  {
    id: 'selfie-wall-ring-light',
    kind: 'selfie-prop',
    type: 'circle',
    center: { x: 8.38, z: 7.3 },
    radius: 0.36,
  },
  {
    id: 'entry-desk-left',
    kind: 'entry-desk',
    type: 'rect',
    center: { x: -1.2, z: 10.6 },
    half: { x: 0.7, z: 0.24 },
  },
  {
    id: 'entry-desk-right',
    kind: 'entry-desk',
    type: 'rect',
    center: { x: 1.2, z: 10.6 },
    half: { x: 0.7, z: 0.24 },
  },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function clampToFloor(position, radius = 0) {
  return {
    x: clamp(Number(position.x) || 0, FLOOR_LIMITS.minX + radius, FLOOR_LIMITS.maxX - radius),
    y: Number(position.y) || 0,
    z: clamp(Number(position.z) || 0, FLOOR_LIMITS.minZ + radius, FLOOR_LIMITS.maxZ - radius),
  };
}

function rectContains(obstacle, position, radius) {
  return (
    Math.abs(position.x - obstacle.center.x) <= obstacle.half.x + radius &&
    Math.abs(position.z - obstacle.center.z) <= obstacle.half.z + radius
  );
}

function circleContains(obstacle, position, radius) {
  const dx = position.x - obstacle.center.x;
  const dz = position.z - obstacle.center.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  return distance <= obstacle.radius + radius;
}

export function isPointBlocked(position, options = {}) {
  const radius = options.radius ?? 0.3;
  const allowObstacleIds = new Set(options.allowObstacleIds ?? []);
  const ignoreObstacleKinds = new Set(options.ignoreObstacleKinds ?? []);
  const point = clampToFloor(position, radius);

  return STATIC_OBSTACLES.some((obstacle) => {
    if (allowObstacleIds.has(obstacle.id) || ignoreObstacleKinds.has(obstacle.kind)) return false;
    if (obstacle.type === 'rect') return rectContains(obstacle, point, radius);
    if (obstacle.type === 'circle') return circleContains(obstacle, point, radius);
    return false;
  });
}

export function moveWithCollision(current, desired, options = {}) {
  const normalizedOptions = typeof options === 'number' ? { radius: options } : options;
  const radius = normalizedOptions.radius ?? 0.3;
  const currentPoint = clampToFloor(current, radius);
  const desiredPoint = clampToFloor(desired, radius);

  if (!isPointBlocked(desiredPoint, normalizedOptions)) {
    return desiredPoint;
  }

  const xOnly = { x: desiredPoint.x, y: desiredPoint.y, z: currentPoint.z };
  if (!isPointBlocked(xOnly, normalizedOptions)) return xOnly;

  const zOnly = { x: currentPoint.x, y: desiredPoint.y, z: desiredPoint.z };
  if (!isPointBlocked(zOnly, normalizedOptions)) return zOnly;

  return currentPoint;
}
