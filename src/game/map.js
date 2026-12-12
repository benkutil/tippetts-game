import { PERIL_PICKUP } from './peril-map.js';

const radius = 17;
const x = 41;
const z = 15;
const arcSegments = 12;

export const ROAD_WIDTH = 9;
export const WORLD = { x: 112, z: 85 };
export const SERVICE_PAD = { minX: -42, maxX: 4, minZ: 12, maxZ: 29 };
export const SPAWN = { x: -25, z: 20, heading: Math.PI / 2 };
export const DEPOT_BAY = { x: -13, z: 20, halfX: 5, halfZ: 3.2 };
export const PICKUPS = {
  'east-shoulder': { x: 19, z: 35.7, heading: Math.PI / 2, label: 'East shoulder' },
  'north-shoulder': PERIL_PICKUP,
};
export const DROPOFFS = { 'depot-bay': DEPOT_BAY };

// A loop of straightaways joined by four quarter turns. +z is down on the map.
export const route = [];
for (const [cx, cz, start] of [[x, z, 0], [x, -z, 1], [-x, -z, 2], [-x, z, 3]]) {
  for (let i = 0; i <= arcSegments; i++) {
    const angle = (start + i / arcSegments) * Math.PI / 2;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    route.push({ x: cx + radius * nx, z: cz + radius * nz, nx, nz });
  }
}
export const corners = route.filter((_, i) => i % (arcSegments + 1) === 0);

const segments = route.map((a, i) => {
  const b = route[(i + 1) % route.length];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  return { a, dx, dz, length, tx: dx / length, tz: dz / length };
});
export const routeLength = segments.reduce((sum, segment) => sum + segment.length, 0);

// Sample by distance along the loop, with positive offset toward the outside.
export function sampleRoute(distance, offset = 0) {
  let remaining = ((distance % routeLength) + routeLength) % routeLength;
  for (const [i, { a, dx, dz, length, tx, tz }] of segments.entries()) {
    if (remaining < length || i === segments.length - 1) {
      const t = remaining / length;
      return { x: a.x + dx * t - tz * offset, z: a.z + dz * t + tx * offset, heading: Math.atan2(tx, tz) };
    }
    remaining -= length;
  }
}

export function isOnRoad(x, z, margin = 0) {
  const width = ROAD_WIDTH / 2 + margin;
  for (const { a, tx, tz, length } of segments) {
    const px = x - a.x;
    const pz = z - a.z;
    const t = Math.max(0, Math.min(length, px * tx + pz * tz));
    if ((px - t * tx) ** 2 + (pz - t * tz) ** 2 <= width ** 2) return true;
  }
  return false;
}

export function isPaved(x, z) {
  return (x >= SERVICE_PAD.minX && x <= SERVICE_PAD.maxX && z >= SERVICE_PAD.minZ && z <= SERVICE_PAD.maxZ) ||
    isOnRoad(x, z);
}
