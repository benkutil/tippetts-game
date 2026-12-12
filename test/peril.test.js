import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPOT_BAY, PICKUPS, route } from '../src/game/map.js';
import { createSession } from '../src/game/session.js';
import { perilSurface } from '../src/game/peril-map.js';

const west = -Math.PI / 2;
const liftToCenter = 4.15;
const brake = { brake: true };
const previewSession = () => createSession({ paused: true, loadPreview: () => 'peril' });

function pose({ state }, x, z, heading, speed = 0) {
  Object.assign(state, { x, z, heading, speed });
  const { mission } = state.campaign;
  if (mission.phase === 'towing') {
    Object.assign(mission.target, {
      x: x - liftToCenter * Math.sin(heading), z: z - liftToCenter * Math.cos(heading), heading,
    });
  }
}

function takeSUV(session) {
  const { controls } = session;
  assert.equal(controls.acceptMission(), true);
  const pickup = PICKUPS['north-shoulder'];
  pose(session, pickup.x - liftToCenter, pickup.z, west);
  assert.equal(controls.step(1, brake).campaign.interaction, 'hook');
  assert.equal(controls.interact(), true);
}

test('local previews default off, can only change at the idle depot, and do not rewrite the career', () => {
  let stored;
  let careerWrites = 0;
  const profile = {
    version: 1, wallet: 73, deliveries: 2, truckId: 'yard-wrecker', ownedTrucks: ['yard-wrecker'], ownedComponents: ['tow-brakes'],
  };
  const options = {
    paused: true, loadProfile: () => profile, saveProfile: () => { careerWrites++; },
    loadPreview: () => stored, savePreview: preview => { stored = preview; },
  };
  const session = createSession(options);
  const { controls } = session;
  assert.equal(session.state.campaign.mission.title, 'Dead hatchback');
  assert.equal(session.state.campaign.peril, null);
  assert.equal(controls.setPreview('unknown'), false);
  pose(session, 10, -10, west);
  controls.step(1, brake);
  assert.equal(controls.setPreview('peril'), false, 'not at the depot');
  controls.reset();
  pose(session, -25, 20, west, 4);
  controls.step(1, brake);
  assert.equal(controls.setPreview('peril'), false, 'not parked');
  controls.reset();
  assert.equal(stored, undefined);
  assert.equal(controls.setPreview('peril'), true);
  const restored = createSession(options);
  assert.equal(restored.state.campaign.mission.title, 'Stranded SUV');
  assert.equal(restored.controls.acceptMission(), true);
  assert.equal(restored.controls.setPreview('off'), false, 'active call');
  restored.controls.reset();
  assert.equal(restored.controls.setPreview('off'), true);
  const returned = createSession(options).state.campaign;
  assert.equal(returned.mission.id, 'dead-hatchback-3');
  assert.equal(returned.peril, null);
  assert.equal(returned.wallet, profile.wallet);
  assert.deepEqual(returned.ownedComponents, profile.ownedComponents);
  assert.equal(careerWrites, 0);
});

test('invalid or unavailable preview storage leaves the standard call available', () => {
  for (const loadPreview of [() => 'old-setting', () => { throw new Error('blocked'); }]) {
    const { controls } = createSession({ loadPreview, savePreview() { throw new Error('blocked'); } });
    assert.equal(controls.setPreview('peril'), false);
    const campaign = controls.inspect().campaign;
    assert.equal(campaign.preview, 'off');
    assert.equal(campaign.mission.title, 'Dead hatchback');
    assert.match(campaign.message, /Could not save/);
  }
});

test('the paved loop avoids hazards and a slow ford crossing protects the SUV', () => {
  assert.ok(route.every(({ x, z }) => perilSurface(x, z) === 'dry'));
  const session = previewSession();
  takeSUV(session);
  pose(session, 10, -9.5, Math.PI, 2);
  const { campaign } = session.controls.step(390, { throttle: 0.25 });
  assert.ok(campaign.mission.target.z < -14, 'SUV made it across to the far bank');
  assert.equal(campaign.peril.condition, 100);
  assert.ok(campaign.peril.fuel > 0.25);
});

test('a fast ford crossing damages the SUV, and braking on the ridge prevents damage', () => {
  const fasterFord = previewSession();
  takeSUV(fasterFord);
  pose(fasterFord, 10, -12.15, Math.PI, 6);
  const ford = fasterFord.controls.step(15, { throttle: 1 }).campaign.peril;
  assert.ok(ford.condition < 99);
  assert.match(ford.warning, /Too fast/);
  const downhill = brakeOnSlope => {
    const session = previewSession();
    takeSUV(session);
    pose(session, -35, 6, 0, 7);
    return session.controls.step(18, brakeOnSlope ? brake : { throttle: 1 });
  };
  const fast = downhill(false);
  const braking = downhill(true);
  assert.match(fast.campaign.peril.warning, /Steep gravel/);
  assert.ok(fast.campaign.peril.condition < braking.campaign.peril.condition);
  assert.ok(braking.speed < fast.speed - 1);
});

test('a mistake in deep water is recoverable, with fuel and damage deducted once on delivery', () => {
  let profile;
  const session = createSession({ paused: true, loadPreview: () => 'peril', saveProfile: next => { profile = next; } });
  const { controls } = session;
  takeSUV(session);
  pose(session, -3, -12.15, Math.PI, 4);
  const swept = controls.step(36, { throttle: 1 });
  assert.ok(swept.x > -2, 'current pushes across the route');
  assert.ok(swept.campaign.peril.condition < 90);
  assert.match(swept.campaign.peril.warning, /Deep current/);
  // Continue on dry land: the player can still unload the damaged SUV in the usual bay.
  pose(session, DEPOT_BAY.x - liftToCenter, DEPOT_BAY.z, west);
  assert.equal(controls.step(1, brake).campaign.interaction, 'unload');
  assert.equal(controls.interact(), true);
  assert.equal(controls.interact(), false);
  const { wallet, deliveries, peril } = controls.inspect().campaign;
  assert.equal(deliveries, 1);
  assert.equal(peril.receipt.gross, 280);
  assert.ok(peril.receipt.damage > 0);
  assert.ok(peril.receipt.fuelCost > 0);
  assert.equal(wallet, 280 - peril.receipt.damage - peril.receipt.fuelCost);
  assert.equal(wallet, peril.receipt.net);
  const restored = createSession({ loadProfile: () => profile }).state.campaign;
  assert.equal(restored.wallet, wallet);
  assert.equal(restored.mission.title, 'Dead hatchback');
});
