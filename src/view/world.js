import * as T from 'three';
import { DEPOT_BAY, ROAD_WIDTH, SERVICE_PAD, corners, route, routeLength, sampleRoute, isOnRoad } from '../game/map.js';
import { perilSurface } from '../game/peril-map.js';

const material = (color, props) => new T.MeshLambertMaterial({ color, ...props });
const box = new T.BoxGeometry(1, 1, 1);

export function block(parent, surface, x, y, z, w, h, d) {
  const mesh = new T.Mesh(box, surface);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

function strip(scene, offset, width, y, color) {
  const vertices = [];
  const indices = [];
  for (const { x, z, nx, nz } of route) {
    for (const side of [offset + width / 2, offset - width / 2]) {
      vertices.push(x + nx * side, y, z + nz * side);
    }
  }
  for (let a = 0; a < vertices.length / 3; a += 2) {
    const b = (a + 2) % (vertices.length / 3);
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  scene.add(new T.Mesh(geometry, material(color)));
}

function ground(scene) {
  const geometry = new T.PlaneGeometry(360, 300, 56, 48).rotateX(-Math.PI / 2);
  const vertices = geometry.getAttribute('position');
  const colors = new Float32Array(vertices.count * 3);
  const a = new T.Color(0x647744);
  const b = new T.Color(0x849058);
  const color = new T.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const z = vertices.getZ(i);
    color.copy(a).lerp(b, 0.5 + 0.24 * Math.sin(x * 0.08 + z * 0.06) + 0.2 * Math.cos(z * 0.23 - x * 0.11));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  scene.add(new T.Mesh(geometry, material(0xffffff, { vertexColors: true })));
}

function road(scene) {
  strip(scene, 0, ROAD_WIDTH + 1.8, 0.012, 0xa59a75);
  strip(scene, 0, ROAD_WIDTH, 0.024, 0x414b47);
  for (const side of [-1, 1]) strip(scene, side * (ROAD_WIDTH / 2 - 0.28), 0.12, 0.036, 0xe5e4ce);
  const count = Math.floor(routeLength / 5.8);
  const marks = new T.InstancedMesh(box, material(0xf1c572), count);
  const transform = new T.Object3D();
  transform.scale.set(0.15, 0.014, 2.6);
  for (let i = 0; i < count; i++) {
    const { x, z, heading } = sampleRoute((i + 0.5) * routeLength / count);
    transform.position.set(x, 0.034, z);
    transform.rotation.y = heading;
    transform.updateMatrix();
    marks.setMatrixAt(i, transform.matrix);
  }
  scene.add(marks);
}

function forest(scene) {
  let seed = 81;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const trees = [];
  const perilTrees = [];
  for (let i = 0; i < 310; i++) {
    const x = (random() - 0.5) * 268;
    const z = (random() - 0.5) * 220;
    if (isOnRoad(x, z, 5) || (Math.abs(x) < 35 && Math.abs(z) < 24)) continue;
    const size = 0.7 + 1.3 * random();
    const shade = random();
    const angle = random() * Math.PI;
    const tree = { x, z, size, shade, angle };
    const margin = size * 1.4;
    const coversFeature = perilSurface(x, z) !== 'dry'
      || perilSurface(x - margin, z) !== 'dry' || perilSurface(x + margin, z) !== 'dry'
      || perilSurface(x, z - margin) !== 'dry' || perilSurface(x, z + margin) !== 'dry';
    (coversFeature ? perilTrees : trees).push(tree);
  }
  const dark = new T.Color(0x25493e);
  const light = new T.Color(0x53734a);
  const shade = new T.Color();
  const transform = new T.Object3D();
  for (const [instances, previewCover] of [[trees, false], [perilTrees, true]]) {
    if (!instances.length) continue;
    const trunk = new T.InstancedMesh(new T.CylinderGeometry(0.12, 0.21, 1, 5), material(0x584932), instances.length);
    const canopy = new T.InstancedMesh(new T.ConeGeometry(1, 1, 6), material(0xffffff, { flatShading: true }), instances.length * 3);
    trunk.userData.perilCover = previewCover;
    canopy.userData.perilCover = previewCover;
    instances.forEach(({ x, z, size, shade: tint, angle }, i) => {
      transform.rotation.y = angle;
      transform.position.set(x, 0.75 * size, z);
      transform.scale.set(size, 1.5 * size, size);
      transform.updateMatrix();
      trunk.setMatrixAt(i, transform.matrix);
      for (let tier = 0; tier < 3; tier++) {
        const width = (1.37 - tier * 0.28) * size;
        transform.position.y = (1.65 + tier * 0.75) * size;
        transform.scale.set(width, 2.15 * size, width);
        transform.updateMatrix();
        canopy.setMatrixAt(i * 3 + tier, transform.matrix);
        canopy.setColorAt(i * 3 + tier, shade.copy(dark).lerp(light, 0.6 * tint + tier * 0.18));
      }
    });
    scene.add(trunk, canopy);
  }
}

function hills(scene) {
  const geometry = new T.ConeGeometry(1, 1, 5);
  const surfaces = [material(0x698279), material(0x56746a)];
  const count = 20;
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count;
    const hill = new T.Mesh(geometry, surfaces[i % 2]);
    hill.position.set(159 * Math.sin(angle), 10, 131 * Math.cos(angle));
    hill.scale.set(37 + (i * 7) % 14, 28 + (i * 13) % 42, 29 + (i * 9) % 13);
    hill.rotation.y = i * 1.9;
    scene.add(hill);
  }
}

function depot(scene) {
  const slab = material(0x949078);
  const cream = material(0xc3ac82);
  const roof = material(0x626d63);
  const door = material(0x37544b);
  const metal = material(0xbcc5ac);
  const apron = material(0x505955);
  const bayStripe = material(0xe8bd5c);

  const padX = (SERVICE_PAD.minX + SERVICE_PAD.maxX) / 2;
  const padZ = (SERVICE_PAD.minZ + SERVICE_PAD.maxZ) / 2;
  const padWidth = SERVICE_PAD.maxX - SERVICE_PAD.minX;
  const padDepth = SERVICE_PAD.maxZ - SERVICE_PAD.minZ;
  block(scene, apron, padX, 0.035, padZ, padWidth, 0.07, padDepth);
  block(scene, bayStripe, DEPOT_BAY.x, 0.098, DEPOT_BAY.z - DEPOT_BAY.halfZ,
    DEPOT_BAY.halfX * 2, 0.035, 0.12);
  block(scene, bayStripe, DEPOT_BAY.x, 0.098, DEPOT_BAY.z + DEPOT_BAY.halfZ,
    DEPOT_BAY.halfX * 2, 0.035, 0.12);
  block(scene, bayStripe, DEPOT_BAY.x - DEPOT_BAY.halfX, 0.098, DEPOT_BAY.z,
    0.12, 0.035, DEPOT_BAY.halfZ * 2);
  block(scene, bayStripe, DEPOT_BAY.x + DEPOT_BAY.halfX, 0.098, DEPOT_BAY.z,
    0.12, 0.035, DEPOT_BAY.halfZ * 2);

  const bayCanvas = document.createElement('canvas');
  bayCanvas.width = 512;
  bayCanvas.height = 128;
  const bayContext = bayCanvas.getContext('2d');
  bayContext.fillStyle = '#f0c967';
  bayContext.font = 'bold 54px sans-serif';
  bayContext.textAlign = 'center';
  bayContext.textBaseline = 'middle';
  bayContext.fillText('DROP OFF BAY', 256, 64);
  const bayLabel = new T.Mesh(new T.PlaneGeometry(4.4, 0.88).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(bayCanvas), transparent: true, depthWrite: false }));
  bayLabel.position.set(DEPOT_BAY.x, 0.12, DEPOT_BAY.z + DEPOT_BAY.halfZ - 0.65);
  scene.add(bayLabel);

  block(scene, slab, 1, 0.025, 4, 34, 0.045, 21);
  block(scene, cream, 4, 1.8, 0, 12, 3.5, 7);
  block(scene, roof, 4, 3.64, 0, 12.65, 0.26, 7.65);
  for (const x of [1.1, 6.9]) {
    block(scene, door, x, 1.2, 3.51, 3.8, 2.4, 0.14);
    for (let i = 1; i <= 5; i++) block(scene, metal, x, i * 0.38, 3.59, 3.65, 0.04, 0.03);
  }
  for (const z of [-1.7, 2.5]) {
    const tank = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 3.6, 12), metal);
    tank.position.set(-10, 1.8, z);
    scene.add(tank);
  }

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 768;
  signCanvas.height = 256;
  const signContext = signCanvas.getContext('2d');
  signContext.fillStyle = '#193b36';
  signContext.fillRect(0, 0, 768, 256);
  signContext.strokeStyle = '#e8bd5c';
  signContext.lineWidth = 12;
  signContext.strokeRect(10, 10, 748, 236);
  signContext.fillStyle = '#f4e6c6';
  signContext.textAlign = 'center';
  signContext.textBaseline = 'middle';
  signContext.font = 'bold 72px sans-serif';
  signContext.fillText('PINE RIDGE', 384, 93);
  signContext.font = 'bold 54px sans-serif';
  signContext.fillText('RECOVERY', 384, 176);
  const sign = new T.Mesh(new T.PlaneGeometry(4.5, 1.5),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(signCanvas) }));
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(0.3, 2.75, 14.8);
  scene.add(sign);
  for (const z of [13.1, 16.5]) block(scene, metal, 0.3, 1.35, z, 0.16, 2.7, 0.16);
}

function signs(scene) {
  const post = material(0x8b8b75);
  const backing = material(0x233833);
  const yellow = material(0xf6c262);
  // Each board faces drivers approaching the next left-hand bend.
  const shoulder = ROAD_WIDTH / 2 + 2;
  for (const { x, z, nx, nz } of corners) {
    const sign = new T.Group();
    sign.position.set(x + nx * shoulder, 0, z + nz * shoulder);
    sign.rotation.y = Math.atan2(nz, -nx) + Math.PI;
    scene.add(sign);
    block(sign, post, 0, 0.83, 0, 0.12, 1.66, 0.12);
    block(sign, backing, 0, 1.62, 0, 1.04, 0.68, 0.11);
    for (const side of [-1, 1]) {
      block(sign, yellow, -0.04, 1.62 + side * 0.129, 0.065, 0.16, 0.39, 0.035).rotation.z = -side * 0.62;
    }
  }
}

export function buildWorld(scene) {
  hills(scene);
  ground(scene);
  road(scene);
  forest(scene);
  depot(scene);
  signs(scene);
}
