import * as T from 'three';
import { DEPOT_BAY, route, SPAWN } from './game/map.js';
import { FORD_ROUTE, RIDGE_ROUTE } from './game/peril-map.js';
import { createSession } from './game/session.js';
import { buildWorld } from './view/world.js';
import { buildTruck } from './view/truck.js';
import { buildRescue } from './view/rescue.js';
import { buildPeril } from './view/peril.js';
import { setupDispatch } from './view/dispatch.js';
import './style.css';
import './mobile.css';

const canvas = document.querySelector('#scene');
const notice = document.querySelector('#notice');
const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
if (context) {
  start();
} else {
  notice.hidden = false;
  notice.textContent = 'This game needs a browser with WebGL 2 enabled.';
}

function start() {
  const profileKey = 'pine-ridge-career-v1';
  const previewKey = 'pine-ridge-playtest-v1';
  const { state, controls, update } = createSession({
    loadProfile: () => JSON.parse(localStorage.getItem(profileKey)),
    saveProfile: profile => localStorage.setItem(profileKey, JSON.stringify(profile)),
    loadPreview: () => localStorage.getItem(previewKey),
    savePreview: preview => localStorage.setItem(previewKey, preview),
  });
  if (import.meta.env.DEV) window.truck = controls;

  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xa8bdb0, 0.0078);
  scene.add(new T.HemisphereLight(0xfff5d7, 0x788875, 1.7));
  const sun = new T.DirectionalLight(0xffdfa8, 2.1);
  sun.position.set(-35, 54, 27);
  scene.add(sun);
  const camera = new T.PerspectiveCamera(61, 1, 0.05, 310);
  buildWorld(scene);
  const drawPeril = buildPeril(scene);
  const placeTruck = buildTruck(scene);
  const drawRescue = buildRescue(scene);
  const dispatch = setupDispatch(controls);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const buttons = document.querySelectorAll('[data-camera]');
  for (const button of buttons) button.addEventListener('click', () => controls.setCamera(button.dataset.camera));
  function reset() {
    clearInput();
    controls.reset();
  }
  document.querySelector('#reset').addEventListener('click', reset);

  const drivingKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']);
  const pressed = new Set();
  const held = new Map();
  for (const button of document.querySelectorAll('[data-drive]')) {
    const code = button.dataset.drive;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || held.has(code)) return;
      button.setPointerCapture(event.pointerId);
      held.set(code, event.pointerId);
      button.classList.add('held');
    });
    const release = event => {
      if (held.get(code) !== event.pointerId) return;
      held.delete(code);
      button.classList.remove('held');
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }
  function clearInput() {
    pressed.clear();
    if (!held.size) return;
    held.clear();
    for (const button of document.querySelectorAll('[data-drive].held')) button.classList.remove('held');
  }
  const down = code => pressed.has(code) || held.has(code);
  addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (dispatch.isOpen() || event.target instanceof HTMLSelectElement) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement && Math.abs(state.speed) < 0.05 && !pressed.size) return;
    if (drivingKeys.has(event.code)) {
      event.preventDefault();
      pressed.add(event.code);
    } else if (!event.repeat) {
      if (event.code === 'KeyC') controls.setCamera(state.camera === 'chase' ? 'cab' : 'chase');
      if (event.code === 'KeyR') reset();
    }
  });
  addEventListener('keyup', event => pressed.delete(event.code));
  const phonePortrait = matchMedia('(any-pointer: coarse) and (orientation: portrait) and (max-width: 600px)');
  let blurred = false;
  let previous, sampleStart, frames;
  function interrupt() {
    clearInput();
    previous = undefined;
    sampleStart = undefined;
  }
  addEventListener('blur', () => { blurred = true; interrupt(); });
  addEventListener('focus', () => { blurred = false; });
  addEventListener('pagehide', () => { blurred = true; interrupt(); });
  addEventListener('pageshow', () => { blurred = false; });
  document.addEventListener('visibilitychange', () => {
    blurred = document.hidden;
    interrupt();
  });
  matchMedia('(orientation: portrait)').addEventListener('change', interrupt);
  const fps = document.querySelector('#fps');
  document.querySelector('#show-fps').addEventListener('change', event => {
    fps.hidden = !event.target.checked;
    sampleStart = undefined;
    fps.textContent = '— FPS';
  });
  const input = { throttle: 0, steer: 0, brake: false };
  const drawHud = hud(buttons);
  renderer.setAnimationLoop(now => {
    if (document.hidden || blurred || phonePortrait.matches) return;
    if (!fps.hidden) {
      if (sampleStart === undefined) {
        sampleStart = now;
        frames = 0;
      } else {
        frames++;
      }
      if (now - sampleStart >= 1000) {
        fps.textContent = `${Math.round(frames * 1000 / (now - sampleStart))} FPS`;
        sampleStart = now;
        frames = 0;
      }
    }
    const seconds = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.1);
    previous = now;
    const modal = dispatch.isOpen();
    if (modal) clearInput();
    input.throttle = Number(down('KeyW')) - Number(down('KeyS'));
    input.steer = Number(down('KeyD')) - Number(down('KeyA'));
    input.brake = down('Space');
    if (!modal) update(seconds, input);
    drawPeril(state);
    placeTruck(state, camera, state.paused || modal ? 0 : seconds);
    drawRescue(state);
    dispatch.draw(state);
    drawHud(state);
    renderer.render(scene, camera);
  });
}

function hud(buttons) {
  const speed = document.querySelector('#speed');
  const surface = document.querySelector('#surface');
  const map = document.querySelector('#map');
  const spawn = document.querySelector('#map-spawn');
  const truck = document.querySelector('#map-truck');
  map.setAttribute('viewBox', '-67 -44 134 88');
  map.querySelector('#map-road').setAttribute('d', route.map(({ x, z }, i) => `${i ? 'L' : 'M'}${x} ${z}`).join(' ') + 'Z');
  const svg = 'http://www.w3.org/2000/svg';
  const shortcuts = document.createElementNS(svg, 'g');
  shortcuts.setAttribute('visibility', 'hidden');
  for (const [points, color] of [[FORD_ROUTE, '#72d8eb'], [RIDGE_ROUTE, '#e1b38b']]) {
    const path = document.createElementNS(svg, 'polyline');
    path.setAttribute('points', points.map(({ x, z }) => `${x},${z}`).join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-dasharray', '3 2');
    shortcuts.append(path);
  }
  map.insertBefore(shortcuts, spawn);
  spawn.setAttribute('cx', SPAWN.x);
  spawn.setAttribute('cy', SPAWN.z);
  const depot = map.querySelector('.map-depot');
  depot.setAttribute('x', DEPOT_BAY.x - DEPOT_BAY.halfX);
  depot.setAttribute('y', DEPOT_BAY.z - DEPOT_BAY.halfZ);
  depot.setAttribute('width', DEPOT_BAY.halfX * 2);
  depot.setAttribute('height', DEPOT_BAY.halfZ * 2);
  const objective = document.createElementNS(svg, 'circle');
  objective.setAttribute('r', '4');
  objective.setAttribute('fill', 'none');
  objective.setAttribute('stroke', '#82e2d0');
  objective.setAttribute('stroke-width', '1.8');
  map.insertBefore(objective, truck);
  let lastGoal, lastPreview;
  let lastSpeed, lastSurface, lastCamera, lastX, lastZ, lastHeading;
  return state => {
    const kmh = Math.round(Math.abs(state.speed) * 3.6);
    const { preview, peril } = state.campaign;
    if (preview !== lastPreview) {
      lastPreview = preview;
      shortcuts.setAttribute('visibility', preview === 'peril' ? 'visible' : 'hidden');
    }
    const { phase, target, dropoff, complete } = state.campaign.mission;
    const goal = complete ? null : phase === 'search' ? target :
      phase === 'towing' || phase === 'parking' ? dropoff : null;
    if (goal !== lastGoal) {
      lastGoal = goal;
      objective.setAttribute('visibility', goal ? 'visible' : 'hidden');
      if (goal) {
        objective.setAttribute('cx', goal.x);
        objective.setAttribute('cy', goal.z);
      }
    }
    if (lastSpeed !== kmh) speed.textContent = String(lastSpeed = kmh).padStart(2, '0');
    const label = peril && peril.surface !== 'dry' ? peril.surface : state.onRoad ? 'on road' : 'off road';
    if (lastSurface !== label) surface.textContent = (lastSurface = label).toUpperCase();
    if (lastCamera !== state.camera) {
      lastCamera = state.camera;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.camera === lastCamera));
    }
    if (lastX !== state.x || lastZ !== state.z || lastHeading !== state.heading) {
      ({ x: lastX, z: lastZ, heading: lastHeading } = state);
      // Keep the marker at the edge of the map when driving beyond the route.
      const x = Math.max(-62, Math.min(62, lastX));
      const z = Math.max(-39, Math.min(39, lastZ));
      truck.setAttribute('transform', `translate(${x} ${z}) rotate(${-lastHeading * 180 / Math.PI})`);
    }
  };
}
