import { COMPONENTS, MISSIONS, TRUCKS, VEHICLES } from './catalog.js';
import { DROPOFFS, PICKUPS, SERVICE_PAD } from './map.js';
import { resetDrive, STEP } from './drive.js';
import { DRILLS, practiceSetup, updatePractice } from './practice.js';
import { createLocalFlags } from './local-flags.js';
import { createTerrainDriving, settlePeril, startPeril, updatePeril } from './peril.js';

const STOPPED = 0.45;
const REAR_LIFT_M = 2.5;
const ARTICULATION = 0.92;
const RAD = Math.PI / 180;
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const atPad = ({ x, z }) => x >= SERVICE_PAD.minX && x <= SERVICE_PAD.maxX && z >= SERVICE_PAD.minZ && z <= SERVICE_PAD.maxZ;
const validCash = value => Number.isSafeInteger(value) && value >= 0;
const truckById = new Map(TRUCKS.map(truck => [truck.id, truck]));
const componentById = new Map(COMPONENTS.map(part => [part.id, part]));
const vehicleById = new Map(VEHICLES.map(vehicle => [vehicle.id, vehicle]));
const missionsByPreview = Map.groupBy(MISSIONS, job => job.preview ?? 'off');
const starter = TRUCKS[0].id;

function freshProfile() {
  return { version: 1, wallet: 0, deliveries: 0, truckId: starter, ownedTrucks: [starter], ownedComponents: [] };
}

function restore(saved) {
  if (saved == null) return freshProfile();
  if (saved.version !== 1 || !validCash(saved.wallet) || !validCash(saved.deliveries) ||
    !Array.isArray(saved.ownedTrucks) || !Array.isArray(saved.ownedComponents) ||
    !saved.ownedTrucks.includes(starter) || !saved.ownedTrucks.includes(saved.truckId) ||
    !saved.ownedTrucks.every(id => truckById.has(id)) || !saved.ownedComponents.every(id => componentById.has(id))) {
    throw new Error('Incompatible career save');
  }
  return { ...saved, ownedTrucks: [...new Set(saved.ownedTrucks)], ownedComponents: [...new Set(saved.ownedComponents)] };
}

export function createCampaign(state, { loadProfile = () => null, saveProfile = () => {}, loadPreview, savePreview } = {}) {
  let profile;
  let saveReadable = true;
  try {
    profile = restore(loadProfile());
  } catch {
    saveReadable = false;
    profile = freshProfile();
  }
  const saveError = 'Career save is unavailable. Existing progress was not changed.';
  const flags = createLocalFlags(loadPreview, savePreview);
  const terrainDriving = createTerrainDriving();
  let career = { ...profile, mode: 'missions', preview: flags.preview, peril: null, message: saveReadable ? '' : saveError };
  let suspended;
  let vehicle;
  let hookRadius, hookAngle;
  const loadedHandling = { acceleration: 0, braking: 0, speedScale: 0.66 };

  function loadout() {
    const truck = truckById.get(career.truckId);
    let reach = truck.hookReachM;
    let angle = truck.hookAngleDeg;
    let brake = truck.towBrake;
    for (const id of career.ownedComponents) {
      const effect = componentById.get(id).effect;
      reach += effect.hookReachM ?? 0;
      angle += effect.hookAngleDeg ?? 0;
      brake += effect.towBrake ?? 0;
    }
    hookRadius = reach ** 2;
    hookAngle = angle * RAD;
    loadedHandling.acceleration = 6 * truck.towPull / (1 + vehicle.massKg / 2250);
    loadedHandling.braking = 18 * brake / (1 + vehicle.massKg / 3200);
  }

  function offer(receipt = null) {
    const jobs = missionsByPreview.get(career.preview);
    const job = jobs[career.deliveries % jobs.length];
    const pickup = PICKUPS[job.pickupId];
    const dropoff = DROPOFFS[job.dropoffId];
    vehicle = vehicleById.get(job.vehicleId);
    loadout();
    career.mission = {
      id: `${job.id}-${career.deliveries + 1}`, title: job.title, reward: job.reward,
      preview: job.preview, vehicleId: vehicle.id,
      vehicleName: vehicle.name, pickupLabel: pickup.label, phase: 'offered', pickup, dropoff, target: null,
    };
    career.peril = job.preview === 'peril' ? startPeril() : null;
    if (receipt) career.peril.receipt = receipt;
  }

  function save(patch) {
    const next = { ...profile, ...patch };
    try {
      if (!saveReadable) throw new Error(saveError);
      saveProfile(next);
    } catch {
      career.message = saveError;
      return false;
    }
    profile = next;
    Object.assign(career, patch);
    return true;
  }

  function hookInRange(dx, dz, phase, target) {
    if (phase !== 'search') return false;
    const aligned = Math.abs(wrap(state.heading - target.heading)) <= hookAngle;
    const x = target.x + Math.sin(target.heading) * vehicle.frontHookM - state.x + dx * REAR_LIFT_M;
    const z = target.z + Math.cos(target.heading) * vehicle.frontHookM - state.z + dz * REAR_LIFT_M;
    const gapSquared = x * x + z * z;
    if (career.mode === 'practice') {
      career.mission.distance = Math.sqrt(gapSquared);
      career.mission.aligned = aligned;
    }
    return aligned && gapSquared <= hookRadius;
  }

  function inBay(target, bay) {
    const sin = Math.abs(Math.sin(target.heading));
    const cos = Math.abs(Math.cos(target.heading));
    return Math.abs(target.x - bay.x) + sin * vehicle.halfLengthM + cos * vehicle.halfWidthM <= bay.halfX &&
      Math.abs(target.z - bay.z) + cos * vehicle.halfLengthM + sin * vehicle.halfWidthM <= bay.halfZ;
  }

  function update(startX = state.x, startZ = state.z, seconds = 0) {
    const { phase, target, dropoff } = career.mission;
    const dx = Math.sin(state.heading);
    const dz = Math.cos(state.heading);
    if (phase === 'towing') {
      const x = state.x - dx * REAR_LIFT_M;
      const z = state.z - dz * REAR_LIFT_M;
      const towardLift = Math.atan2(x - target.x, z - target.z);
      target.heading = state.heading + clamp(wrap(towardLift - state.heading), -ARTICULATION, ARTICULATION);
      target.x = x - Math.sin(target.heading) * vehicle.frontHookM;
      target.z = z - Math.cos(target.heading) * vehicle.frontHookM;
    }
    if (career.peril) updatePeril(career.peril, state, career.mission, seconds, startX, startZ);
    const stopped = Math.abs(state.speed) <= STOPPED;
    career.atBase = atPad(state);
    career.garageAvailable = career.mode === 'missions' && career.atBase && stopped && phase === 'offered';
    if (career.mode === 'practice') updatePractice(career.mission, state, state.speed === 0);
    const canHook = hookInRange(dx, dz, phase, target);
    career.interaction = null;
    if (!stopped || career.mission.complete) return;
    if (canHook) career.interaction = 'hook';
    if (phase === 'towing' && (!dropoff || inBay(target, dropoff))) career.interaction = 'unload';
  }

  function freeLoad(id) {
    if (career.mode !== 'free' || state.speed !== 0 || (id !== null && !vehicleById.has(id))) return false;
    vehicle = vehicleById.get(id);
    if (vehicle) {
      loadout();
      const length = REAR_LIFT_M + vehicle.frontHookM;
      const target = {
        x: state.x - Math.sin(state.heading) * length,
        z: state.z - Math.cos(state.heading) * length,
        heading: state.heading,
      };
      career.mission = { phase: 'towing', vehicleId: id, vehicleName: vehicle.name, target };
    } else {
      career.mission = { phase: 'solo', target: null };
    }
    update();
    return true;
  }

  function reset() {
    resetDrive(state);
    if (career.mode === 'free') return freeLoad(null);
    if (career.mode === 'practice') {
      vehicle = vehicleById.get('compact-hatchback');
      loadout();
      career.mission = {
        ...practiceSetup(career.drill, REAR_LIFT_M + vehicle.frontHookM),
        vehicleId: vehicle.id, vehicleName: vehicle.name, complete: false,
      };
    } else {
      if (career.mission?.phase && career.mission.phase !== 'offered') career.message = 'Call abandoned. No payout.';
      offer();
    }
    update();
  }

  function setMode(mode, drill = DRILLS[0].id) {
    if (mode === 'missions') {
      if (!suspended) return false;
      Object.assign(state, suspended, { camera: state.camera, paused: state.paused });
      suspended = null;
      career = state.campaign;
      vehicle = vehicleById.get(career.mission.vehicleId);
      loadout();
      return true;
    }
    if (mode !== 'free' && !(mode === 'practice' && DRILLS.some(item => item.id === drill))) return false;
    // Each side activity gets a separate campaign. The original call, cargo and terrain stay untouched.
    if (career.mode === 'missions') suspended = { ...state };
    career = { ...profile, mode, preview: 'off', peril: null, message: '' };
    if (mode === 'practice') career.drill = drill;
    state.campaign = career;
    reset();
    return true;
  }

  state.campaign = career;
  reset();

  return {
    update: (x, z) => update(x, z, STEP),
    reset,
    setMode,
    handling: () => career.mission.phase === 'towing' ? loadedHandling : undefined,
    terrain: () => career.peril ? terrainDriving(state) : undefined,
    actions: {
      setFreeLoad: freeLoad,
      setFreeTruck(id) {
        if (career.mode !== 'free' || state.speed !== 0 || !truckById.has(id)) return false;
        career.truckId = id;
        if (vehicle) loadout();
        return true;
      },
      setPreview(value) {
        if (!career.garageAvailable) return false;
        try {
          if (!flags.set(value)) return false;
        } catch {
          career.message = 'Could not save the playtest setting on this device.';
          return false;
        }
        career.preview = flags.preview;
        career.message = '';
        offer();
        update();
        return true;
      },
      acceptMission() {
        const job = career.mission;
        if (job.phase !== 'offered') return false;
        job.phase = 'search';
        job.target = { x: job.pickup.x, z: job.pickup.z, heading: job.pickup.heading };
        if (career.peril) career.peril = startPeril();
        career.message = '';
        update();
        return true;
      },
      interact() {
        const job = career.mission;
        if (!career.interaction) return false;
        if (career.mode !== 'missions') {
          job.phase = career.interaction === 'hook' ? 'towing' : 'search';
          if (career.mode === 'practice') {
            state.speed = 0;
            job.complete = true;
            career.interaction = null;
          } else {
            update();
          }
          return true;
        }
        if (career.interaction === 'hook') {
          job.phase = 'towing';
          career.message = `${job.preview === 'peril' ? job.vehicleName : 'Hatchback'} secured. Return to the striped depot bay.`;
          update();
          return true;
        }
        const receipt = career.peril && settlePeril(job.reward, career.peril);
        const payout = receipt?.net ?? job.reward;
        if (!save({ wallet: career.wallet + payout, deliveries: career.deliveries + 1 })) return false;
        career.message = `Rescue complete. +$${payout} earned.`;
        offer(receipt);
        update();
        return true;
      },
      purchase(id) {
        if (!career.garageAvailable) return false;
        const truck = truckById.get(id);
        const item = truck ?? componentById.get(id);
        const key = truck ? 'ownedTrucks' : 'ownedComponents';
        if (!item || career.wallet < item.price || career[key].includes(id)) return false;
        const next = { wallet: career.wallet - item.price, [key]: [...career[key], id] };
        if (truck) next.truckId = id;
        if (!save(next)) return false;
        career.message = `${item.name} ${truck ? 'added to fleet' : 'installed'}.`;
        loadout();
        return true;
      },
      equipTruck(id) {
        if (!career.garageAvailable || id === career.truckId || !career.ownedTrucks.includes(id)) return false;
        if (!save({ truckId: id })) return false;
        career.message = `${truckById.get(id).name} ready.`;
        loadout();
        return true;
      },
    },
  };
}
