import { DEPOT_BAY, SPAWN } from './map.js';

export const DRILLS = [
  { id: 'stop', title: 'Precision stop', guidance: 'Drive forward. Brake within 1.5 m of the bay center.' },
  { id: 'hook', title: 'Reverse hookup', guidance: 'Back up. Line up the lift with the hatchback, brake, then hook up.' },
  { id: 'tow', title: 'Loaded delivery', guidance: 'Pull forward until the whole car is in the striped bay. Stop, then unload.' },
];

export function practiceSetup(drill, hitchLength) {
  const phase = drill === 'stop' ? 'parking' : drill === 'hook' ? 'search' : 'towing';
  const target = phase === 'parking' ? null : { ...SPAWN, x: SPAWN.x - hitchLength - (phase === 'search' ? 5 : 0) };
  return { phase, target, dropoff: DEPOT_BAY };
}

export function updatePractice(job, state, stopped) {
  if (job.phase === 'search') return;
  const vehicle = job.phase === 'parking' ? state : job.target;
  job.distance = Math.hypot(vehicle.x - job.dropoff.x, vehicle.z - job.dropoff.z);
  if (job.phase === 'parking' && stopped && job.distance <= 1.5) job.complete = true;
}
