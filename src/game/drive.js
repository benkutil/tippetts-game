import { isPaved, SPAWN, WORLD } from './map.js';

export const STEP = 1 / 60;
const WHEELBASE = 3.1;
const MAX_STEER = 0.51;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const approach = (value, target, rate) => value + clamp(target - value, -rate * STEP, rate * STEP);

export function resetDrive(state) {
  Object.assign(state, SPAWN, { tick: 0, speed: 0, steering: 0, onRoad: true });
}

// Meters, seconds, radians. Positive speed is forward; positive steer is right.
export function drive(state, throttle, steer, brake, handling, terrain) {
  const onRoad = state.onRoad;
  const grip = terrain?.grip ?? 1;
  state.steering = approach(state.steering, steer * MAX_STEER, 2.6);
  if (brake || !throttle) {
    state.speed = approach(state.speed, 0, (brake ? handling?.braking ?? 18 : onRoad ? 1.6 : 5) * grip);
  } else if (state.speed * throttle < 0) {
    state.speed = approach(state.speed, 0, 11 * Math.abs(throttle) * grip);
  } else {
    const forwardLimit = terrain?.limit ?? (onRoad ? 24 : 8);
    const reverseLimit = onRoad ? 8 : 5;
    const limit = throttle > 0 ? forwardLimit : Math.min(reverseLimit, forwardLimit);
    const max = limit * (handling?.speedScale ?? 1);
    const acceleration = (handling?.acceleration ?? 6) * (terrain?.poweredGrip ?? 1);
    state.speed = approach(state.speed, throttle * max, Math.abs(state.speed) > max ? 9 : acceleration);
  }
  if (terrain?.slope && (!brake || state.speed !== 0)) state.speed -= 9.8 * terrain.slope * STEP;

  // Narrow the steering angle at speed so a keyboard tap doesn't spin the truck.
  const angle = state.steering * grip / (1 + 0.055 * Math.abs(state.speed));
  const turn = -state.speed * Math.tan(angle) / WHEELBASE * STEP;
  const midHeading = state.heading + turn / 2;
  state.heading = (state.heading + turn) % (2 * Math.PI);
  const x = state.x + (Math.sin(midHeading) * state.speed + (terrain?.driftX ?? 0)) * STEP;
  const z = state.z + Math.cos(midHeading) * state.speed * STEP;
  state.x = clamp(x, -WORLD.x, WORLD.x);
  state.z = clamp(z, -WORLD.z, WORLD.z);
  if (state.x !== x || state.z !== z) state.speed = 0;
  state.onRoad = isPaved(state.x, state.z);
  state.tick++;
}
