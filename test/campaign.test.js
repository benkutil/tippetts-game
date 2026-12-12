import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../src/game/session.js';
import { DEPOT_BAY, PICKUPS, SPAWN } from '../src/game/map.js';

const east = Math.PI / 2;
const pickup = PICKUPS['east-shoulder'];
const brake = { brake: true };
const pose = (session, x, z, heading = east, speed = 0) => {
  const { state, controls } = session;
  Object.assign(state, { x, z, heading, speed });
  const job = state.campaign.mission;
  // Arrange the already-attached rig as a unit, without relying on a long route in unit tests.
  if (job.phase === 'towing') {
    Object.assign(job.target, { x: x - 3.9 * Math.sin(heading), z: z - 3.9 * Math.cos(heading), heading });
  }
  controls.step(1, brake);
};
const hook = session => {
  pose(session, pickup.x + 3.9, pickup.z);
  assert.equal(session.controls.inspect().campaign.interaction, 'hook');
  assert.equal(session.controls.interact(), true);
};
const atDropoff = session => pose(session, DEPOT_BAY.x + 3.9, DEPOT_BAY.z);

test('a call requires a stopped and aligned hookup, then unloading the actual car in the bay', () => {
  const session = createSession({ paused: true });
  const { controls } = session;
  assert.ok(controls.acceptMission());
  assert.equal(controls.acceptMission(), false);
  assert.equal(controls.interact(), false, 'base is not a recovery');
  pose(session, pickup.x + 3.9, pickup.z, east, 4);
  assert.equal(controls.interact(), false, 'no hookup while moving');
  pose(session, pickup.x + 3.9, pickup.z, -east);
  assert.equal(controls.interact(), false, 'cannot hook from the wrong heading');
  hook(session);
  const { x: before } = controls.inspect().campaign.mission.target;
  const moving = controls.step(45, { throttle: 1 });
  assert.ok(moving.campaign.mission.target.x > before + 0.5);
  assert.ok(moving.speed < 4.5, 'loaded acceleration is slower');
  pose(session, DEPOT_BAY.x - 3.5, DEPOT_BAY.z);
  assert.equal(controls.interact(), false, 'truck inside the bay is not enough');
  atDropoff(session);
  assert.equal(controls.inspect().campaign.interaction, 'unload');
  assert.ok(controls.interact());
  assert.equal(controls.interact(), false, 'unload cannot pay twice');
  assert.equal(controls.inspect().campaign.wallet, 160);
  assert.equal(controls.inspect().campaign.garageAvailable, true);
  assert.equal(controls.inspect().campaign.mission.id, 'dead-hatchback-2');
});

test('the garage requires a parked truck, preserves upgrades, and can buy and swap real rigs', () => {
  let profile;
  const options = { paused: true, loadProfile: () => profile, saveProfile: next => { profile = structuredClone(next); } };
  const session = createSession(options);
  const { controls } = session;
  assert.equal(controls.inspect().campaign.truckId, 'yard-wrecker');
  assert.equal(controls.purchase('centering-crossbar'), false, 'no starting cash');
  for (let i = 0; i < 4; i++) {
    assert.ok(controls.acceptMission());
    hook(session);
    atDropoff(session);
    assert.ok(controls.interact());
  }
  pose(session, pickup.x, pickup.z);
  assert.equal(controls.purchase('centering-crossbar'), false, 'away from the garage');
  pose(session, SPAWN.x, SPAWN.z, east, 4);
  assert.equal(controls.purchase('centering-crossbar'), false, 'must be stopped');
  controls.reset();
  assert.ok(controls.purchase('centering-crossbar'));
  assert.equal(controls.purchase('centering-crossbar'), false, 'can only install once');
  assert.ok(controls.acceptMission());
  assert.equal(controls.purchase('self-loader'), false, 'active call locks the shop');
  controls.reset();
  assert.ok(controls.purchase('self-loader'));
  assert.equal(controls.inspect().campaign.truckId, 'self-loader');
  assert.ok(controls.equipTruck('yard-wrecker'));
  assert.equal(controls.equipTruck('recovery-wrecker'), false, 'cannot equip an unowned rig');
  const restored = createSession(options).controls.inspect().campaign;
  assert.equal(restored.wallet, 230);
  assert.deepEqual(restored.ownedComponents, ['centering-crossbar']);
  assert.deepEqual(restored.ownedTrucks, ['yard-wrecker', 'self-loader']);
  assert.equal(restored.truckId, 'yard-wrecker');
  assert.equal(restored.deliveries, 4);
});

test('a failed save does not mark a rescue paid or lose the chance to unload again', () => {
  let shouldFail = true;
  const session = createSession({ paused: true, saveProfile() { if (shouldFail) throw Error('disk full'); } });
  const { controls } = session;
  controls.acceptMission();
  hook(session);
  atDropoff(session);
  assert.equal(controls.interact(), false);
  assert.equal(controls.inspect().campaign.wallet, 0);
  assert.equal(controls.inspect().campaign.interaction, 'unload');
  shouldFail = false;
  assert.ok(controls.interact());
  assert.equal(controls.inspect().campaign.wallet, 160);
});

test('the brake component changes loaded stopping behavior', () => {
  const profile = {
    version: 1, wallet: 0, deliveries: 1, truckId: 'yard-wrecker', ownedTrucks: ['yard-wrecker'], ownedComponents: [],
  };
  const distance = ownedComponents => {
    const session = createSession({ paused: true, loadProfile: () => ({ ...profile, ownedComponents }) });
    session.controls.acceptMission();
    hook(session);
    pose(session, pickup.x + 3.9, pickup.z, east, 8);
    const start = session.state.x;
    const stopped = session.controls.step(90, brake);
    assert.equal(stopped.speed, 0);
    return stopped.x - start;
  };
  assert.ok(distance(['tow-brakes']) < distance([]) - 0.2);
});

test('the crossbar and the self-loader make a marginal hookup possible', () => {
  const profile = {
    version: 1, wallet: 0, deliveries: 2, truckId: 'yard-wrecker', ownedTrucks: ['yard-wrecker', 'self-loader'], ownedComponents: [],
  };
  const canHook = patch => {
    const session = createSession({ paused: true, loadProfile: () => ({ ...profile, ...patch }) });
    session.controls.acceptMission();
    pose(session, pickup.x + 3.9, pickup.z + 1.85);
    return session.controls.interact();
  };
  assert.equal(canHook({}), false);
  assert.equal(canHook({ ownedComponents: ['centering-crossbar'] }), true);
  assert.equal(canHook({ truckId: 'self-loader' }), true);
});
