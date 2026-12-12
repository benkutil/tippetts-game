import * as T from 'three';
import { terrainHeight } from '../game/peril-map.js';
import { block } from './world.js';
const flatHeight = () => 0;
const paint = color => new T.MeshLambertMaterial({ color });
const palettes = {
  'yard-wrecker': [0xe9a040, 0xf7ba58],
  'self-loader': [0x2c8787, 0x73c8b2],
  'recovery-wrecker': [0x973d39, 0xf0b856],
};


export function buildTruck(scene) {
  const truck = new T.Group();
  const exterior = new T.Group();
  truck.add(exterior);
  scene.add(truck);
  const amber = paint(0xe9a040);
  const gold = paint(0xf7ba58);
  const dark = paint(0x263331);
  const rubber = paint(0x232b28);
  const glass = paint(0x46676b);
  const steel = paint(0xadb6a8);
  const beacon = new T.MeshBasicMaterial({ color: 0xff9a2e });
  const lamp = new T.MeshBasicMaterial({ color: 0xffe8b0 });
  const tail = new T.MeshBasicMaterial({ color: 0xdc533d });

  block(truck, dark, 0, 0.69, 0, 1.86, 0.43, 4.35);
  block(truck, amber, 0, 1.02, 0, 2.02, 0.48, 4.38);
  block(truck, gold, 0, 1.35, 1.44, 1.97, 0.33, 1.55);
  block(truck, dark, 0, 1.24, 2.22, 1.06, 0.27, 0.07);
  block(truck, steel, 0, 0.85, 2.24, 2.06, 0.17, 0.16);
  block(truck, steel, 0, 0.84, -2.24, 2.03, 0.17, 0.15);
  block(truck, dark, 0, 1.35, -1.45, 1.9, 0.18, 1.48);
  block(truck, amber, 0, 1.51, -1.47, 1.82, 0.43, 1.38);
  block(truck, dark, 0, 1.75, -1.47, 1.72, 0.06, 1.27);
  block(truck, gold, 0, 1.5, -2.18, 1.86, 0.32, 0.08);
  for (const side of [-1, 1]) {
    block(truck, dark, 0.92 * side, 1.51, -1.47, 0.045, 0.3, 1.1);
    block(truck, gold, 0.95 * side, 1.55, -1.47, 0.025, 0.075, 1.02);
    for (const z of [-1.86, -1.48, -1.1]) {
      block(truck, steel, 0.951 * side, 1.48, z, 0.02, 0.035, 0.12);
    }
  }
  block(truck, dark, 0, 0.84, -2.4, 0.38, 0.16, 0.42);
  block(truck, steel, 0, 0.73, -2.5, 1.95, 0.14, 0.18);
  for (const side of [-1, 1]) {
    block(truck, dark, 0.84 * side, 0.66, -2.72, 0.15, 0.12, 0.35);
  }
  block(truck, dark, 0, 2.4, 0.03, 0.48, 0.08, 0.3);
  const beaconLens = new T.Mesh(new T.CylinderGeometry(0.12, 0.15, 0.17, 10), beacon);
  beaconLens.position.set(0, 2.525, 0.03);
  truck.add(beaconLens);


  block(exterior, amber, 0, 1.56, 0.03, 1.95, 0.53, 1.53);
  block(exterior, glass, 0, 1.99, 0.03, 1.81, 0.55, 1.40);
  block(exterior, gold, 0, 2.31, 0.03, 1.98, 0.14, 1.54);
  const dash = block(truck, dark, 0, 1.86, 0.89, 1.94, 0.25, 0.40);
  const wheel = new T.Mesh(new T.TorusGeometry(0.21, 0.028, 6, 18), rubber);
  wheel.position.set(0.43, 2.0, 0.69);
  wheel.rotation.x = -0.47;
  truck.add(wheel);

  const tire = new T.CylinderGeometry(0.47, 0.47, 0.31, 12).rotateZ(Math.PI / 2);
  const rim = new T.CylinderGeometry(0.25, 0.25, 0.04, 10).rotateZ(Math.PI / 2);
  const wheels = [];
  for (const side of [-1, 1]) {
    block(exterior, amber, 0.91 * side, 1.99, 0.02, 0.08, 0.57, 0.12);
    block(exterior, dark, 1.07 * side, 1.84, 0.49, 0.25, 0.15, 0.22);
    block(truck, gold, 0.96 * side, 1.5, -1.47, 0.17, 0.3, 1.34);
    block(truck, lamp, 0.74 * side, 1.25, 2.23, 0.38, 0.24, 0.06);
    block(truck, tail, 0.83 * side, 1.42, -2.21, 0.24, 0.19, 0.05);
    for (const z of [-1.47, 1.51]) {
      const pivot = new T.Group();
      pivot.position.set(1.01 * side, 0.5, z);
      const hub = new T.Group();
      const cap = new T.Mesh(rim, steel);
      cap.position.x = 0.164 * side;
      hub.add(new T.Mesh(tire, rubber), cap);
      pivot.add(hub);
      truck.add(pivot);
      wheels.push({ pivot, hub, front: z > 0 });
    }
  }
  let truckId;


  const texture = document.createElement('canvas');
  texture.width = texture.height = 64;
  const ctx = texture.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 10, 32, 32, 31);
  fade.addColorStop(0, 'rgba(24, 32, 24, .65)');
  fade.addColorStop(1, 'rgba(24, 32, 24, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(new T.PlaneGeometry(3.5, 5.8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(texture), transparent: true, depthWrite: false }));
  shadow.position.y = 0.046;
  truck.add(shadow);

  const target = new T.Vector3();
  const frontPoint = new T.Vector3();
  const rearPoint = new T.Vector3();
  return function place(state, camera, seconds) {
    const id = state.campaign?.truckId ?? 'yard-wrecker';
    if (id !== truckId) {
      const [body, trim] = palettes[id] ?? palettes['yard-wrecker'];
      amber.color.setHex(body);
      gold.color.setHex(trim);
      truckId = id;
    }
    const cab = state.camera === 'cab';
    const towing = state.campaign.mission.phase === 'towing';
    exterior.visible = !cab;
    dash.visible = wheel.visible = cab;
    const heightAt = state.campaign?.preview === 'peril' ? terrainHeight : flatHeight;
    const groundY = heightAt(state.x, state.z);
    const forwardX = Math.sin(state.heading);
    const forwardZ = Math.cos(state.heading);
    frontPoint.set(state.x + forwardX * 1.51, 0, state.z + forwardZ * 1.51);
    rearPoint.set(state.x - forwardX * 1.47, 0, state.z - forwardZ * 1.47);
    const pitch = -Math.atan2(
      heightAt(frontPoint.x, frontPoint.z) - heightAt(rearPoint.x, rearPoint.z), 2.98,
    );
    truck.position.set(state.x, groundY, state.z);
    truck.rotation.set(pitch, state.heading, 0, 'YXZ');
    for (const { pivot, hub, front } of wheels) {
      if (front) pivot.rotation.y = -state.steering;
      hub.rotation.x = (hub.rotation.x + state.speed * seconds / 0.47) % (Math.PI * 2);
    }
    const sx = Math.sin(state.heading);
    const sz = Math.cos(state.heading);
    const backing = state.campaign.drill === 'hook' ||
      (state.campaign.mode === 'free' && state.campaign.mission.phase === 'search');
    const offset = cab ? 0.19 : backing ? -17.5 : towing ? -12.4 : -8.8;
    const look = cab ? 14 : backing ? -4.5 : towing ? 2.8 : 4.2;
    const seat = cab ? 0.43 : 0;
    const x = state.x + sz * seat;
    const z = state.z - sx * seat;
    camera.position.set(x + sx * offset, groundY + (cab ? 2.28 : backing ? 10.5 : towing ? 6.2 : 5.1), z + sz * offset);
    target.set(x + sx * look, groundY + (cab ? 1.38 : 1.13), z + sz * look);
    camera.lookAt(target);
  };
}
