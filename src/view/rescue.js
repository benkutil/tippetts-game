import * as T from 'three';
import { terrainHeight } from '../game/peril-map.js';
const flatHeight = () => 0;
const SUV_REAR_AXLE = -1.4;
const SUV_FRONT_AXLE = 1.65;

const box = new T.BoxGeometry(1, 1, 1);

function part(parent, material, x, y, z, w, h, d) {
  const mesh = new T.Mesh(box, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

function makeBeacon(scene, label, color) {
  const group = new T.Group();
  scene.add(group);
  const glow = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.82 });
  const poleMaterial = new T.MeshBasicMaterial({ color });
  const ring = new T.Mesh(new T.RingGeometry(0.47, 0.68, 20), glow);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  group.add(ring);
  const pole = new T.Mesh(new T.CylinderGeometry(0.065, 0.09, 1.35, 8), poleMaterial);
  pole.position.y = 0.76;
  group.add(pole);
  const arrow = new T.Mesh(new T.ConeGeometry(0.29, 0.48, 8), poleMaterial);
  arrow.position.y = 1.64;
  group.add(arrow);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#143934';
  context.fillRect(4, 4, 504, 120);
  context.strokeStyle = '#f4e6c6';
  context.lineWidth = 8;
  context.strokeRect(8, 8, 496, 112);
  context.fillStyle = '#ffffff';
  context.font = 'bold 48px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 256, 66);
  const badge = new T.Sprite(new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }));
  badge.scale.set(2.35, 0.62, 1);
  badge.position.y = 2.22;
  group.add(badge);
  return group;
}

export function buildRescue(scene) {
  const towRoot = new T.Group();
  scene.add(towRoot);

  const vehicle = new T.Group();
  towRoot.add(vehicle);
  const pitch = new T.Group();
  pitch.position.set(0, 0.36, -0.9);
  vehicle.add(pitch);
  const shell = new T.Group();
  shell.position.set(0, -0.36, 0.9);
  pitch.add(shell);

  const paint = new T.MeshLambertMaterial({ color: 0x18a394 });
  const highlight = new T.MeshLambertMaterial({ color: 0x52d3b2 });
  const glass = new T.MeshLambertMaterial({ color: 0x304c50 });
  const dark = new T.MeshLambertMaterial({ color: 0x263331 });
  const rubber = new T.MeshLambertMaterial({ color: 0x202725 });
  const steel = new T.MeshLambertMaterial({ color: 0xd1d5c5 });
  const lamps = new T.MeshBasicMaterial({ color: 0xffedbb });
  const taillights = new T.MeshBasicMaterial({ color: 0xf04437 });

  part(shell, paint, 0, 0.69, 0, 1.82, 0.66, 2.8);
  part(shell, highlight, 0, 1.04, 0.88, 1.72, 0.2, 0.96);
  part(shell, highlight, 0, 1.0, -0.98, 1.68, 0.2, 0.76);
  part(shell, glass, 0, 1.32, -0.05, 1.43, 0.48, 1.46);
  part(shell, paint, 0, 1.59, -0.05, 1.46, 0.08, 1.45);
  for (const side of [-1, 1]) {
    part(shell, glass, 0.745 * side, 1.31, -0.05, 0.035, 0.32, 1.12);
    part(shell, dark, 0.79 * side, 0.69, 0, 0.055, 0.2, 2.3);
    part(shell, lamps, 0.62 * side, 0.77, 1.33, 0.3, 0.16, 0.07);
    part(shell, taillights, 0.66 * side, 0.78, -1.33, 0.22, 0.2, 0.07);
  }
  part(shell, dark, 0, 0.47, 1.32, 1.86, 0.17, 0.16);
  part(shell, steel, 0, 0.48, -1.32, 1.84, 0.16, 0.16);
  part(shell, highlight, 0, 0.48, 1.37, 1.05, 0.07, 0.035);

  const tire = new T.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateZ(Math.PI / 2);
  const rim = new T.CylinderGeometry(0.19, 0.19, 0.255, 10).rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const z of [-0.9, 0.9]) {
      const wheel = new T.Group();
      wheel.position.set(0.87 * side, 0.36, z);
      wheel.add(new T.Mesh(tire, rubber));
      const hub = new T.Mesh(rim, steel);
      hub.position.x = 0.01 * side;
      wheel.add(hub);
      shell.add(wheel);
    }
  }

  const suv = new T.Group();
  suv.position.set(0, -0.36, -SUV_REAR_AXLE);
  pitch.add(suv);
  const suvPaint = new T.MeshLambertMaterial({ color: 0xb94b45 });
  const suvGlass = new T.MeshLambertMaterial({ color: 0x31545b });
  part(suv, dark, 0, 0.47, 0, 1.86, 0.17, 4.03);
  part(suv, suvPaint, 0, 0.78, 0, 1.88, 0.76, 4.05);
  part(suv, suvPaint, 0, 1.29, -0.24, 1.8, 0.32, 3.22);
  part(suv, suvGlass, 0, 1.29, 1.38, 1.61, 0.5, 0.09);
  part(suv, suvGlass, 0, 1.29, -1.86, 1.55, 0.49, 0.08);
  part(suv, steel, 0, 0.48, 2.06, 1.84, 0.16, 0.16);
  part(suv, steel, 0, 0.48, -2.06, 1.84, 0.16, 0.16);
  for (const side of [-1, 1]) {
    part(suv, suvGlass, 0.91 * side, 1.27, -0.2, 0.05, 0.43, 2.41);
    part(suv, dark, 0.62 * side, 1.51, -0.33, 0.09, 0.1, 2.63);
    part(suv, lamps, 0.69 * side, 0.93, 2.03, 0.29, 0.17, 0.06);
    part(suv, taillights, 0.69 * side, 0.93, -2.03, 0.24, 0.22, 0.06);
    for (const z of [SUV_REAR_AXLE, SUV_FRONT_AXLE]) {
      const wheel = new T.Group();
      wheel.position.set(0.87 * side, 0.36, z);
      wheel.add(new T.Mesh(tire, rubber));
      const hub = new T.Mesh(rim, steel);
      hub.position.x = 0.01 * side;
      wheel.add(hub);
      suv.add(wheel);
    }
  }
  suv.visible = false;

  const liftArms = new T.Group();
  for (const side of [-1, 1]) {
    part(liftArms, steel, 0.82 * side, 0.27, 0.98, 0.13, 0.09, 0.58);
    part(liftArms, highlight, 0.82 * side, 0.32, 1.25, 0.17, 0.06, 0.12);
  }
  shell.add(liftArms);
  liftArms.visible = false;

  const targetBeacon = makeBeacon(scene, 'RECOVERY TARGET', 0xffb633);
  const dropBeacon = makeBeacon(scene, 'DROP VEHICLE', 0x55e1be);
  dropBeacon.visible = false;
  const stopBeacon = makeBeacon(scene, 'STOP HERE', 0x55e1be);

  return function drawRescue(state) {
    const campaign = state.campaign;
    const heightAt = campaign?.preview === 'peril' ? terrainHeight : flatHeight;
    const mission = campaign?.mission;
    const phase = mission?.phase;
    const active = phase === 'search' || phase === 'towing';
    const target = mission?.target;
    stopBeacon.visible = phase === 'parking' && !mission.complete;
    if (stopBeacon.visible) {
      towRoot.visible = targetBeacon.visible = dropBeacon.visible = false;
      stopBeacon.position.set(mission.dropoff.x, 0, mission.dropoff.z);
      return;
    }
    if (!active || !target) {
      towRoot.visible = false;
      targetBeacon.visible = false;
      dropBeacon.visible = false;
      return;
    }

    towRoot.visible = true;
    const utilitySuv = mission.vehicleId === 'utility-suv';
    shell.visible = !utilitySuv;
    suv.visible = utilitySuv;
    const targetHeading = target.heading;
    const hitched = phase === 'towing';
    pitch.position.z = utilitySuv ? SUV_REAR_AXLE : -0.9;
    if (utilitySuv) {
      const dx = Math.sin(targetHeading);
      const dz = Math.cos(targetHeading);
      const rearY = heightAt(target.x + dx * SUV_REAR_AXLE, target.z + dz * SUV_REAR_AXLE);
      const frontY = heightAt(target.x + dx * SUV_FRONT_AXLE, target.z + dz * SUV_FRONT_AXLE);
      towRoot.position.set(target.x, rearY, target.z);
      towRoot.rotation.y = targetHeading;
      vehicle.position.z = 0;
      pitch.rotation.x = -Math.atan2(frontY + (hitched ? 0.8 : 0) - rearY, SUV_FRONT_AXLE - SUV_REAR_AXLE);
    } else {
      towRoot.position.set(hitched ? state.x : target.x, 0, hitched ? state.z : target.z);
      towRoot.rotation.y = hitched ? state.heading : targetHeading;
      vehicle.position.z = hitched ? -3.9 : 0;
      pitch.rotation.x = 0;
    }
    liftArms.visible = hitched && !utilitySuv;
    if (hitched) {
      targetBeacon.visible = false;
      dropBeacon.visible = Boolean(mission.dropoff) && !mission.complete;
      if (dropBeacon.visible) dropBeacon.position.set(mission.dropoff.x, 0, mission.dropoff.z);
    } else {
      targetBeacon.position.set(target.x, heightAt(target.x, target.z), target.z);
      targetBeacon.visible = !mission.complete;
      dropBeacon.visible = false;
    }
  };
}
