export const RIVER = { minX: -24, maxX: 50, halfWidth: 4, fordX: 10, fordHalfWidth: 4.3 };
export const RIDGE = { x: -35, halfWidth: 10, minZ: -24, maxZ: 11, height: 3.6 };
export const PERIL_PICKUP = { x: 24, z: -35.7, heading: -Math.PI / 2, label: 'North shoulder' };
export const TRAIL_HALF_WIDTH = 3.7;

export const FORD_ROUTE = [
  { x: -19, z: 16 }, { x: -4, z: 6 }, { x: 10, z: -5 },
  { x: 10, z: -17 }, { x: 19, z: -27 }, { x: 24, z: -31 },
];
export const RIDGE_ROUTE = [
  { x: -28, z: 19 }, { x: -35, z: 10 }, { x: -35, z: -22 },
  { x: -22, z: -27 }, { x: 18, z: -27 }, { x: 24, z: -31 },
];

export function riverCenter(x) {
  return -10 + 1.2 * Math.sin((x - RIVER.fordX) * 0.14);
}

function onRidge(x, z) {
  return Math.abs(x - RIDGE.x) < RIDGE.halfWidth && z > RIDGE.minZ && z < RIDGE.maxZ;
}

export function terrainHeight(x, z) {
  if (!onRidge(x, z)) return 0;
  const taperX = Math.cos((x - RIDGE.x) / RIDGE.halfWidth * Math.PI / 2);
  const taperZ = Math.sin((z - RIDGE.minZ) / (RIDGE.maxZ - RIDGE.minZ) * Math.PI);
  return RIDGE.height * (taperX * taperZ) ** 2;
}

export function terrainGrade(x, z, heading) {
  const dx = Math.sin(heading);
  const dz = Math.cos(heading);
  return (terrainHeight(x + dx, z + dz) - terrainHeight(x - dx, z - dz)) / 2;
}

const trails = [FORD_ROUTE, RIDGE_ROUTE].flatMap(points => points.slice(1).map((end, index) => {
  const start = points[index];
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  return { x: start.x, z: start.z, dx, dz, lengthSq: dx * dx + dz * dz };
}));

export function perilSurface(x, z) {
  if (x >= RIVER.minX && x <= RIVER.maxX && Math.abs(z - riverCenter(x)) <= RIVER.halfWidth) {
    return Math.abs(x - RIVER.fordX) <= RIVER.fordHalfWidth ? 'ford' : 'river';
  }
  if (onRidge(x, z)) return 'ridge';
  if (z < -34 || z > 23 || x < -40 || x > 28) return 'dry';
  for (const trail of trails) {
    const px = x - trail.x;
    const pz = z - trail.z;
    const t = Math.max(0, Math.min(1, (px * trail.dx + pz * trail.dz) / trail.lengthSq));
    if ((px - t * trail.dx) ** 2 + (pz - t * trail.dz) ** 2 <= TRAIL_HALF_WIDTH ** 2) return 'trail';
  }
  return 'dry';
}
