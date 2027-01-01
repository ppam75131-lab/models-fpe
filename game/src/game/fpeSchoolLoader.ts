import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildNavGrid, type SchoolNavGrid } from './navGrid';
import { buildWestLockerRooms } from './westLockerRooms';

export { buildNavGrid, type SchoolNavGrid };

export interface AnimatedDoorRef {
  pivot: THREE.Group;
  cx: number;
  cz: number;
  doorCx: number;
  doorCz: number;
  xWide: boolean;
  hingeAtMax: boolean;
  halfSpan: number;
  angle: number;
  targetAngle: number;
  wasOpen: boolean;
}

export interface LockerSpriteTextures {
  hand: THREE.CanvasTexture;
  handE: THREE.CanvasTexture;
  handSpace: THREE.CanvasTexture;
  handEnter: THREE.CanvasTexture;
  handPad: THREE.CanvasTexture;
}

export interface SchoolLockerSpot {
  id: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  facingYaw: number;
  slotW: number;
  height: number;
  peekEyeY: number;
  doorFrontF: number;
  insideX: number;
  insideZ: number;
  standX: number;
  standZ: number;
  doorPivot: THREE.Group;
  hingeSign: number;
  openSign: number;
  openAngle: number;
  doorAngle: number;
  targetDoorAngle: number;
  keepOpenTimer: number;
  wasDoorOpen: boolean;
  borderMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  borderMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  promptSprite: THREE.Sprite;
  promptMat: THREE.SpriteMaterial;
  baseSpriteY: number;
  lastBorderHex: number;
}

export interface SchoolCeilingLamp {
  id: string;
  x: number;
  y: number;
  z: number;
  sx: number;
  sz: number;
  isTall: boolean;
  panelMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
}

function ensureGeometryNormals(geo: THREE.BufferGeometry): void {
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
}

const HIDDEN_MARKER_NODES = new Set([
  'artroom',
  'caferoom',
  'claireroom',
  'col_claireroom',
  'col_deadtrees',
  'col_death',
  'col_flowers',
  'closetroom',
  'generaterroom',
  'gymroom',
  'helpdeskroom',
  'historyroom',
  'languageroom',
  'libraryroom',
  'lockerrooms',
  'mathroom',
  'musicroom',
  'nurseroom',
  'poolroom',
  'principalroom',
  'restrooms',
  'scienceroom',
  'stairroom',
  'techroom',
  'toyroom',
  'scenecollection',
  'scene collection',
  'scene_collection',
]);

function extractAnimatedDoors(
  root: THREE.Object3D,
  disposableGeos: THREE.BufferGeometry[],
): AnimatedDoorRef[] {
  root.updateMatrixWorld(true);

  const doorMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    // GLTFLoader names a multi-primitive mesh group `col_doors` and children `col_doors_1`..`col_doors_9`
    const nm = (obj.name || '').toLowerCase();
    const pnm = (obj.parent?.name || '').toLowerCase();
    if (obj instanceof THREE.Mesh && (nm === 'col_doors' || nm.startsWith('col_doors_') || pnm === 'col_doors')) {
      doorMeshes.push(obj);
    }
  });
  if (doorMeshes.length === 0) return [];

  // Union-Find on quantized world coordinates across all col_doors material primitives
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    if (!parent.has(k)) parent.set(k, k);
    let cur = k;
    while (parent.get(cur) !== cur) {
      const next = parent.get(parent.get(cur)!)!;
      parent.set(cur, next);
      cur = next;
    }
    return cur;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const qKey = (x: number, y: number, z: number): string =>
    `${Math.round(x * 10)},${Math.round(y * 10)},${Math.round(z * 10)}`;

  interface TriRecord {
    meshIdx: number;
    t0: number;
    t1: number;
    t2: number;
    k0: string;
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
    n0?: [number, number, number];
    n1?: [number, number, number];
    n2?: [number, number, number];
    uv0?: [number, number];
    uv1?: [number, number];
    uv2?: [number, number];
  }

  const allTris: TriRecord[] = [];
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  doorMeshes.forEach((mesh, meshIdx) => {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const posAttr = geo.getAttribute('position');
    if (!posAttr) return;
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const index = geo.getIndex();
    const mw = mesh.matrixWorld;
    normalMat.getNormalMatrix(mw);

    const triCount = Math.floor((index ? index.count : posAttr.count) / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      tmpV.fromBufferAttribute(posAttr, i0).applyMatrix4(mw);
      const p0: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];
      tmpV.fromBufferAttribute(posAttr, i1).applyMatrix4(mw);
      const p1: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];
      tmpV.fromBufferAttribute(posAttr, i2).applyMatrix4(mw);
      const p2: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];

      const k0 = qKey(p0[0], p0[1], p0[2]);
      const k1 = qKey(p1[0], p1[1], p1[2]);
      const k2 = qKey(p2[0], p2[1], p2[2]);
      union(k0, k1);
      union(k1, k2);

      const rec: TriRecord = { meshIdx, t0: i0, t1: i1, t2: i2, k0, p0, p1, p2 };
      if (normAttr) {
        tmpN.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat).normalize();
        rec.n0 = [tmpN.x, tmpN.y, tmpN.z];
        tmpN.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat).normalize();
        rec.n1 = [tmpN.x, tmpN.y, tmpN.z];
        tmpN.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat).normalize();
        rec.n2 = [tmpN.x, tmpN.y, tmpN.z];
      }
      if (uvAttr) {
        rec.uv0 = [uvAttr.getX(i0), uvAttr.getY(i0)];
        rec.uv1 = [uvAttr.getX(i1), uvAttr.getY(i1)];
        rec.uv2 = [uvAttr.getX(i2), uvAttr.getY(i2)];
      }
      allTris.push(rec);
    }
  });

  interface CompInfo {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    tris: TriRecord[];
  }
  const comps = new Map<string, CompInfo>();
  for (const tr of allTris) {
    const r = find(tr.k0);
    let c = comps.get(r);
    if (!c) {
      c = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity, tris: [] };
      comps.set(r, c);
    }
    c.tris.push(tr);
    for (const pt of [tr.p0, tr.p1, tr.p2]) {
      if (pt[0] < c.minX) c.minX = pt[0];
      if (pt[0] > c.maxX) c.maxX = pt[0];
      if (pt[1] < c.minY) c.minY = pt[1];
      if (pt[1] > c.maxY) c.maxY = pt[1];
      if (pt[2] < c.minZ) c.minZ = pt[2];
      if (pt[2] > c.maxZ) c.maxZ = pt[2];
    }
  }

  const doorsGroup = new THREE.Group();
  doorsGroup.name = 'AnimatedDoorsGroup';
  const animatedDoors: AnimatedDoorRef[] = [];
  interface DoorLeafBucket {
    hingeX: number;
    hingeZ: number;
    cx: number;
    cz: number;
    doorCx: number;
    doorCz: number;
    xWide: boolean;
    hingeAtMax: boolean;
    halfSpan: number;
    tris: TriRecord[];
  }

  const allLeafBuckets: DoorLeafBucket[] = [];
  const smallGroundComps: CompInfo[] = [];
  const staticRemainByMesh: TriRecord[][] = doorMeshes.map(() => []);

  const buildSubMeshGeo = (tris: TriRecord[], ox: number, oy: number, oz: number): THREE.BufferGeometry => {
    const n = tris.length * 3;
    const pos = new Float32Array(n * 3);
    const hasN = tris.some((t) => t.n0 !== undefined);
    const hasUV = tris.some((t) => t.uv0 !== undefined);
    const norm = hasN ? new Float32Array(n * 3) : null;
    const uv = hasUV ? new Float32Array(n * 2) : null;

    let vi = 0;
    for (const tr of tris) {
      const pts = [tr.p0, tr.p1, tr.p2];
      const ns = [tr.n0, tr.n1, tr.n2];
      const uvs = [tr.uv0, tr.uv1, tr.uv2];
      for (let k = 0; k < 3; k++) {
        pos[vi * 3] = pts[k][0] - ox;
        pos[vi * 3 + 1] = pts[k][1] - oy;
        pos[vi * 3 + 2] = pts[k][2] - oz;
        if (norm && ns[k]) {
          norm[vi * 3] = ns[k]![0];
          norm[vi * 3 + 1] = ns[k]![1];
          norm[vi * 3 + 2] = ns[k]![2];
        }
        if (uv && uvs[k]) {
          uv[vi * 2] = uvs[k]![0];
          uv[vi * 2 + 1] = uvs[k]![1];
        }
        vi++;
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (norm) g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    ensureGeometryNormals(g);
    disposableGeos.push(g);
    return g;
  };

  for (const c of comps.values()) {
    const sx = c.maxX - c.minX;
    const sy = c.maxY - c.minY;
    const sz = c.maxZ - c.minZ;

    if (c.minY >= 2.2) {
      // Upper-floor doors stay static
      for (const tr of c.tris) {
        staticRemainByMesh[tr.meshIdx].push(tr);
      }
      continue;
    }

    if (sy <= 1.2) {
      // Ground-floor door handles (separate mesh components) -> attach to nearest leaf below
      smallGroundComps.push(c);
      continue;
    }

    const xWide = sx > sz;
    const span = Math.max(sx, sz);
    const doorCx = (c.minX + c.maxX) * 0.5;
    const doorCz = (c.minZ + c.maxZ) * 0.5;

    if (span >= 2.2) {
      // Double door: split cleanly at exact center seam into two independent leaves
      const mid = xWide ? doorCx : doorCz;
      const trisA: TriRecord[] = [];
      const trisB: TriRecord[] = [];
      for (const tr of c.tris) {
        const avg = xWide
          ? (tr.p0[0] + tr.p1[0] + tr.p2[0]) / 3
          : (tr.p0[2] + tr.p1[2] + tr.p2[2]) / 3;
        if (avg < mid) trisA.push(tr);
        else trisB.push(tr);
      }

      if (trisA.length > 0) {
        allLeafBuckets.push({
          hingeX: xWide ? c.minX : doorCx,
          hingeZ: xWide ? doorCz : c.minZ,
          cx: xWide ? (c.minX + mid) * 0.5 : doorCx,
          cz: xWide ? doorCz : (c.minZ + mid) * 0.5,
          doorCx,
          doorCz,
          xWide,
          hingeAtMax: false,
          halfSpan: span * 0.5,
          tris: trisA,
        });
      }
      if (trisB.length > 0) {
        allLeafBuckets.push({
          hingeX: xWide ? c.maxX : doorCx,
          hingeZ: xWide ? doorCz : c.maxZ,
          cx: xWide ? (mid + c.maxX) * 0.5 : doorCx,
          cz: xWide ? doorCz : (mid + c.maxZ) * 0.5,
          doorCx,
          doorCz,
          xWide,
          hingeAtMax: true,
          halfSpan: span * 0.5,
          tris: trisB,
        });
      }
    } else {
      // Single door leaf
      allLeafBuckets.push({
        hingeX: xWide ? c.minX : doorCx,
        hingeZ: xWide ? doorCz : c.minZ,
        cx: doorCx,
        cz: doorCz,
        doorCx,
        doorCz,
        xWide,
        hingeAtMax: false,
        halfSpan: span * 0.5,
        tris: [...c.tris],
      });
    }
  }

  // Attach every ground-floor door handle to the exact leaf pivot on its side of the center seam
  for (const h of smallGroundComps) {
    const hx = (h.minX + h.maxX) * 0.5;
    const hz = (h.minZ + h.maxZ) * 0.5;
    let bestLeaf: DoorLeafBucket | null = null;
    let bestDist = Infinity;
    for (const leaf of allLeafBuckets) {
      // Measure distance to leaf center AND prefer matching side along the door's seam
      const d = Math.hypot(hx - leaf.cx, hz - leaf.cz);
      if (d < bestDist) {
        bestDist = d;
        bestLeaf = leaf;
      }
    }
    if (bestLeaf && bestDist < 1.8) {
      for (const tr of h.tris) {
        bestLeaf.tris.push(tr);
      }
    } else {
      for (const tr of h.tris) {
        staticRemainByMesh[tr.meshIdx].push(tr);
      }
    }
  }

  // Build hinged pivots for every door leaf (including its attached handles)
  for (const leaf of allLeafBuckets) {
    const pivot = new THREE.Group();
    pivot.position.set(leaf.hingeX, 0, leaf.hingeZ);

    const byMat = new Map<number, TriRecord[]>();
    for (const tr of leaf.tris) {
      let arr = byMat.get(tr.meshIdx);
      if (!arr) {
        arr = [];
        byMat.set(tr.meshIdx, arr);
      }
      arr.push(tr);
    }

    for (const [meshIdx, tris] of byMat.entries()) {
      const geo = buildSubMeshGeo(tris, leaf.hingeX, 0, leaf.hingeZ);
      const srcMesh = doorMeshes[meshIdx];
      const m = new THREE.Mesh(geo, srcMesh.material);
      m.frustumCulled = true;
      m.castShadow = false;
      m.receiveShadow = false;
      pivot.add(m);
    }

    doorsGroup.add(pivot);
    animatedDoors.push({
      pivot,
      cx: leaf.cx,
      cz: leaf.cz,
      doorCx: leaf.doorCx,
      doorCz: leaf.doorCz,
      xWide: leaf.xWide,
      hingeAtMax: leaf.hingeAtMax,
      halfSpan: leaf.halfSpan,
      angle: 0,
      targetAngle: 0,
      wasOpen: false,
    });
  }

  // Replace original static col_doors meshes with remainder (2nd-floor) geometry so no ghost duplicates exist
  doorMeshes.forEach((mesh, meshIdx) => {
    const remain = staticRemainByMesh[meshIdx];
    if (remain.length === 0) {
      mesh.visible = false;
    } else {
      const geo = buildSubMeshGeo(remain, 0, 0, 0);
      const remMesh = new THREE.Mesh(geo, mesh.material);
      remMesh.frustumCulled = true;
      doorsGroup.add(remMesh);
      mesh.visible = false;
    }
  });

  root.add(doorsGroup);
  return animatedDoors;
}

// Draw a crisp paper-ink FPE reaching hand icon + optional floating keycap badge
function makeLockerSpriteTexture(
  keyLabel: string | null,
  isGamepad: boolean,
  disposableTexs: THREE.Texture[],
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = keyLabel ? 104 : 128;

  // Soft outer glow halo so sprite pops cleanly over blue locker metal
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 94);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
  grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.fill();

  // Cartoon gloved reaching/grabbing hand in crisp FPE ink style
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Hand silhouette (palm + 4 fingers + thumb)
  ctx.beginPath();
  // Wrist base
  ctx.moveTo(-22, 42);
  ctx.lineTo(-24, 18);
  // Thumb out to left
  ctx.lineTo(-42, 4);
  ctx.quadraticCurveTo(-50, -10, -34, -14);
  ctx.lineTo(-22, -4);
  // Index finger
  ctx.lineTo(-22, -42);
  ctx.quadraticCurveTo(-22, -52, -11, -52);
  ctx.quadraticCurveTo(0, -52, 0, -40);
  ctx.lineTo(0, -16);
  // Middle finger
  ctx.lineTo(2, -48);
  ctx.quadraticCurveTo(2, -58, 13, -58);
  ctx.quadraticCurveTo(24, -58, 24, -46);
  ctx.lineTo(24, -14);
  // Ring finger
  ctx.lineTo(25, -40);
  ctx.quadraticCurveTo(25, -50, 35, -50);
  ctx.quadraticCurveTo(45, -50, 45, -38);
  ctx.lineTo(43, 6);
  // Right palm & cuff
  ctx.quadraticCurveTo(40, 28, 22, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle ink knuckle lines
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-1, -18);
  ctx.lineTo(-1, -6);
  ctx.moveTo(23, -16);
  ctx.lineTo(23, -4);
  ctx.stroke();

  // Paper cuff strip at wrist
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(-27, 34, 54, 16, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Keycap / Gamepad button badge hovering right below the hand
  if (keyLabel) {
    ctx.save();
    const by = 196;
    if (isGamepad) {
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, by, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 38px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(keyLabel, cx, by + 2);
    } else {
      const bw = keyLabel.length > 1 ? 116 : 74;
      const bh = 66;
      // Thick ink drop shadow
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2 + 4, by - bh / 2 + 6, bw, bh, 14);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, by - bh / 2, bw, bh, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = keyLabel.length > 1
        ? '900 30px system-ui, -apple-system, sans-serif'
        : '900 40px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(keyLabel, cx, by + 2);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function extractSchoolLockers(
  root: THREE.Object3D,
  navGrid: SchoolNavGrid,
  disposableGeos: THREE.BufferGeometry[],
  disposableMats: THREE.Material[],
  disposableTexs: THREE.Texture[],
): { spots: SchoolLockerSpot[]; spriteTexs: LockerSpriteTextures } {
  root.updateMatrixWorld(true);

  const spriteTexs: LockerSpriteTextures = {
    hand: makeLockerSpriteTexture(null, false, disposableTexs),
    handE: makeLockerSpriteTexture('E', false, disposableTexs),
    handSpace: makeLockerSpriteTexture('SPC', false, disposableTexs),
    handEnter: makeLockerSpriteTexture('ENT', false, disposableTexs),
    handPad: makeLockerSpriteTexture('A', true, disposableTexs),
  };

  const lockerMeshes: Array<{ mesh: THREE.Mesh; matName: string }> = [];
  root.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    const pnm = (obj.parent?.name || '').toLowerCase();
    if (
      obj instanceof THREE.Mesh &&
      (nm === 'col_lockers' || nm.startsWith('col_lockers_') || pnm === 'col_lockers')
    ) {
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      lockerMeshes.push({ mesh: obj, matName: mat?.name || '' });
    }
  });
  if (lockerMeshes.length === 0) return { spots: [], spriteTexs };

  const parent = new Map<string, string>();
  const find = (k: string): string => {
    if (!parent.has(k)) parent.set(k, k);
    let cur = k;
    while (parent.get(cur) !== cur) {
      const next = parent.get(parent.get(cur)!)!;
      parent.set(cur, next);
      cur = next;
    }
    return cur;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const qKey = (x: number, y: number, z: number): string =>
    `${Math.round(x * 10)},${Math.round(y * 10)},${Math.round(z * 10)}`;

  interface LockerTriRecord {
    meshIdx: number;
    matName: string;
    k0: string;
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
    n0?: [number, number, number];
    n1?: [number, number, number];
    n2?: [number, number, number];
    uv0?: [number, number];
    uv1?: [number, number];
    uv2?: [number, number];
  }

  interface LockerComp {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    mats: Set<string>;
  }
  const comps = new Map<string, LockerComp>();
  const allTris: LockerTriRecord[] = [];
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  lockerMeshes.forEach(({ mesh, matName }, meshIdx) => {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute('position');
    if (!pos) return;
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const idx = geo.getIndex();
    const mw = mesh.matrixWorld;
    const flipWinding = mw.determinant() < 0;
    if (normAttr) normalMat.getNormalMatrix(mw);
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3);

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + (flipWinding ? 2 : 1)) : t * 3 + (flipWinding ? 2 : 1);
      const i2 = idx ? idx.getX(t * 3 + (flipWinding ? 1 : 2)) : t * 3 + (flipWinding ? 1 : 2);

      tmpV.fromBufferAttribute(pos, i0).applyMatrix4(mw);
      const p0: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];
      tmpV.fromBufferAttribute(pos, i1).applyMatrix4(mw);
      const p1: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];
      tmpV.fromBufferAttribute(pos, i2).applyMatrix4(mw);
      const p2: [number, number, number] = [tmpV.x, tmpV.y, tmpV.z];

      const k0 = qKey(p0[0], p0[1], p0[2]);
      const k1 = qKey(p1[0], p1[1], p1[2]);
      const k2 = qKey(p2[0], p2[1], p2[2]);
      union(k0, k1);
      union(k1, k2);

      const rec: LockerTriRecord = { meshIdx, matName, k0, p0, p1, p2 };
      if (normAttr) {
        tmpN.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat).normalize();
        rec.n0 = [tmpN.x, tmpN.y, tmpN.z];
        tmpN.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat).normalize();
        rec.n1 = [tmpN.x, tmpN.y, tmpN.z];
        tmpN.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat).normalize();
        rec.n2 = [tmpN.x, tmpN.y, tmpN.z];
      }
      if (uvAttr) {
        rec.uv0 = [uvAttr.getX(i0), uvAttr.getY(i0)];
        rec.uv1 = [uvAttr.getX(i1), uvAttr.getY(i1)];
        rec.uv2 = [uvAttr.getX(i2), uvAttr.getY(i2)];
      }
      allTris.push(rec);

      const r = find(k0);
      let c = comps.get(r);
      if (!c) {
        c = {
          minX: Infinity,
          maxX: -Infinity,
          minY: Infinity,
          maxY: -Infinity,
          minZ: Infinity,
          maxZ: -Infinity,
          mats: new Set(),
        };
        comps.set(r, c);
      }
      c.mats.add(matName);
      for (const pt of [p0, p1, p2]) {
        if (pt[0] < c.minX) c.minX = pt[0];
        if (pt[0] > c.maxX) c.maxX = pt[0];
        if (pt[1] < c.minY) c.minY = pt[1];
        if (pt[1] > c.maxY) c.maxY = pt[1];
        if (pt[2] < c.minZ) c.minZ = pt[2];
        if (pt[2] > c.maxZ) c.maxZ = pt[2];
      }
    }
  });

  // Re-merge bounding boxes whose Union-Find roots coalesced after triangle insertion
  const mergedComps = new Map<string, LockerComp>();
  for (const [k, c] of comps.entries()) {
    const r = find(k);
    const dst = mergedComps.get(r);
    if (!dst) {
      mergedComps.set(r, { ...c, mats: new Set(c.mats) });
    } else {
      dst.minX = Math.min(dst.minX, c.minX);
      dst.maxX = Math.max(dst.maxX, c.maxX);
      dst.minY = Math.min(dst.minY, c.minY);
      dst.maxY = Math.max(dst.maxY, c.maxY);
      dst.minZ = Math.min(dst.minZ, c.minZ);
      dst.maxZ = Math.max(dst.maxZ, c.maxZ);
      c.mats.forEach((m) => dst.mats.add(m));
    }
  }

  interface Piece extends LockerComp {
    xWide: boolean;
  }
  const pieces: Piece[] = [];
  const handles: Array<{ hx: number; hz: number }> = [];

  for (const c of mergedComps.values()) {
    if (c.minY >= 2.2) continue;
    const sx = c.maxX - c.minX;
    const sy = c.maxY - c.minY;
    const sz = c.maxZ - c.minZ;
    if (sy >= 1.8 && Math.min(sx, sz) <= 0.85 && Math.max(sx, sz) >= 0.5) {
      pieces.push({ ...c, xWide: sx > sz });
    } else if (sy > 0.1 && sy < 0.7 && c.mats.has('paperGrey')) {
      handles.push({ hx: (c.minX + c.maxX) * 0.5, hz: (c.minZ + c.maxZ) * 0.5 });
    }
  }

  // Merge touching co-linear split pieces along the same wall (so 5-locker banks are always unified)
  pieces.sort(
    (a, b) =>
      Math.max(b.maxX - b.minX, b.maxZ - b.minZ) - Math.max(a.maxX - a.minX, a.maxZ - a.minZ),
  );
  const banksRaw: Piece[] = [];
  const used = new Array<boolean>(pieces.length).fill(false);
  for (let i = 0; i < pieces.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const g: Piece = { ...pieces[i] };
    let changed = true;
    while (changed) {
      changed = false;
      for (let j = 0; j < pieces.length; j++) {
        if (used[j]) continue;
        const p = pieces[j];
        const dAlign = g.xWide
          ? Math.abs((g.minZ + g.maxZ) * 0.5 - (p.minZ + p.maxZ) * 0.5)
          : Math.abs((g.minX + g.maxX) * 0.5 - (p.minX + p.maxX) * 0.5);
        const gap = g.xWide
          ? Math.max(g.minX - p.maxX, p.minX - g.maxX)
          : Math.max(g.minZ - p.maxZ, p.minZ - g.maxZ);
        const pDepthAlongG = g.xWide ? p.maxZ - p.minZ : p.maxX - p.minX;
        if (dAlign < 0.22 && pDepthAlongG <= 0.85 && gap < 0.25) {
          g.minX = Math.min(g.minX, p.minX);
          g.maxX = Math.max(g.maxX, p.maxX);
          g.minZ = Math.min(g.minZ, p.minZ);
          g.maxZ = Math.max(g.maxZ, p.maxZ);
          g.minY = Math.min(g.minY, p.minY);
          g.maxY = Math.max(g.maxY, p.maxY);
          g.xWide = g.maxX - g.minX > g.maxZ - g.minZ;
          used[j] = true;
          changed = true;
        }
      }
    }
    if (Math.max(g.maxX - g.minX, g.maxZ - g.minZ) >= 2.0) {
      banksRaw.push(g);
    }
  }

  const lockersGroup = new THREE.Group();
  lockersGroup.name = 'SchoolLockerHighlightsGroup';
  const spots: SchoolLockerSpot[] = [];

  const barThickness = 0.036;
  const fillGeo = new THREE.PlaneGeometry(1, 1);
  disposableGeos.push(fillGeo);

  const buildLockerBorderGeo = (w: number, h: number, t: number): THREE.BufferGeometry => {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const innerTop = hh - t;
    const innerBot = -hh + t;
    const innerLeft = -hw + t;
    const innerRight = hw - t;
    const positions = new Float32Array([
      -hw, hh, 0, hw, hh, 0, hw, innerTop, 0, -hw, innerTop, 0,
      -hw, innerBot, 0, hw, innerBot, 0, hw, -hh, 0, -hw, -hh, 0,
      -hw, innerTop, 0, innerLeft, innerTop, 0, innerLeft, innerBot, 0, -hw, innerBot, 0,
      innerRight, innerTop, 0, hw, innerTop, 0, hw, innerBot, 0, innerRight, innerBot, 0,
    ]);
    const indices = [
      0, 2, 1, 0, 3, 2,
      4, 6, 5, 4, 7, 6,
      8, 10, 9, 8, 11, 10,
      12, 14, 13, 12, 15, 14,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };

  const buildLockerSubGeo = (
    tris: LockerTriRecord[],
    ox: number,
    oy: number,
    oz: number,
  ): THREE.BufferGeometry => {
    const n = tris.length * 3;
    const pos = new Float32Array(n * 3);
    const hasN = tris.some((t) => t.n0 !== undefined);
    const hasUV = tris.some((t) => t.uv0 !== undefined);
    const norm = hasN ? new Float32Array(n * 3) : null;
    const uv = hasUV ? new Float32Array(n * 2) : null;

    let vi = 0;
    for (const tr of tris) {
      const pts = [tr.p0, tr.p1, tr.p2];
      const ns = [tr.n0, tr.n1, tr.n2];
      const uvs = [tr.uv0, tr.uv1, tr.uv2];
      for (let k = 0; k < 3; k++) {
        pos[vi * 3] = pts[k][0] - ox;
        pos[vi * 3 + 1] = pts[k][1] - oy;
        pos[vi * 3 + 2] = pts[k][2] - oz;
        if (norm && ns[k]) {
          norm[vi * 3] = ns[k]![0];
          norm[vi * 3 + 1] = ns[k]![1];
          norm[vi * 3 + 2] = ns[k]![2];
        }
        if (uv && uvs[k]) {
          uv[vi * 2] = uvs[k]![0];
          uv[vi * 2 + 1] = uvs[k]![1];
        }
        vi++;
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (norm) g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    ensureGeometryNormals(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    disposableGeos.push(g);
    return g;
  };

  interface BankSlotSpec {
    bankIdx: number;
    b: Piece;
    sy: number;
    depth: number;
    slotW: number;
    lx: number;
    lz: number;
    doorX: number;
    doorZ: number;
    nx: number;
    nz: number;
    tx: number;
    tz: number;
    facingYaw: number;
    tris: LockerTriRecord[];
    handleLatSum: number;
    handleLatCount: number;
    doorFrontF: number;
  }

  const slotSpecs: BankSlotSpec[] = banksRaw.map((b, i) => {
    const sx = b.maxX - b.minX;
    const sz = b.maxZ - b.minZ;
    const sy = b.maxY - b.minY;
    const xWide = sx > sz;
    const span = Math.max(sx, sz);
    const depth = Math.min(sx, sz);
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;

    let sumSide = 0;
    for (const h of handles) {
      if (
        h.hx >= b.minX - 0.15 &&
        h.hx <= b.maxX + 0.15 &&
        h.hz >= b.minZ - 0.15 &&
        h.hz <= b.maxZ + 0.15
      ) {
        sumSide += xWide ? h.hz - cz : h.hx - cx;
      }
    }
    const sign = sumSide >= 0 ? 1 : -1;
    const nx = xWide ? 0 : sign;
    const nz = xWide ? sign : 0;
    const tx = -nz;
    const tz = nx;
    const facingYaw = Math.atan2(nx, nz);

    const inset = 0.08;
    const sMinX = nx > 0 ? b.minX : b.minX + inset;
    const sMaxX = nx < 0 ? b.maxX : b.maxX - inset;
    const sMinZ = nz > 0 ? b.minZ : b.minZ + inset;
    const sMaxZ = nz < 0 ? b.maxZ : b.maxZ - inset;
    if (sMaxX > sMinX && sMaxZ > sMinZ) {
      navGrid.markSolidRect(sMinX, sMaxX, sMinZ, sMaxZ);
    }

    const slotCount = Math.max(1, Math.round(span / 0.676));
    const slotW = span / slotCount;
    const slotIdx =
      slotCount >= 3 ? 1 + (i % Math.max(1, slotCount - 2)) : Math.floor(slotCount / 2);
    const offset = -span * 0.5 + (slotIdx + 0.5) * slotW;
    const lx = xWide ? cx + offset : cx;
    const lz = xWide ? cz : cz + offset;
    const doorX = lx + nx * (depth * 0.5);
    const doorZ = lz + nz * (depth * 0.5);

    return {
      bankIdx: i,
      b,
      sy,
      depth,
      slotW,
      lx,
      lz,
      doorX,
      doorZ,
      nx,
      nz,
      tx,
      tz,
      facingYaw,
      tris: [],
      handleLatSum: 0,
      handleLatCount: 0,
      doorFrontF: -0.021,
    };
  });

  // Spatial bucketing: extract ONLY the front door leaf (+ handle + outline) of each interactive locker
  // while leaving all hollow cabinet walls & non-interactive locker banks static!
  const staticRemainByMesh: LockerTriRecord[][] = lockerMeshes.map(() => []);
  for (const tr of allTris) {
    const tcx = (tr.p0[0] + tr.p1[0] + tr.p2[0]) / 3;
    const tcy = (tr.p0[1] + tr.p1[1] + tr.p2[1]) / 3;
    const tcz = (tr.p0[2] + tr.p1[2] + tr.p2[2]) / 3;

    let matchedSpec: BankSlotSpec | null = null;
    for (const sp of slotSpecs) {
      if (tcy < sp.b.minY - 0.05 || tcy > sp.b.maxY + 0.05) continue;
      const dx = tcx - sp.doorX;
      const dz = tcz - sp.doorZ;
      const lat = dx * sp.tx + dz * sp.tz;
      if (Math.abs(lat) > sp.slotW * 0.495) continue;

      const f0 = (tr.p0[0] - sp.doorX) * sp.nx + (tr.p0[2] - sp.doorZ) * sp.nz;
      const f1 = (tr.p1[0] - sp.doorX) * sp.nx + (tr.p1[2] - sp.doorZ) * sp.nz;
      const f2 = (tr.p2[0] - sp.doorX) * sp.nx + (tr.p2[2] - sp.doorZ) * sp.nz;
      const minF = Math.min(f0, f1, f2);
      const maxF = Math.max(f0, f1, f2);
      if (maxF > 0.08 || minF < -sp.depth - 0.04) continue;

      const matLower = tr.matName.toLowerCase();
      let isDoor = false;
      if (matLower === 'papergrey') {
        isDoor = minF >= -0.06;
        if (isDoor) {
          sp.handleLatSum += lat;
          sp.handleLatCount++;
        }
      } else if (matLower.includes('outline')) {
        isDoor = minF >= -0.105 && maxF >= -0.082;
      } else {
        isDoor = minF >= -0.092;
        if (isDoor && maxF > sp.doorFrontF) {
          sp.doorFrontF = Math.min(0.01, maxF);
        }
      }
      if (isDoor) {
        matchedSpec = sp;
      }
      break;
    }

    if (matchedSpec) {
      matchedSpec.tris.push(tr);
    } else {
      staticRemainByMesh[tr.meshIdx].push(tr);
    }
  }

  // Rebuild static col_lockers meshes in WORLD space under root (NOT mesh.parent, which carries the glTF 42.67x scale!)
  const staticLockersGroup = new THREE.Group();
  staticLockersGroup.name = 'StaticSchoolLockersGroup';
  lockerMeshes.forEach(({ mesh }, meshIdx) => {
    const remain = staticRemainByMesh[meshIdx];
    if (remain.length > 0) {
      const geo = buildLockerSubGeo(remain, 0, 0, 0);
      const remMesh = new THREE.Mesh(geo, mesh.material);
      remMesh.frustumCulled = true;
      remMesh.castShadow = false;
      remMesh.receiveShadow = false;
      staticLockersGroup.add(remMesh);
    }
    mesh.visible = false;
  });
  root.add(staticLockersGroup);

  // Merge recessed dark interior cabinet liners for all 40 lockers into 1 single draw call
  const innerPos: number[] = [];
  const innerIdx: number[] = [];
  let innerVertCount = 0;

  const sharedInkOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x1e2638,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  disposableMats.push(sharedInkOutlineMat);

  for (const sp of slotSpecs) {
    const { bankIdx, b, sy, depth, slotW, doorX, doorZ, nx, nz, tx, tz, facingYaw } = sp;

    // Standing / exit coordinate in open corridor space verified against PLAYER_RADIUS
    let standX = doorX + nx * 0.62;
    let standZ = doorZ + nz * 0.62;
    for (const stepDist of [0.62, 0.72, 0.84, 0.98]) {
      const cx = doorX + nx * stepDist;
      const cz = doorZ + nz * stepDist;
      if (navGrid.isClear(cx, cz, 0.29)) {
        standX = cx;
        standZ = cz;
        break;
      }
    }

    // Center inside the hollow 5-sided steel locker cabinet
    const insideX = doorX - nx * 0.35;
    const insideZ = doorZ - nz * 0.35;

    // Recessed dark interior box (left, right, back, top, bottom — open on corridor front)
    // Extend walls flush up to & slightly past the inner face of the closed door leaf so no gap leaks light/floor!
    const hw = slotW * 0.5 - 0.012;
    const backF = -depth + 0.032;
    const frontF = sp.doorFrontF - 0.038;
    const botY = b.minY + 0.014;
    const topY = b.maxY - 0.012;
    const pt = (lat: number, y: number, fwd: number): [number, number, number] => [
      doorX + tx * lat + nx * fwd,
      y,
      doorZ + tz * lat + nz * fwd,
    ];
    const pushQuad = (
      a: [number, number, number],
      bPt: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
    ) => {
      const base = innerVertCount;
      innerPos.push(...a, ...bPt, ...c, ...d);
      innerIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      innerVertCount += 4;
    };
    const blB = pt(-hw, botY, backF);
    const brB = pt(hw, botY, backF);
    const tlB = pt(-hw, topY, backF);
    const trB = pt(hw, topY, backF);
    const blF = pt(-hw, botY, frontF);
    const brF = pt(hw, botY, frontF);
    const tlF = pt(-hw, topY, frontF);
    const trF = pt(hw, topY, frontF);
    // Back, left, right, bottom, top (DoubleSide dark interior walls)
    pushQuad(blB, brB, trB, tlB);
    pushQuad(blF, blB, tlB, tlF);
    pushQuad(brB, brF, trF, trB);
    pushQuad(blB, brB, brF, blF);
    pushQuad(tlF, trF, trB, tlB);

    // Compute hinge on the side opposite the door handle
    const handleLat = sp.handleLatCount > 0 ? sp.handleLatSum / sp.handleLatCount : -0.255;
    const hingeSign = handleLat < 0 ? 1 : -1;
    const openSign = -hingeSign;
    const hingeLat = hingeSign * (slotW * 0.485);
    const hingeF = sp.doorFrontF - 0.015;
    const hingeX = doorX + tx * hingeLat + nx * hingeF;
    const hingeZ = doorZ + tz * hingeLat + nz * hingeF;

    const doorPivot = new THREE.Group();
    doorPivot.name = `LockerDoorPivot_${bankIdx}`;
    doorPivot.position.set(hingeX, b.minY, hingeZ);

    // Build a real hollow-framed 3D locker door with genuinely see-through upper louver slats
    // (preserving the original GLB handle + handle outline so the door matches the bank seamlessly).
    const doorW = Math.max(0.42, slotW - 0.012);
    const doorH = Math.max(1.75, sy - 0.022);
    const y0 = 0.012;
    const y1 = y0 + doorH;
    const leafFrontF = sp.doorFrontF;
    const leafBackF = sp.doorFrontF - 0.042;
    const ventHalfW = Math.min(doorW * 0.5 - 0.068, 0.255);
    const ventBotY = Math.max(y0 + 0.95, Math.min(1.40, y1 - 0.46));
    const ventTopY = Math.max(ventBotY + 0.28, Math.min(1.74, y1 - 0.14));
    const peekEyeY = b.minY + (ventBotY + ventTopY) * 0.5;

    // Sample the original paperGreyBlue.001 material & average UV so color/grain match neighboring lockers
    let blueMat: THREE.Material | null = null;
    let blueU = 0.5;
    let blueV = 0.5;
    let handleMinLat = Infinity;
    let handleMaxLat = -Infinity;
    let handleMinY = Infinity;
    let handleMaxY = -Infinity;

    for (const tr of sp.tris) {
      const mLower = tr.matName.toLowerCase();
      if (mLower === 'papergrey') {
        for (const ptW of [tr.p0, tr.p1, tr.p2]) {
          const lat = (ptW[0] - doorX) * tx + (ptW[2] - doorZ) * tz;
          if (lat < handleMinLat) handleMinLat = lat;
          if (lat > handleMaxLat) handleMaxLat = lat;
          if (ptW[1] < handleMinY) handleMinY = ptW[1];
          if (ptW[1] > handleMaxY) handleMaxY = ptW[1];
        }
      } else if (!blueMat && mLower.includes('papergreyblue')) {
        const rawMat = lockerMeshes[tr.meshIdx].mesh.material;
        blueMat = Array.isArray(rawMat) ? (rawMat[0] ?? null) : rawMat;
        if (tr.uv0 && tr.uv1 && tr.uv2) {
          blueU = (tr.uv0[0] + tr.uv1[0] + tr.uv2[0]) / 3;
          blueV = (tr.uv0[1] + tr.uv1[1] + tr.uv2[1]) / 3;
        }
      }
    }

    // Keep ONLY the handle (paperGrey) and handle-region OutlineBLUE shell from the original door
    const hasHandleBounds = Number.isFinite(handleMinLat);
    const trisByMesh = new Map<number, LockerTriRecord[]>();
    for (const tr of sp.tris) {
      const mLower = tr.matName.toLowerCase();
      let keep = false;
      if (mLower === 'papergrey') {
        keep = true;
      } else if (mLower.includes('outline') && hasHandleBounds) {
        const tcx = (tr.p0[0] + tr.p1[0] + tr.p2[0]) / 3;
        const tcy = (tr.p0[1] + tr.p1[1] + tr.p2[1]) / 3;
        const tcz = (tr.p0[2] + tr.p1[2] + tr.p2[2]) / 3;
        const lat = (tcx - doorX) * tx + (tcz - doorZ) * tz;
        const maxF = Math.max(
          (tr.p0[0] - doorX) * nx + (tr.p0[2] - doorZ) * nz,
          (tr.p1[0] - doorX) * nx + (tr.p1[2] - doorZ) * nz,
          (tr.p2[0] - doorX) * nx + (tr.p2[2] - doorZ) * nz,
        );
        if (
          maxF >= leafFrontF - 0.012 &&
          lat >= handleMinLat - 0.032 &&
          lat <= handleMaxLat + 0.032 &&
          tcy >= handleMinY - 0.032 &&
          tcy <= handleMaxY + 0.032
        ) {
          keep = true;
        }
      }
      if (!keep) continue;
      let arr = trisByMesh.get(tr.meshIdx);
      if (!arr) {
        arr = [];
        trisByMesh.set(tr.meshIdx, arr);
      }
      arr.push(tr);
    }
    for (const [mIdx, tris] of trisByMesh.entries()) {
      const geo = buildLockerSubGeo(tris, hingeX, b.minY, hingeZ);
      const leafMesh = new THREE.Mesh(geo, lockerMeshes[mIdx].mesh.material);
      leafMesh.frustumCulled = true;
      leafMesh.castShadow = false;
      leafMesh.receiveShadow = false;
      doorPivot.add(leafMesh);
    }

    // Geometry helper in doorPivot local space using (lat, yRel, fwd)
    const toLocal = (lat: number, yRel: number, fwd: number): [number, number, number] => [
      tx * (lat - hingeLat) + nx * (fwd - hingeF),
      yRel,
      tz * (lat - hingeLat) + nz * (fwd - hingeF),
    ];
    const makeBoxBuilder = (uVal: number, vVal: number) => {
      const pos: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      let vCount = 0;
      const addQuad = (
        a: [number, number, number],
        bPt: [number, number, number],
        c: [number, number, number],
        d: [number, number, number],
      ) => {
        const base = vCount;
        pos.push(...a, ...bPt, ...c, ...d);
        uvs.push(uVal, vVal, uVal, vVal, uVal, vVal, uVal, vVal);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        vCount += 4;
      };
      const addBox = (
        lat0: number,
        lat1: number,
        by0: number,
        by1: number,
        f0: number,
        f1: number,
      ) => {
        const p000 = toLocal(lat0, by0, f0);
        const p100 = toLocal(lat1, by0, f0);
        const p110 = toLocal(lat1, by1, f0);
        const p010 = toLocal(lat0, by1, f0);
        const p001 = toLocal(lat0, by0, f1);
        const p101 = toLocal(lat1, by0, f1);
        const p111 = toLocal(lat1, by1, f1);
        const p011 = toLocal(lat0, by1, f1);
        addQuad(p001, p101, p111, p011); // front
        addQuad(p100, p000, p010, p110); // back
        addQuad(p000, p001, p011, p010); // left
        addQuad(p101, p100, p110, p111); // right
        addQuad(p011, p111, p110, p010); // top
        addQuad(p000, p100, p101, p001); // bottom
      };
      const build = (): THREE.BufferGeometry => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        g.computeBoundingBox();
        g.computeBoundingSphere();
        disposableGeos.push(g);
        return g;
      };
      return { addBox, build };
    };

    const hwDoor = doorW * 0.5;
    const blueBuilder = makeBoxBuilder(blueU, blueV);
    // Solid framed door leaf leaving a genuine open window at [ventBotY..ventTopY, -ventHalfW..+ventHalfW]
    blueBuilder.addBox(-hwDoor, hwDoor, y0, ventBotY, leafBackF, leafFrontF); // bottom solid panel
    blueBuilder.addBox(-hwDoor, hwDoor, ventTopY, y1, leafBackF, leafFrontF); // top header panel
    blueBuilder.addBox(-hwDoor, -ventHalfW, ventBotY, ventTopY, leafBackF, leafFrontF); // left stile
    blueBuilder.addBox(ventHalfW, hwDoor, ventBotY, ventTopY, leafBackF, leafFrontF); // right stile

    // 3 thin real 3D horizontal steel louver slats spanning the open vent with wide see-through gaps!
    const numSlats = 3;
    const slatH = 0.018;
    const gapH = (ventTopY - ventBotY - numSlats * slatH) / (numSlats + 1);
    const slatBackF = leafBackF + 0.004;
    const slatFrontF = leafFrontF - 0.004;
    for (let sIdx = 0; sIdx < numSlats; sIdx++) {
      const sy0 = ventBotY + gapH + sIdx * (slatH + gapH);
      blueBuilder.addBox(-ventHalfW, ventHalfW, sy0, sy0 + slatH, slatBackF, slatFrontF);
    }

    const leafBlueMat =
      blueMat ??
      (() => {
        const fallback = new THREE.MeshBasicMaterial({
          color: 0x6b84a8,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        disposableMats.push(fallback);
        return fallback;
      })();
    const blueLeafMesh = new THREE.Mesh(blueBuilder.build(), leafBlueMat);
    blueLeafMesh.frustumCulled = true;
    blueLeafMesh.castShadow = false;
    blueLeafMesh.receiveShadow = false;
    doorPivot.add(blueLeafMesh);

    // Crisp FPE dark navy ink outlines framing door edges, vent opening, slats, and lower louver accents
    const inkBuilder = makeBoxBuilder(0.5, 0.5);
    const rim = 0.013;
    const inkFront0 = leafFrontF;
    const inkFront1 = leafFrontF + 0.003;
    const inkBack0 = leafBackF - 0.003;
    const inkBack1 = leafBackF;
    // Outer door border on hallway front & interior back
    for (const [f0, f1] of [
      [inkFront0, inkFront1],
      [inkBack0, inkBack1],
    ]) {
      inkBuilder.addBox(-hwDoor, hwDoor, y0, y0 + rim, f0, f1);
      inkBuilder.addBox(-hwDoor, hwDoor, y1 - rim, y1, f0, f1);
      inkBuilder.addBox(-hwDoor, -hwDoor + rim, y0, y1, f0, f1);
      inkBuilder.addBox(hwDoor - rim, hwDoor, y0, y1, f0, f1);
      // Inner rim around the real open vent window (never spanning across gaps!)
      inkBuilder.addBox(-ventHalfW - rim, ventHalfW + rim, ventBotY - rim, ventBotY, f0, f1);
      inkBuilder.addBox(-ventHalfW - rim, ventHalfW + rim, ventTopY, ventTopY + rim, f0, f1);
      inkBuilder.addBox(-ventHalfW - rim, -ventHalfW, ventBotY, ventTopY, f0, f1);
      inkBuilder.addBox(ventHalfW, ventHalfW + rim, ventBotY, ventTopY, f0, f1);
    }
    // Thin dark top/bottom lip on each 3D slat so bars stay crisp and readable from inside & outside
    for (let sIdx = 0; sIdx < numSlats; sIdx++) {
      const sy0 = ventBotY + gapH + sIdx * (slatH + gapH);
      inkBuilder.addBox(-ventHalfW, ventHalfW, sy0 - 0.0025, sy0, slatBackF - 0.001, slatFrontF + 0.001);
      inkBuilder.addBox(
        -ventHalfW,
        ventHalfW,
        sy0 + slatH,
        sy0 + slatH + 0.0025,
        slatBackF - 0.001,
        slatFrontF + 0.001,
      );
    }
    // Lower decorative closed louver strips matching adjacent static FPE lockers (hallway front only)
    for (const ly of [0.19, 0.285, 0.38]) {
      if (ly + 0.036 < ventBotY - 0.1) {
        inkBuilder.addBox(-ventHalfW * 0.85, ventHalfW * 0.85, ly, ly + 0.032, inkFront0, inkFront1);
      }
    }
    const inkMesh = new THREE.Mesh(inkBuilder.build(), sharedInkOutlineMat);
    inkMesh.frustumCulled = true;
    inkMesh.castShadow = false;
    inkMesh.receiveShadow = false;
    doorPivot.add(inkMesh);

    // Highlight frame parented onto doorPivot so it swings smoothly with the door leaf
    const frameGroup = new THREE.Group();
    const frameOffsetF = sp.doorFrontF - hingeF + 0.012;
    frameGroup.position.set(
      tx * -hingeLat + nx * frameOffsetF,
      sy * 0.5,
      tz * -hingeLat + nz * frameOffsetF,
    );
    frameGroup.rotation.y = facingYaw;

    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    disposableMats.push(borderMat, fillMat);

    const w = slotW - 0.02;
    const h = sy - 0.03;

    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.scale.set(w - barThickness, h - barThickness, 1);
    fillMesh.position.z = -0.004;
    fillMesh.visible = false;
    frameGroup.add(fillMesh);

    const borderGeo = buildLockerBorderGeo(w, h, barThickness);
    disposableGeos.push(borderGeo);
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    frameGroup.add(borderMesh);

    doorPivot.add(frameGroup);
    lockersGroup.add(doorPivot);

    // Floating world-space hand + button sprite (NOT HUD!)
    const promptMat = new THREE.SpriteMaterial({
      map: spriteTexs.hand,
      transparent: true,
      opacity: 0,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    disposableMats.push(promptMat);
    const promptSprite = new THREE.Sprite(promptMat);
    const baseSpriteY = b.minY + 1.42;
    promptSprite.position.set(doorX + nx * 0.32, baseSpriteY, doorZ + nz * 0.32);
    promptSprite.scale.set(0.42, 0.42, 1);
    promptSprite.visible = false;
    lockersGroup.add(promptSprite);

    spots.push({
      id: `school_lock_${bankIdx}`,
      x: sp.lx,
      z: sp.lz,
      doorX,
      doorZ,
      nx,
      nz,
      tx,
      tz,
      facingYaw,
      slotW,
      height: sy,
      peekEyeY,
      doorFrontF: sp.doorFrontF,
      insideX,
      insideZ,
      standX,
      standZ,
      doorPivot,
      hingeSign,
      openSign,
      openAngle: 1.76,
      doorAngle: 0,
      targetDoorAngle: 0,
      keepOpenTimer: 0,
      wasDoorOpen: false,
      borderMesh,
      fillMesh,
      borderMat,
      fillMat,
      promptSprite,
      promptMat,
      baseSpriteY,
      lastBorderHex: 0x38bdf8,
    });
  }

  if (innerVertCount > 0) {
    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
    innerGeo.setIndex(
      innerVertCount > 65535
        ? new THREE.Uint32BufferAttribute(innerIdx, 1)
        : new THREE.Uint16BufferAttribute(innerIdx, 1),
    );
    innerGeo.computeVertexNormals();
    innerGeo.computeBoundingBox();
    innerGeo.computeBoundingSphere();
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x161e2b,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.frustumCulled = false;
    innerMesh.castShadow = false;
    innerMesh.receiveShadow = false;
    lockersGroup.add(innerMesh);
    disposableGeos.push(innerGeo);
    disposableMats.push(innerMat);
  }

  root.add(lockersGroup);
  return { spots, spriteTexs };
}

function optimizeStaticSchoolGeometry(
  root: THREE.Object3D,
  excludeNames: Set<string>,
  disposableGeos: THREE.BufferGeometry[],
): void {
  root.updateMatrixWorld(true);

  const staticMeshes: THREE.Mesh[] = [];
  const visit = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if (excludeNames.has(obj.name)) return;
    if (obj instanceof THREE.Mesh) {
      staticMeshes.push(obj);
    }
    for (const child of obj.children) {
      visit(child);
    }
  };
  visit(root);
  if (staticMeshes.length === 0) return;

  // Compute global XZ bounds of visible static geometry for 4x4 spatial partitioning
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const corner = new THREE.Vector3();

  for (const m of staticMeshes) {
    const geo = m.geometry as THREE.BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) continue;
    const mw = m.matrixWorld;
    for (let cx = 0; cx < 2; cx++) {
      const x = cx === 0 ? bb.min.x : bb.max.x;
      for (let cy = 0; cy < 2; cy++) {
        const y = cy === 0 ? bb.min.y : bb.max.y;
        for (let cz = 0; cz < 2; cz++) {
          const z = cz === 0 ? bb.min.z : bb.max.z;
          corner.set(x, y, z).applyMatrix4(mw);
          if (corner.x < minX) minX = corner.x;
          if (corner.x > maxX) maxX = corner.x;
          if (corner.z < minZ) minZ = corner.z;
          if (corner.z > maxZ) maxZ = corner.z;
        }
      }
    }
  }
  if (!Number.isFinite(minX)) return;

  const GRID = 4;
  const cellW = Math.max(1, maxX - minX) / GRID;
  const cellH = Math.max(1, maxZ - minZ) / GRID;

  interface Bucket {
    mat: THREE.Material;
    hasNorm: boolean;
    hasUv: boolean;
    colorSize: number;
    pos: number[];
    norm: number[];
    uv: number[];
    col: number[];
    idx: number[];
    remap: Map<number, number>;
  }

  const buckets = new Map<string, Bucket>();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  const getBucket = (
    cellIdx: number,
    mat: THREE.Material,
    hasNorm: boolean,
    hasUv: boolean,
    colorSize: number,
  ): Bucket => {
    const key = `${cellIdx}|${mat.uuid}|${hasNorm ? 1 : 0}|${hasUv ? 1 : 0}|${colorSize}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        mat,
        hasNorm,
        hasUv,
        colorSize,
        pos: [],
        norm: [],
        uv: [],
        col: [],
        idx: [],
        remap: new Map<number, number>(),
      };
      buckets.set(key, b);
    }
    return b;
  };

  for (let meshIdx = 0; meshIdx < staticMeshes.length; meshIdx++) {
    const mesh = staticMeshes[meshIdx];
    const geo = mesh.geometry as THREE.BufferGeometry;
    const posAttr = geo.getAttribute('position');
    if (!posAttr) continue;
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const colAttr = geo.getAttribute('color');
    const hasNorm = Boolean(normAttr);
    const hasUv = Boolean(uvAttr);
    const colorSize = colAttr ? colAttr.itemSize : 0;

    const index = geo.getIndex();
    const mw = mesh.matrixWorld;
    const flipWinding = mw.determinant() < 0;
    if (hasNorm) normalMat.getNormalMatrix(mw);

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const groups =
      Array.isArray(mesh.material) && geo.groups.length > 0
        ? geo.groups
        : [{ start: 0, count: index ? index.count : posAttr.count, materialIndex: 0 }];

    for (const grp of groups) {
      const mat = mats[grp.materialIndex ?? 0];
      if (!mat) continue;
      const startTri = Math.floor(grp.start / 3);
      const triCount = Math.floor(grp.count / 3);

      for (let t = 0; t < triCount; t++) {
        const base = (startTri + t) * 3;
        const i0 = index ? index.getX(base) : base;
        const i1 = index ? index.getX(base + (flipWinding ? 2 : 1)) : base + (flipWinding ? 2 : 1);
        const i2 = index ? index.getX(base + (flipWinding ? 1 : 2)) : base + (flipWinding ? 1 : 2);

        v.fromBufferAttribute(posAttr, i0).applyMatrix4(mw);
        const x0 = v.x;
        const z0 = v.z;
        v.fromBufferAttribute(posAttr, i1).applyMatrix4(mw);
        const x1 = v.x;
        const z1 = v.z;
        v.fromBufferAttribute(posAttr, i2).applyMatrix4(mw);
        const cx = (x0 + x1 + v.x) / 3;
        const cz = (z0 + z1 + v.z) / 3;

        const gx = Math.min(GRID - 1, Math.max(0, Math.floor((cx - minX) / cellW)));
        const gz = Math.min(GRID - 1, Math.max(0, Math.floor((cz - minZ) / cellH)));
        const bucket = getBucket(gz * GRID + gx, mat, hasNorm, hasUv, colorSize);

        const verts = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          const vi = verts[k];
          const remapKey = meshIdx * 1048576 + vi;
          let mapped = bucket.remap.get(remapKey);
          if (mapped === undefined) {
            mapped = bucket.pos.length / 3;
            bucket.remap.set(remapKey, mapped);

            v.fromBufferAttribute(posAttr, vi).applyMatrix4(mw);
            bucket.pos.push(v.x, v.y, v.z);

            if (hasNorm && normAttr) {
              n.fromBufferAttribute(normAttr, vi).applyMatrix3(normalMat).normalize();
              bucket.norm.push(n.x, n.y, n.z);
            }
            if (hasUv && uvAttr) {
              bucket.uv.push(uvAttr.getX(vi), uvAttr.getY(vi));
            }
            if (colorSize > 0 && colAttr) {
              bucket.col.push(colAttr.getX(vi), colAttr.getY(vi), colAttr.getZ(vi));
              if (colorSize === 4) bucket.col.push(colAttr.getW(vi));
            }
          }
          bucket.idx.push(mapped);
        }
      }
    }
  }

  const optGroup = new THREE.Group();
  optGroup.name = 'FPESchoolOptimizedStatic';

  for (const b of buckets.values()) {
    if (b.idx.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.hasNorm) geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    if (b.hasUv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    if (b.colorSize > 0) geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, b.colorSize));

    const vCount = b.pos.length / 3;
    geo.setIndex(
      vCount > 65535
        ? new THREE.Uint32BufferAttribute(b.idx, 1)
        : new THREE.Uint16BufferAttribute(b.idx, 1),
    );
    ensureGeometryNormals(geo);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const m = new THREE.Mesh(geo, b.mat);
    m.frustumCulled = true;
    m.castShadow = false;
    m.receiveShadow = false;
    optGroup.add(m);
    disposableGeos.push(geo);
  }

  // Hide and dispose replaced static source meshes to reclaim buffer memory
  for (const mesh of staticMeshes) {
    mesh.visible = false;
    mesh.parent?.remove(mesh);
    mesh.geometry.dispose();
  }

  root.add(optGroup);
}

function makeLampHaloTexture(disposableTexs: THREE.Texture[]): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.28, 'rgba(226, 240, 255, 0.52)');
  grad.addColorStop(0.62, 'rgba(186, 214, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(160, 196, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function extractSchoolCeilingLamps(
  root: THREE.Object3D,
  disposableGeos: THREE.BufferGeometry[],
  disposableMats: THREE.Material[],
  disposableTexs: THREE.Texture[],
): SchoolCeilingLamp[] {
  root.updateMatrixWorld(true);

  const lampMeshes: Array<{ mesh: THREE.Mesh; isOutline: boolean }> = [];
  root.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    const pnm = (obj.parent?.name || '').toLowerCase();
    if (
      obj instanceof THREE.Mesh &&
      (nm === 'col_lights' || nm.startsWith('col_lights_') || pnm === 'col_lights')
    ) {
      const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const matName = (m?.name || '').toLowerCase();
      lampMeshes.push({ mesh: obj, isOutline: matName.includes('outline') });
    }
  });
  if (lampMeshes.length === 0) return [];

  const parent = new Map<string, string>();
  const find = (k: string): string => {
    if (!parent.has(k)) parent.set(k, k);
    let cur = k;
    while (parent.get(cur) !== cur) {
      const next = parent.get(parent.get(cur)!)!;
      parent.set(cur, next);
      cur = next;
    }
    return cur;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const qKey = (x: number, y: number, z: number): string =>
    `${Math.round(x * 8)},${Math.round(y * 8)},${Math.round(z * 8)}`;

  interface LampTri {
    isOutline: boolean;
    k0: string;
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
  }

  const panelTris: LampTri[] = [];
  const outlineTris: LampTri[] = [];
  const v = new THREE.Vector3();

  for (const { mesh, isOutline } of lampMeshes) {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute('position');
    if (!pos) continue;
    const idx = geo.getIndex();
    const mw = mesh.matrixWorld;
    const flip = mw.determinant() < 0;
    const triCount = Math.floor((idx ? idx.count : pos.count) / 3);

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + (flip ? 2 : 1)) : t * 3 + (flip ? 2 : 1);
      const i2 = idx ? idx.getX(t * 3 + (flip ? 1 : 2)) : t * 3 + (flip ? 1 : 2);

      v.fromBufferAttribute(pos, i0).applyMatrix4(mw);
      const p0: [number, number, number] = [v.x, v.y, v.z];
      v.fromBufferAttribute(pos, i1).applyMatrix4(mw);
      const p1: [number, number, number] = [v.x, v.y, v.z];
      v.fromBufferAttribute(pos, i2).applyMatrix4(mw);
      const p2: [number, number, number] = [v.x, v.y, v.z];

      const k0 = qKey(p0[0], p0[1], p0[2]);
      const k1 = qKey(p1[0], p1[1], p1[2]);
      const k2 = qKey(p2[0], p2[1], p2[2]);

      const rec: LampTri = { isOutline, k0, p0, p1, p2 };
      if (isOutline) {
        outlineTris.push(rec);
      } else {
        union(k0, k1);
        union(k1, k2);
        panelTris.push(rec);
      }
    }
  }

  interface LampComp {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    tris: LampTri[];
    outTris: LampTri[];
    cx: number;
    cy: number;
    cz: number;
  }

  const comps = new Map<string, LampComp>();
  for (const tr of panelTris) {
    const r = find(tr.k0);
    let c = comps.get(r);
    if (!c) {
      c = {
        minX: Infinity,
        maxX: -Infinity,
        minY: Infinity,
        maxY: -Infinity,
        minZ: Infinity,
        maxZ: -Infinity,
        tris: [],
        outTris: [],
        cx: 0,
        cy: 0,
        cz: 0,
      };
      comps.set(r, c);
    }
    c.tris.push(tr);
    for (const pt of [tr.p0, tr.p1, tr.p2]) {
      if (pt[0] < c.minX) c.minX = pt[0];
      if (pt[0] > c.maxX) c.maxX = pt[0];
      if (pt[1] < c.minY) c.minY = pt[1];
      if (pt[1] > c.maxY) c.maxY = pt[1];
      if (pt[2] < c.minZ) c.minZ = pt[2];
      if (pt[2] > c.maxZ) c.maxZ = pt[2];
    }
  }

  const compList = Array.from(comps.values());
  for (const c of compList) {
    c.cx = (c.minX + c.maxX) * 0.5;
    c.cy = (c.minY + c.maxY) * 0.5;
    c.cz = (c.minZ + c.maxZ) * 0.5;
  }

  for (const otr of outlineTris) {
    const tx = (otr.p0[0] + otr.p1[0] + otr.p2[0]) / 3;
    const ty = (otr.p0[1] + otr.p1[1] + otr.p2[1]) / 3;
    const tz = (otr.p0[2] + otr.p1[2] + otr.p2[2]) / 3;
    let best: LampComp | null = null;
    let bestD = Infinity;
    for (const c of compList) {
      const dx = tx - c.cx;
      const dy = ty - c.cy;
      const dz = tz - c.cz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) best.outTris.push(otr);
  }

  const lampsGroup = new THREE.Group();
  lampsGroup.name = 'CeilingLampsGroup';
  const haloTex = makeLampHaloTexture(disposableTexs);
  const haloPlaneGeo = new THREE.PlaneGeometry(1, 1);
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x263248,
    side: THREE.FrontSide,
    fog: true,
    toneMapped: false,
  });
  disposableGeos.push(haloPlaneGeo);
  disposableMats.push(outlineMat);

  const buildLampGeo = (tris: LampTri[], ox: number, oy: number, oz: number): THREE.BufferGeometry => {
    const pos = new Float32Array(tris.length * 9);
    let i = 0;
    for (const tr of tris) {
      for (const pt of [tr.p0, tr.p1, tr.p2]) {
        pos[i++] = pt[0] - ox;
        pos[i++] = pt[1] - oy;
        pos[i++] = pt[2] - oz;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    disposableGeos.push(g);
    return g;
  };

  const lamps: SchoolCeilingLamp[] = [];
  compList.forEach((c, idx) => {
    const sx = Math.max(0.6, c.maxX - c.minX);
    const sz = Math.max(0.6, c.maxZ - c.minZ);
    const isTall = c.cy > 5.5;

    const unitGroup = new THREE.Group();
    unitGroup.name = `CeilingLamp_${idx}`;
    unitGroup.position.set(c.cx, c.cy, c.cz);

    const panelMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      fog: true,
      toneMapped: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      toneMapped: false,
    });
    disposableMats.push(panelMat, haloMat);

    const panelMesh = new THREE.Mesh(buildLampGeo(c.tris, c.cx, c.cy, c.cz), panelMat);
    panelMesh.frustumCulled = true;
    panelMesh.castShadow = false;
    panelMesh.receiveShadow = false;
    unitGroup.add(panelMesh);

    if (c.outTris.length > 0) {
      const outMesh = new THREE.Mesh(buildLampGeo(c.outTris, c.cx, c.cy, c.cz), outlineMat);
      outMesh.frustumCulled = true;
      outMesh.castShadow = false;
      outMesh.receiveShadow = false;
      unitGroup.add(outMesh);
    }

    const haloMesh = new THREE.Mesh(haloPlaneGeo, haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = c.minY - c.cy - 0.02;
    haloMesh.scale.set(sx * 1.85, sz * 1.85, 1);
    haloMesh.frustumCulled = true;
    unitGroup.add(haloMesh);

    lampsGroup.add(unitGroup);
    lamps.push({
      id: `lamp_${idx}`,
      x: c.cx,
      y: c.cy,
      z: c.cz,
      sx,
      sz,
      isTall,
      panelMat,
      haloMat,
    });
  });

  for (const { mesh } of lampMeshes) {
    mesh.visible = false;
  }
  root.add(lampsGroup);
  return lamps;
}

export interface LoadedSchoolMap {
  group: THREE.Group;
  navGrid: SchoolNavGrid;
  animatedDoors: AnimatedDoorRef[];
  schoolLockers: SchoolLockerSpot[];
  ceilingLamps: SchoolCeilingLamp[];
  lockerSpriteTexs: LockerSpriteTextures;
  claireDoorPivot: THREE.Group | null;
  claireDoorPortalMat: THREE.MeshBasicMaterial | null;
  textures: THREE.Texture[];
  dispose: () => void;
}

function makeClairePortalTexture(disposableTexs: THREE.Texture[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#bae6fd');
  grad.addColorStop(0.45, '#e0f2fe');
  grad.addColorStop(0.58, '#bbf7d0');
  grad.addColorStop(0.75, '#4ade80');
  grad.addColorStop(1.0, '#16a34a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Soft sunlit glow halo right in the center of the open doorway
  const glow = ctx.createRadialGradient(128, 220, 14, 128, 220, 190);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  glow.addColorStop(0.45, 'rgba(220, 252, 231, 0.55)');
  glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle FPE paper-meadow flower dots at bottom
  ctx.fillStyle = '#fef9c3';
  for (const [fx, fy, fr] of [
    [48, 430, 8],
    [95, 455, 6],
    [164, 438, 7],
    [206, 462, 6],
    [130, 472, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function extractClaireDoor(
  root: THREE.Object3D,
  disposableGeos: THREE.BufferGeometry[],
  disposableMats: THREE.Material[],
  disposableTexs: THREE.Texture[],
): { pivot: THREE.Group | null; portalMat: THREE.MeshBasicMaterial | null } {
  root.updateMatrixWorld(true);
  const doorMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const hasClaire = mats.some((m) => (m?.name || '').toLowerCase() === 'clairedoor');
    if (hasClaire) doorMeshes.push(obj);
  });
  if (doorMeshes.length === 0) {
    return { pivot: null, portalMat: null };
  }

  const box = new THREE.Box3();
  const group = new THREE.Group();
  group.name = 'ClaireDoorGroup';
  const pivot = new THREE.Group();
  pivot.name = 'ClaireDoorHingePivot';

  const cloned: Array<{ mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.Material }> = [];
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const normMat = new THREE.Matrix3();

  for (const m of doorMeshes) {
    const srcGeo = m.geometry as THREE.BufferGeometry;
    const posAttr = srcGeo.getAttribute('position');
    if (!posAttr) continue;
    const normAttr = srcGeo.getAttribute('normal');
    const uvAttr = srcGeo.getAttribute('uv');
    const srcIdx = srcGeo.getIndex();
    const mw = m.matrixWorld;
    const flipWinding = mw.determinant() < 0;
    if (normAttr) normMat.getNormalMatrix(mw);

    // Build a fresh Float32 BufferGeometry so KHR_mesh_quantization Int16Array attributes
    // never clamp transformed world coordinates into [-1..1] around the main lobby origin!
    const vCount = posAttr.count;
    const posArr = new Float32Array(vCount * 3);
    const normArr = normAttr ? new Float32Array(vCount * 3) : null;
    const uvArr = uvAttr ? new Float32Array(vCount * 2) : null;

    for (let i = 0; i < vCount; i++) {
      tmpPos.fromBufferAttribute(posAttr, i).applyMatrix4(mw);
      posArr[i * 3] = tmpPos.x;
      posArr[i * 3 + 1] = tmpPos.y;
      posArr[i * 3 + 2] = tmpPos.z;
      if (normAttr && normArr) {
        tmpNorm.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
        normArr[i * 3] = tmpNorm.x;
        normArr[i * 3 + 1] = tmpNorm.y;
        normArr[i * 3 + 2] = tmpNorm.z;
      }
      if (uvAttr && uvArr) {
        uvArr[i * 2] = uvAttr.getX(i);
        uvArr[i * 2 + 1] = uvAttr.getY(i);
      }
    }

    const worldGeo = new THREE.BufferGeometry();
    worldGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    if (normArr) worldGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    if (uvArr) worldGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));

    if (srcIdx) {
      const idxArr = new Uint32Array(srcIdx.count);
      for (let i = 0; i < srcIdx.count; i += 3) {
        idxArr[i] = srcIdx.getX(i);
        idxArr[i + 1] = srcIdx.getX(i + (flipWinding ? 2 : 1));
        idxArr[i + 2] = srcIdx.getX(i + (flipWinding ? 1 : 2));
      }
      worldGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
    }

    ensureGeometryNormals(worldGeo);
    worldGeo.computeBoundingBox();
    if (worldGeo.boundingBox) box.union(worldGeo.boundingBox);
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    cloned.push({ mesh: m, geo: worldGeo, mat });
  }

  if (!Number.isFinite(box.min.x)) {
    cloned.forEach((c) => c.geo.dispose());
    return { pivot: null, portalMat: null };
  }

  const hingeX = (box.min.x + box.max.x) * 0.5;
  const hingeY = 0;
  const hingeZ = box.min.z;
  const doorW = Math.max(1.15, box.max.z - box.min.z);
  const doorH = Math.max(2.35, box.max.y - box.min.y);
  const doorCz = (box.min.z + box.max.z) * 0.5;
  pivot.position.set(hingeX, hingeY, hingeZ);

  for (const c of cloned) {
    c.geo.translate(-hingeX, -hingeY, -hingeZ);
    c.geo.computeBoundingBox();
    c.geo.computeBoundingSphere();
    const nm = new THREE.Mesh(c.geo, c.mat);
    nm.frustumCulled = false;
    nm.castShadow = false;
    nm.receiveShadow = false;
    pivot.add(nm);
    disposableGeos.push(c.geo);
    // Hide the original static ClaireDoor mesh so there's no double door
    c.mesh.visible = false;
  }

  group.add(pivot);

  // Glowing sunlit meadow portal right inside the doorway frame (visible as door swings open!)
  const portalTex = makeClairePortalTexture(disposableTexs);
  const portalGeo = new THREE.PlaneGeometry(doorW * 1.02, doorH * 1.02);
  const portalMat = new THREE.MeshBasicMaterial({
    map: portalTex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.16,
    toneMapped: false,
    depthWrite: false,
  });
  const portalMesh = new THREE.Mesh(portalGeo, portalMat);
  // Placed just behind the door leaf along +X, facing -X straight toward the player in the corridor
  portalMesh.position.set(box.max.x + 0.08, Math.max(0, box.min.y) + doorH * 0.5, doorCz);
  portalMesh.rotation.y = -Math.PI / 2;
  group.add(portalMesh);

  disposableGeos.push(portalGeo);
  disposableMats.push(portalMat);
  root.add(group);

  return { pivot, portalMat };
}

export async function loadFpeSchoolMap(maxAnisotropy: number): Promise<LoadedSchoolMap> {
  await MeshoptDecoder.ready;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const [gltf, navBuf] = await Promise.all([
    loader.loadAsync('/models/fpe_school.glb'),
    fetch('/models/fpe_school_nav.bin').then((r) => r.arrayBuffer()),
  ]);

  const root = gltf.scene;
  root.name = 'FPESchoolRoot';

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const convertedMatMap = new Map<THREE.Material, THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  // Slight cool night tint on diffuse albedo so areas under ceiling lamps and flashlights stay vibrant while unlit rooms fall dark
  const nightTint = new THREE.Color(0xcad4e4);
  const outlineTint = new THREE.Color(0x464f63);

  const convertMaterial = (m: THREE.Material): THREE.Material => {
    const cached = convertedMatMap.get(m);
    if (cached) return cached;

    const bm = m as THREE.MeshBasicMaterial;
    if (bm.map && !seenTex.has(bm.map)) {
      seenTex.add(bm.map);
      bm.map.colorSpace = THREE.SRGBColorSpace;
      bm.map.anisotropy = Math.min(4, maxAnisotropy);
      disposableTexs.push(bm.map);
    }

    const key = (bm.name || '').toLowerCase();
    let result: THREE.Material;
    if (key.startsWith('outline') || key === 'colorblack') {
      if (bm.color && key.startsWith('outline')) {
        bm.color.multiply(outlineTint);
      }
      bm.fog = true;
      bm.toneMapped = false;
      bm.needsUpdate = true;
      result = bm;
      disposableMats.push(bm);
    } else {
      const lm = new THREE.MeshLambertMaterial({
        name: bm.name,
        color: (bm.color ? bm.color.clone() : new THREE.Color(0xffffff)).multiply(nightTint),
        map: bm.map ?? null,
        alphaMap: bm.alphaMap ?? null,
        transparent: bm.transparent,
        opacity: bm.opacity,
        alphaTest: bm.alphaTest,
        depthWrite: bm.depthWrite,
        depthTest: bm.depthTest,
        side: bm.side,
        vertexColors: bm.vertexColors,
        flatShading: true,
        fog: true,
        toneMapped: false,
        polygonOffset: key === 'loungeflooring' ? true : bm.polygonOffset,
        polygonOffsetFactor: key === 'loungeflooring' ? -2 : bm.polygonOffsetFactor,
        polygonOffsetUnits: key === 'loungeflooring' ? -2 : bm.polygonOffsetUnits,
      });
      if (key === 'exitsign') {
        lm.emissive.setHex(0x3a0a0a);
        lm.emissiveIntensity = 0.7;
      }
      bm.dispose();
      result = lm;
      disposableMats.push(lm);
    }

    convertedMatMap.set(m, result);
    return result;
  };

  root.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase().trim();
    if (HIDDEN_MARKER_NODES.has(nm) || /^text\.?\d+$/.test(nm)) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = true;
    obj.castShadow = false;
    obj.receiveShadow = false;
    disposableGeos.push(obj.geometry);

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => (m ? convertMaterial(m) : m));
    } else if (obj.material) {
      obj.material = convertMaterial(obj.material);
    }
  });

  // Extract glowing ceiling lamp panels & halos from col_lights BEFORE static merging
  const ceilingLamps = extractSchoolCeilingLamps(
    root,
    disposableGeos,
    disposableMats,
    disposableTexs,
  );

  // Extract 31 ground-floor swinging doors into hinged pivots preserving exact materials
  const animatedDoors = extractAnimatedDoors(root, disposableGeos);

  // Extract Claire's green door into its own animated hinge pivot + glowing meadow portal
  const { pivot: claireDoorPivot, portalMat: claireDoorPortalMat } = extractClaireDoor(
    root,
    disposableGeos,
    disposableMats,
    disposableTexs,
  );

  const navGrid = buildNavGrid(new Uint8Array(navBuf));

  // Extract one interactive hiding locker from every 5-locker bank across the entire school
  const { spots: schoolLockers, spriteTexs: lockerSpriteTexs } = extractSchoolLockers(
    root,
    navGrid,
    disposableGeos,
    disposableMats,
    disposableTexs,
  );

  // Build West Wing Locker Rooms (Gym Locker Room + separated Pool Girls/Boys Locker Rooms)
  buildWestLockerRooms({
    root,
    navGrid,
    ceilingLamps,
    schoolLockers,
    lockerSpriteTexs,
    maxAnisotropy,
    disposableGeos,
    disposableMats,
    disposableTexs,
  });

  // Spatial 4x4 XZ partitioning + per-material merging cuts draw calls and enables real frustum culling
  optimizeStaticSchoolGeometry(
    root,
    new Set([
      'CeilingLampsGroup',
      'AnimatedDoorsGroup',
      'SchoolLockerHighlightsGroup',
      'ClaireDoorGroup',
      'WestLockerRoomsGroup',
    ]),
    disposableGeos,
  );

  return {
    group: root,
    navGrid,
    animatedDoors,
    schoolLockers,
    ceilingLamps,
    lockerSpriteTexs,
    claireDoorPivot,
    claireDoorPortalMat,
    textures: disposableTexs,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
