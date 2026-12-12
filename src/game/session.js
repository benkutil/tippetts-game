import { drive, STEP } from './drive.js';
import { createCampaign } from './campaign.js';

const CAMERAS = ['chase', 'cab'];
const neutral = { throttle: 0, steer: 0, brake: false };

export function createSession({ paused = false, loadProfile, saveProfile, loadPreview, savePreview } = {}) {
  const state = { camera: 'chase', paused };
  let elapsed = 0;
  const campaign = createCampaign(state, { loadProfile, saveProfile, loadPreview, savePreview });
  const inspect = () => structuredClone(state);
  const tick = (throttle, steer, brake) => {
    if (state.campaign.mission.complete) return;
    const { x, z } = state;
    drive(state, throttle, steer, brake, campaign.handling(), campaign.terrain());
    campaign.update(x, z);
  };

  function reset() {
    campaign.reset();
    elapsed = 0;
  }

  const controls = Object.freeze({
    ...campaign.actions,
    inspect,
    reset,
    setMode(mode, drill) {
      if (!campaign.setMode(mode, drill)) return false;
      elapsed = 0;
      return true;
    },
    pause() {
      state.paused = true;
      elapsed = 0;
    },
    resume() {
      state.paused = false;
    },
    step(ticks = 1, { throttle = 0, steer = 0, brake = false } = {}) {
      if (!state.paused) throw new Error('Pause before stepping.');
      if (!Number.isInteger(ticks) || ticks < 1 || ticks > 600) {
        throw new RangeError('Use 1–600 whole ticks per step.');
      }
      if (![throttle, steer].every(n => Number.isFinite(n) && Math.abs(n) <= 1) || typeof brake !== 'boolean') {
        throw new TypeError('Use throttle and steer in [-1, 1] and a boolean brake.');
      }
      for (let i = 0; i < ticks; i++) tick(throttle, steer, brake);
      return inspect();
    },
    setCamera(camera) {
      if (!CAMERAS.includes(camera)) throw new RangeError('Use "chase" or "cab".');
      state.camera = camera;
    },
  });

  return {
    controls,
    // The renderer reads this in place; only the automation hook returns a copy.
    state,
    update(seconds, { throttle, steer, brake } = neutral) {
      if (state.paused) return;
      // Don't simulate a hidden tab's backlog on return.
      elapsed += Math.min(seconds, 0.1);
      while (elapsed >= STEP) {
        tick(throttle, steer, brake);
        elapsed -= STEP;
      }
    },
  };
}
