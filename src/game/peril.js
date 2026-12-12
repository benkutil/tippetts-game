import { perilSurface, terrainGrade } from './peril-map.js';

const FORD_SAFE_SPEED = 3.3;
const DESCENT_SAFE_SPEED = 4.3;
const watery = surface => surface === 'ford' || surface === 'river';

export function startPeril() {
  return { surface: 'dry', condition: 100, fuel: 0, warning: '', receipt: null };
}

export function createTerrainDriving() {
  const terrain = { grip: 1, poweredGrip: 1, limit: 0, driftX: 0, slope: 0 };
  return state => {
    const surface = perilSurface(state.x, state.z);
    if (surface === 'dry' || (surface === 'trail' && state.onRoad)) return undefined;
    const water = watery(surface);
    const ridge = surface === 'ridge';
    terrain.grip = water ? 0.62 : ridge ? 0.74 : 0.92;
    terrain.poweredGrip = surface === 'river' ? 0.62 : water ? 0.84 : 1;
    terrain.limit = surface === 'river' ? 6.5 : water ? 9 : ridge ? 11 : 17;
    terrain.driftX = surface === 'river' ? 2.1 : water ? (Math.abs(state.speed) < 1.4 ? 0.7 : 0.32) : 0;
    terrain.slope = ridge ? terrainGrade(state.x, state.z, state.heading) : 0;
    return terrain;
  };
}

export function updatePeril(peril, state, job, seconds, startX, startZ) {
  const surface = perilSurface(state.x, state.z);
  peril.surface = surface === 'trail' && state.onRoad ? 'dry' : surface;
  if (job.phase === 'offered') {
    peril.warning = '';
    return;
  }
  const speed = Math.abs(state.speed);
  const cargo = job.phase === 'towing' ? job.target : null;
  const cargoSurface = cargo ? perilSurface(cargo.x, cargo.z) : 'dry';
  const descent = cargoSurface === 'ridge'
    ? -terrainGrade(cargo.x, cargo.z, state.heading) * Math.sign(state.speed) : 0;
  peril.fuel += Math.hypot(state.x - startX, state.z - startZ) * 0.035 * (watery(surface) ? 1.4 : surface === 'ridge' ? 1.22 : 1);

  let damage = 0;
  if (cargoSurface === 'river') {
    damage = 18 + 2 * speed;
  } else if (cargoSurface === 'ford') {
    damage = Math.max(0, speed - FORD_SAFE_SPEED) * 5.2;
  } else if (descent > 0.1) {
    damage = (descent - 0.1) * Math.max(0, speed - DESCENT_SAFE_SPEED) * 25;
  }
  peril.condition = Math.max(0, peril.condition - damage * seconds);

  if (surface === 'river' || cargoSurface === 'river') {
    peril.warning = 'Deep current. Steer toward the blue ford posts or the nearest bank.';
  } else if (surface === 'ford' || cargoSurface === 'ford') {
    peril.warning = speed > FORD_SAFE_SPEED && cargo
      ? 'Too fast in the ford. Ease off to protect the SUV.' : 'Shallow ford. Keep moving and steer against the current.';
  } else if (surface === 'ridge' || cargoSurface === 'ridge') {
    peril.warning = 'Steep gravel. Brake early and crawl downhill with the SUV.';
  } else {
    peril.warning = '';
  }
}

export function settlePeril(gross, { condition, fuel }) {
  const damage = Math.round(gross * 0.45 * (100 - condition) / 100);
  const fuelCost = Math.min(gross - damage, Math.ceil(fuel * 2));
  return { gross, damage, fuelCost, net: gross - damage - fuelCost };
}
