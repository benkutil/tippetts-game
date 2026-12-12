import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP } from '../src/game/drive.js';
import { isOnRoad, ROAD_WIDTH, routeLength, sampleRoute, SPAWN, WORLD } from '../src/game/map.js';
import { createSession } from '../src/game/session.js';

const driving = { throttle: 1, steer: 0, brake: false };

test('fixed ticks produce the same drive even when frames arrive at different rates', () => {
  const manual = createSession({ paused: true }).controls;
  const live = createSession();
  for (let i = 0; i < 30; i++) {
    live.update(STEP / 2, driving);
    live.update(1.5 * STEP, driving);
  }
  const expected = manual.step(60, driving);
  assert.deepEqual(live.controls.inspect(), { ...expected, paused: false });
  assert.ok(expected.x > SPAWN.x + 2);
  assert.ok(expected.speed > 5);
  assert.ok(expected.onRoad);
});

test('right and left steering displace the truck in the expected direction', () => {
  const { controls } = createSession({ paused: true });
  const right = controls.step(45, { throttle: 1, steer: 1 });
  assert.ok(right.z > SPAWN.z);
  controls.reset();
  const left = controls.step(45, { throttle: 1, steer: -1 });
  assert.ok(left.z < SPAWN.z);
});

test('braking stops the truck, and reverse moves it back from the stop', () => {
  const { controls } = createSession({ paused: true });
  controls.step(90, driving);
  const stopped = controls.step(60, { throttle: 1, brake: true });
  assert.equal(stopped.speed, 0);
  const reversed = controls.step(60, { throttle: -1 });
  assert.ok(reversed.speed < 0);
  assert.ok(reversed.x < stopped.x);
});

test('leaving the road limits speed and the world edge stops the truck', () => {
  const { controls } = createSession({ paused: true });
  const offRoad = controls.step(500, driving);
  assert.equal(offRoad.onRoad, false);
  assert.ok(offRoad.speed > 0 && offRoad.speed <= 8);
  const edge = controls.step(500, driving);
  assert.equal(edge.x, WORLD.x);
  assert.equal(edge.speed, 0);
});

test('road sampling wraps and preserves the road edge on straights and bends', () => {
  assert.deepEqual(sampleRoute(routeLength), sampleRoute(0));
  assert.deepEqual(sampleRoute(-10), sampleRoute(routeLength - 10));
  for (const distance of [12, routeLength - 40]) {
    const inside = sampleRoute(distance, ROAD_WIDTH / 2 - 0.1);
    const outside = sampleRoute(distance, ROAD_WIDTH / 2 + 0.1);
    assert.ok(isOnRoad(inside.x, inside.z));
    assert.ok(!isOnRoad(outside.x, outside.z));
  }
});

test('automation can pause without drifting, single-step, then reset in the selected view', () => {
  const session = createSession();
  const { controls } = session;
  assert.throws(() => controls.step(), /Pause before stepping/);
  controls.setCamera('cab');
  controls.pause();
  const moved = controls.step(30, driving);
  session.update(1, driving);
  assert.deepEqual(controls.inspect(), moved);
  moved.x = 100;
  assert.notEqual(controls.inspect().x, moved.x);
  assert.throws(() => controls.step(601), RangeError);
  assert.throws(() => controls.step(1, { throttle: NaN }), TypeError);
  controls.reset();
  const { campaign, ...reset } = controls.inspect();
  assert.deepEqual(reset, { ...SPAWN, speed: 0, steering: 0, onRoad: true, tick: 0, paused: true, camera: 'cab' });
  assert.equal(campaign.mission.phase, 'offered');
  assert.equal(campaign.garageAvailable, true);
  controls.resume();
  session.update(STEP, driving);
  assert.equal(controls.inspect().tick, 1);
});
