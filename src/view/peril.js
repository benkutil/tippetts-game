import * as T from 'three';
import {
  FORD_ROUTE, RIDGE, RIDGE_ROUTE, RIVER, TRAIL_HALF_WIDTH, riverCenter, terrainHeight,
} from '../game/peril-map.js';

const mat = (color, extra = {}) => new T.MeshLambertMaterial({ color, ...extra });

function ribbon(path, width, material, yOffset = 0.035) {
  const points = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const start = path[i - 1];
    const dx = path[i].x - start.x;
    const dz = path[i].z - start.z;
    const steps = Math.ceil(Math.hypot(dx, dz));
    for (let j = 1; j <= steps; j++) points.push({ x: start.x + dx * j / steps, z: start.z + dz * j / steps });
  }
  const positions = [];
  const indices = [];
  const columns = 9;
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(points.length - 1, i + 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const length = Math.hypot(dx, dz);
    for (let col = 0; col < columns; col++) {
      const offset = (col / (columns - 1) - 0.5) * width;
      const x = point.x - dz / length * offset;
      const z = point.z + dx / length * offset;
      positions.push(x, terrainHeight(x, z) + yOffset, z);
      if (i < points.length - 1 && col < columns - 1) {
        const a = i * columns + col;
        const b = a + columns;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, material);
}

function sign(scene, label, x, z, color) {
  const group = new T.Group();
  group.position.set(x, terrainHeight(x, z), z);
  const postMaterial = mat(0x493b2b);
  const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 1.8, 8), postMaterial);
  post.position.y = 0.9;
  group.add(post);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(3, 3, 506, 122);
  ctx.strokeStyle = '#fff2d4';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#fffdf2';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 65);
  const badge = new T.Sprite(new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas), depthWrite: false,
  }));
  badge.scale.set(3.5, 0.88, 1);
  badge.position.set(0, 2.05, 0);
  group.add(badge);
  scene.add(group);
}

function createRiver(group) {
  const positions = [];
  const indices = [];
  const segments = Math.ceil((RIVER.maxX - RIVER.minX) / 2);
  for (let i = 0; i <= segments; i++) {
    const x = RIVER.minX + (RIVER.maxX - RIVER.minX) * i / segments;
    const center = riverCenter(x);
    const y = Math.max(terrainHeight(x, center - RIVER.halfWidth), terrainHeight(x, center + RIVER.halfWidth)) + 0.045;
    positions.push(x, y, center - RIVER.halfWidth, x, y, center + RIVER.halfWidth);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry, mat(0x267f91, { transparent: true, opacity: 0.86, side: T.DoubleSide })));

  const fordPoints = [
    { x: RIVER.fordX, z: riverCenter(RIVER.fordX) - RIVER.halfWidth },
    { x: RIVER.fordX, z: riverCenter(RIVER.fordX) + RIVER.halfWidth },
  ];
  group.add(ribbon(fordPoints, RIVER.fordHalfWidth * 2, mat(0xc5e5c9, { side: T.DoubleSide }), 0.09));

  const currentMat = mat(0xa4e7e4, { emissive: 0x285451 });
  for (let x = RIVER.minX + 5; x < RIVER.maxX - 2; x += 8) {
    if (Math.abs(x - RIVER.fordX) <= RIVER.fordHalfWidth + 1) continue;
    const z = riverCenter(x);
    const streak = new T.Mesh(new T.BoxGeometry(1.25, 0.045, 0.12), currentMat);
    streak.position.set(x, 0.08, z);
    group.add(streak);
    const arrow = new T.Mesh(new T.ConeGeometry(0.2, 0.55, 4), currentMat);
    arrow.rotation.z = -Math.PI / 2;
    arrow.position.set(x + 0.75, 0.08, z);
    group.add(arrow);
  }

  const postMaterial = mat(0x39e0d4, { emissive: 0x0b827a });
  for (const side of [-1, 1]) {
    for (const zOffset of [-RIVER.halfWidth - 0.35, RIVER.halfWidth + 0.35]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.25, 8), postMaterial);
      const x = RIVER.fordX + side * RIVER.fordHalfWidth;
      post.position.set(x, terrainHeight(x, riverCenter(x) + zOffset) + 0.63, riverCenter(x) + zOffset);
      group.add(post);
    }
  }
}

function createRidge(group) {
  const nx = 30;
  const nz = 24;
  const positions = [];
  const indices = [];
  const colors = [];
  const loam = new T.Color(0x80613e);
  const gravel = new T.Color(0xb09a70);
  const color = new T.Color();
  for (let iz = 0; iz <= nz; iz++) {
    const z = RIDGE.minZ + (RIDGE.maxZ - RIDGE.minZ) * iz / nz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = RIDGE.x - RIDGE.halfWidth + 2 * RIDGE.halfWidth * ix / nx;
      positions.push(x, terrainHeight(x, z) + 0.045, z);
      color.copy(loam).lerp(gravel, 0.25 + 0.18 * Math.sin(x * 0.6 + z * 0.27));
      colors.push(color.r, color.g, color.b);
      if (ix < nx && iz < nz) {
        const a = iz * (nx + 1) + ix;
        const b = a + nx + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry, mat(0xffffff, { vertexColors: true, side: T.DoubleSide })));
}

export function buildPeril(scene) {
  let preview, forestCover, lastActive;
  return function drawPeril(state) {
    const active = state.campaign.preview === 'peril';
    if (active === lastActive) return;
    lastActive = active;
    if (!preview) {
      if (!active) return;
      preview = new T.Group();
      forestCover = scene.children.filter(child => child.userData.perilCover);
      scene.add(preview);
      createRiver(preview);
      createRidge(preview);
      preview.add(ribbon(FORD_ROUTE, TRAIL_HALF_WIDTH * 2, mat(0xbca16e, { side: T.DoubleSide }), 0.075));
      preview.add(ribbon(RIDGE_ROUTE, TRAIL_HALF_WIDTH * 2, mat(0x947351, { side: T.DoubleSide }), 0.075));
      sign(preview, 'SHALLOW FORD', RIVER.fordX - RIVER.fordHalfWidth - 1.2, riverCenter(RIVER.fordX), '#176e70');
      sign(preview, 'RIDGE CLIMB', RIDGE.x, RIDGE.maxZ + 1.5, '#704d30');
    }
    preview.visible = active;
    for (const trees of forestCover) trees.visible = !active;
  };
}
