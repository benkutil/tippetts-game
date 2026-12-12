import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../src/game/session.js';

const driveAndStop = (controls, ticks, throttle = 1) => {
  controls.step(ticks, { throttle });
  return controls.step(60, { brake: true }).campaign;
};

test('switching from a loaded Peril call and trying a different rig preserves the rescue and save', () => {
  const writes = [];
  const { state, controls } = createSession({
    paused: true, loadPreview: () => 'peril', saveProfile: data => writes.push(data), savePreview: value => writes.push(value),
  });
  controls.acceptMission();
  const pickup = state.campaign.mission.target;
  state.x = pickup.x + 4.15 * Math.sin(pickup.heading);
  state.z = pickup.z + 4.15 * Math.cos(pickup.heading);
  state.heading = pickup.heading;
  controls.step();
  assert.ok(controls.interact());
  const before = controls.step(40, { throttle: 1 });
  assert.equal(before.campaign.mission.phase, 'towing');
  controls.setMode('practice', 'tow');
  assert.equal(state.campaign.peril, null);
  assert.equal(controls.setPreview('off'), false);
  assert.equal(controls.acceptMission(), false);
  assert.equal(driveAndStop(controls, 147).interaction, 'unload');
  assert.ok(controls.interact());
  assert.equal(state.campaign.mission.complete, true);
  assert.equal(controls.interact(), false);
  controls.setMode('free');
  assert.ok(controls.setFreeTruck('recovery-wrecker'));
  assert.ok(controls.setFreeLoad('compact-hatchback'));
  assert.equal(controls.equipTruck('yard-wrecker'), false);
  controls.reset();
  assert.equal(state.campaign.mission.phase, 'solo');
  assert.equal(state.campaign.garageAvailable, false);
  controls.setMode('missions');
  assert.deepEqual(controls.inspect(), before);
  assert.deepEqual(writes, []);
});

test('practice requires a stop, supports retries, and does not allow a hook from the start', () => {
  const { controls } = createSession({ paused: true });
  controls.setMode('practice');
  const moving = controls.step(119, { throttle: 1 });
  assert.ok(moving.campaign.mission.distance < 1.5);
  assert.equal(moving.campaign.mission.complete, false);
  assert.equal(controls.step(60, { brake: true }).campaign.mission.complete, false);
  controls.reset();
  assert.equal(driveAndStop(controls, 104).mission.complete, true);
  controls.setMode('practice', 'hook');
  assert.equal(controls.interact(), false);
  assert.equal(driveAndStop(controls, 67, -1).interaction, 'hook');
  assert.equal(controls.interact(), true);
  assert.equal(controls.inspect().campaign.mission.complete, true);
  controls.reset();
  assert.equal(controls.inspect().campaign.mission.complete, false);
  assert.equal(controls.interact(), false);
});

test('free play can release and recover an SUV outside the bay but cannot change loads in motion', () => {
  const { controls, state } = createSession({ paused: true });
  assert.equal(controls.setFreeTruck('self-loader'), false);
  controls.setMode('free');
  assert.ok(controls.setFreeLoad('utility-suv'));
  controls.step(180, { throttle: 1 });
  assert.equal(controls.setFreeLoad(null), false);
  assert.equal(controls.setFreeTruck('self-loader'), false);
  assert.equal(controls.interact(), false);
  driveAndStop(controls, 120);
  assert.equal(state.campaign.atBase, false);
  assert.ok(controls.interact());
  const parked = { ...state.campaign.mission.target };
  driveAndStop(controls, 50);
  assert.deepEqual(state.campaign.mission.target, parked);
  assert.equal(controls.interact(), false);
  driveAndStop(controls, 50, -1);
  assert.ok(controls.interact());
  assert.equal(state.campaign.mission.phase, 'towing');
  assert.equal(state.campaign.deliveries, 0);
  assert.equal(state.campaign.wallet, 0);
});
