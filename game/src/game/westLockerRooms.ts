import * as THREE from 'three';
import type { LockerSpriteTextures, SchoolCeilingLamp, SchoolLockerSpot } from './fpeSchoolLoader';

export type MarkSolidRectFn = (minX: number, maxX: number, minZ: number, maxZ: number) => void;

// Shared coordinate constants for the West Wing Locker Rooms (x in [-67.0, -55.95])
// Fits completely inside fpe_school_nav.bin bounds (minX = -68.0).
export const WEST_WALL_X = -66.85;

// Pool Girls' Locker Room (North Pool Door: x=-56.21, z=-53.355)
export const POOL_GIRLS_BOUNDS = {
  minX: -66.85,
  maxX: -56.22,
  minZ: -54.95,
  maxZ: -40.75,
};

// Pool Boys' Locker Room (South Pool Door: x=-56.21, z=-27.695)
export const POOL_BOYS_BOUNDS = {
  minX: -66.85,
  maxX: -56.22,
  minZ: -40.25,
  maxZ: -25.95,
};

// Gym Locker Room (Both Gym West Doors: x=-55.95, z=-14.045 & z=-2.895)
export const GYM_LOCKER_BOUNDS = {
  minX: -66.85,
  maxX: -55.98,
  minZ: -20.22,
  maxZ: 3.32,
};

export function applyWestLockerRoomNavColliders(markSolidRect: MarkSolidRectFn): void {
  // 1. Seal Pool West Wall along x = -56.22 EXCEPT for the two locker-room doors:
  //    North Door (Girls): z in [-54.21, -52.50]
  //    South Door (Boys):  z in [-28.55, -26.84]
  markSolidRect(-56.45, -55.95, -55.25, -54.25);
  markSolidRect(-56.45, -55.95, -52.45, -28.60);
  markSolidRect(-56.45, -55.95, -26.80, -25.75);

  // 2. Cap the empty dark west hallway stub between Pool and Gym at x = -56.15
  markSolidRect(-56.45, -55.88, -25.85, -20.22);

  // 3. Ensure Gym West Wall along x = -55.98 stays sealed EXCEPT for the two Gym doors:
  //    North Gym Door: z in [-15.72, -12.37]
  //    South Gym Door: z in [-4.57, -1.22]
  markSolidRect(-56.25, -55.72, -20.35, -15.75);
  markSolidRect(-56.25, -55.72, -12.35, -4.60);
  markSolidRect(-56.25, -55.72, -1.20, 3.45);

  // 4. Pool Girls' Locker Room outer perimeter + divider wall
  markSolidRect(-67.25, -66.65, -55.25, -40.30); // West outer wall
  markSolidRect(-67.25, -55.95, -55.25, -54.78); // North outer wall
  markSolidRect(-67.25, -55.95, -40.95, -40.05); // Solid divider separating Girls & Boys

  // 5. Pool Boys' Locker Room outer perimeter
  markSolidRect(-67.25, -66.65, -40.50, -25.75); // West outer wall
  markSolidRect(-67.25, -55.95, -26.15, -25.70); // South outer wall

  // 6. Gym Locker Room outer perimeter
  markSolidRect(-67.25, -66.65, -20.40, 3.50); // West outer wall
  markSolidRect(-67.25, -55.75, -20.40, -19.98); // North outer wall
  markSolidRect(-67.25, -55.75, 3.12, 3.55); // South outer wall

  // 7. Interior furniture & fixture colliders
  // Pool Girls: Locker bank (west), central bench, shower partitions (south), vanity counter (north)
  markSolidRect(-66.65, -65.95, -52.80, -48.60);
  markSolidRect(-61.95, -61.05, -50.20, -45.60);
  markSolidRect(-65.50, -59.50, -42.45, -40.90);
  markSolidRect(-63.80, -59.60, -54.78, -54.05);

  // Pool Boys: Locker bank (west), central bench, shower partitions (north), vanity counter (south)
  markSolidRect(-66.65, -65.95, -33.60, -29.40);
  markSolidRect(-61.95, -61.05, -35.60, -31.00);
  markSolidRect(-65.50, -59.50, -40.10, -38.55);
  markSolidRect(-63.80, -59.60, -26.85, -26.15);

  // Gym Locker Room: 2 west locker banks, 2 central benches, north showers, south sports gear rack
  markSolidRect(-66.65, -65.95, -16.10, -11.90);
  markSolidRect(-66.65, -65.95, -5.00, -0.80);
  markSolidRect(-61.95, -61.05, -15.80, -11.40);
  markSolidRect(-61.95, -61.05, -5.50, -1.10);
  markSolidRect(-65.60, -59.20, -19.98, -18.25);
  markSolidRect(-64.60, -58.80, 2.25, 3.12);
}

function makeTiledFloorTexture(
  bgHex: string,
  altHex: string,
  groutHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  disposableTexs: THREE.Texture[],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  const step = 128;
  ctx.fillStyle = altHex;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      if ((gx + gy) % 2 === 0) {
        ctx.fillRect(gx * step, gy * step, step, step);
      }
    }
  }

  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 5;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle paper pencil cross-hatch
  ctx.strokeStyle = 'rgba(20, 24, 34, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 140; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y + 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function makeLockerWallTexture(
  wainscotHex: string,
  trimHex: string,
  repeatX: number,
  maxAnisotropy: number,
  disposableTexs: THREE.Texture[],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Upper paper wall
  ctx.fillStyle = '#edeae2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle notebook lines
  ctx.strokeStyle = 'rgba(30, 38, 56, 0.13)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 316; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Lower tiled wainscot
  ctx.fillStyle = wainscotHex;
  ctx.fillRect(0, 324, 512, 188);

  // Tile grid on wainscot
  ctx.strokeStyle = 'rgba(20, 24, 38, 0.22)';
  ctx.lineWidth = 2.5;
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 328);
    ctx.lineTo(x, 480);
    ctx.stroke();
  }
  for (let y = 372; y < 480; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Bold ink waist strip & baseboard
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 316, 512, 12);
  ctx.fillStyle = '#181e2c';
  ctx.fillRect(0, 480, 512, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function makeRoomSignTexture(
  title: string,
  subtitle: string,
  badgeSymbol: string,
  accentHex: string,
  bgHex: string,
  disposableTexs: THREE.Texture[],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);

  // Thick paper-ink frame
  ctx.strokeStyle = '#141824';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

  // Left color emblem box
  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 18, 124, 124);
  ctx.strokeStyle = '#141824';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 124, 124);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeSymbol, 80, 82);

  // Title & subtitle
  ctx.fillStyle = '#141824';
  ctx.font = '900 42px "Oswald", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 162, 62);

  ctx.fillStyle = accentHex;
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.fillText(subtitle, 164, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
}

function makePosterTexture(
  header: string,
  line1: string,
  line2: string,
  accentHex: string,
  disposableTexs: THREE.Texture[],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 14, 228, 66);

  ctx.strokeStyle = '#141824';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 304);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(header, 128, 48);

  ctx.fillStyle = '#141824';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.fillText(line1, 128, 150);
  ctx.fillText(line2, 128, 194);

  // Decorative checkmark / rule lines
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, 254);
  ctx.lineTo(210, 254);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposableTexs.push(tex);
  return tex;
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

export interface BuildWestLockerRoomsParams {
  root: THREE.Object3D;
  navGrid: { isClear: (x: number, z: number, radius: number) => boolean; markSolidRect: MarkSolidRectFn };
  ceilingLamps: SchoolCeilingLamp[];
  schoolLockers: SchoolLockerSpot[];
  lockerSpriteTexs: LockerSpriteTextures;
  maxAnisotropy: number;
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
  disposableTexs: THREE.Texture[];
}

export function buildWestLockerRooms({
  root,
  navGrid,
  ceilingLamps,
  schoolLockers,
  lockerSpriteTexs,
  maxAnisotropy,
  disposableGeos,
  disposableMats,
  disposableTexs,
}: BuildWestLockerRoomsParams): void {
  const group = new THREE.Group();
  group.name = 'WestLockerRoomsGroup';

  const nightTint = new THREE.Color(0xcad4e4);
  const makeLitMat = (opts: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial => {
    const baseCol = opts.color !== undefined ? new THREE.Color(opts.color) : new THREE.Color(0xffffff);
    const mat = new THREE.MeshLambertMaterial({
      ...opts,
      color: baseCol.multiply(nightTint),
      flatShading: true,
      fog: true,
      toneMapped: false,
    });
    disposableMats.push(mat);
    return mat;
  };

  const inkEdgeMat = new THREE.LineBasicMaterial({ color: 0x1e2638 });
  const darkMetalMat = makeLitMat({ color: 0x334155 });
  const chromeMat = makeLitMat({ color: 0xcbd5e1 });
  const woodBenchMat = makeLitMat({ color: 0xd6b48a });
  const porcelainMat = makeLitMat({ color: 0xf1f5f9 });
  const mirrorMat = makeLitMat({ color: 0xbae6fd, emissive: 0x0c4a6e, emissiveIntensity: 0.22 });
  const ceilingMat = makeLitMat({ color: 0xc8c4bb, side: THREE.FrontSide });
  const showerCurtainPinkMat = makeLitMat({ color: 0xf9a8d4, side: THREE.DoubleSide });
  const showerCurtainBlueMat = makeLitMat({ color: 0x93c5fd, side: THREE.DoubleSide });
  const showerCurtainGymMat = makeLitMat({ color: 0x94a3b8, side: THREE.DoubleSide });
  const girlsLockerMat = makeLitMat({ color: 0xe89eb8, side: THREE.DoubleSide });
  const boysLockerMat = makeLitMat({ color: 0x7ca2d6, side: THREE.DoubleSide });
  const gymLockerMat = makeLitMat({ color: 0x6b84a8, side: THREE.DoubleSide });

  const sharedInkOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x1e2638,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const innerCabinetMat = new THREE.MeshBasicMaterial({
    color: 0x161e2b,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  disposableMats.push(inkEdgeMat, sharedInkOutlineMat, innerCabinetMat);

  const addOutlinedBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    withOutline = true,
  ): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposableGeos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.frustumCulled = true;
    if (withOutline) {
      const edges = new THREE.EdgesGeometry(geo, 22);
      disposableGeos.push(edges);
      mesh.add(new THREE.LineSegments(edges, inkEdgeMat));
    }
    parent.add(mesh);
    return mesh;
  };

  // Floor & Wall textures per room
  const girlsFloorMat = makeLitMat({
    map: makeTiledFloorTexture('#f5e6ec', '#ead4de', '#3b2c38', 5, 6, maxAnisotropy, disposableTexs),
  });
  const boysFloorMat = makeLitMat({
    map: makeTiledFloorTexture('#e1eaf5', '#d1dfef', '#253244', 5, 6, maxAnisotropy, disposableTexs),
  });
  const gymFloorMat = makeLitMat({
    map: makeTiledFloorTexture('#e8dcc6', '#dccbb0', '#2a241d', 5, 10, maxAnisotropy, disposableTexs),
  });

  const girlsWallMat = makeLitMat({
    map: makeLockerWallTexture('#f3cadc', '#be185d', 3, maxAnisotropy, disposableTexs),
    side: THREE.DoubleSide,
  });
  const boysWallMat = makeLitMat({
    map: makeLockerWallTexture('#c6dcf7', '#1d4ed8', 3, maxAnisotropy, disposableTexs),
    side: THREE.DoubleSide,
  });
  const gymWallMat = makeLitMat({
    map: makeLockerWallTexture('#bfd1e5', '#1e3a5f', 3, maxAnisotropy, disposableTexs),
    side: THREE.DoubleSide,
  });

  const ROOM_H = 4.02;
  const WALL_T = 0.28;

  // Helper to build floor + ceiling slab
  const buildFloorAndCeiling = (
    parent: THREE.Object3D,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    floorMat: THREE.Material,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const floorGeo = new THREE.PlaneGeometry(w, d);
    disposableGeos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.01, cz);
    parent.add(floor);

    const ceilGeo = new THREE.PlaneGeometry(w, d);
    disposableGeos.push(ceilGeo);
    const ceil = new THREE.Mesh(ceilGeo, ceilingMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, ROOM_H, cz);
    parent.add(ceil);
  };

  // Helper to build a changing bench with metal legs + folded towels
  const buildChangingBench = (
    parent: THREE.Object3D,
    cx: number,
    cz: number,
    lengthZ: number,
    towelColorHex: number,
  ) => {
    const bench = new THREE.Group();
    bench.position.set(cx, 0, cz);
    // Plank top
    addOutlinedBox(bench, 0.72, 0.08, lengthZ, 0, 0.46, 0, woodBenchMat);
    // 3 pairs of ink-metal legs + crossbars
    const legOffsets = [-lengthZ * 0.38, 0, lengthZ * 0.38];
    for (const lz of legOffsets) {
      addOutlinedBox(bench, 0.07, 0.42, 0.07, -0.26, 0.21, lz, darkMetalMat, false);
      addOutlinedBox(bench, 0.07, 0.42, 0.07, 0.26, 0.21, lz, darkMetalMat, false);
      addOutlinedBox(bench, 0.58, 0.05, 0.06, 0, 0.14, lz, darkMetalMat, false);
    }
    // Folded towel stack + sports bottle accent
    const towelMat = makeLitMat({ color: towelColorHex });
    addOutlinedBox(bench, 0.34, 0.06, 0.44, 0.06, 0.53, -lengthZ * 0.22, towelMat);
    addOutlinedBox(bench, 0.30, 0.05, 0.38, 0.05, 0.58, -lengthZ * 0.22, porcelainMat);
    parent.add(bench);
  };

  // Helper to build a row of 3 tiled shower cubicles
  const buildShowerStalls = (
    parent: THREE.Object3D,
    startX: number,
    wallZ: number,
    inwardSignZ: number, // +1 if extending +Z into room, -1 if extending -Z
    curtainMat: THREE.Material,
  ) => {
    const stalls = new THREE.Group();
    const stallW = 1.85;
    const stallD = 1.45;
    const divH = 2.35;
    const zMid = wallZ + inwardSignZ * (stallD * 0.5);
    const backZ = wallZ + inwardSignZ * 0.06;

    for (let i = 0; i <= 3; i++) {
      const px = startX + i * stallW;
      addOutlinedBox(stalls, 0.10, divH, stallD, px, divH * 0.5, zMid, porcelainMat);
      if (i < 3) {
        const cx = px + stallW * 0.5;
        // Shower chrome pipe & rose head
        addOutlinedBox(stalls, 0.05, 1.35, 0.05, cx, 1.45, backZ, chromeMat, false);
        addOutlinedBox(stalls, 0.18, 0.06, 0.24, cx, 2.12, backZ + inwardSignZ * 0.12, chromeMat);
        // Floor drain grate
        addOutlinedBox(stalls, 0.22, 0.015, 0.22, cx, 0.018, zMid, darkMetalMat, false);
        // Partial half-drawn shower curtain strip
        addOutlinedBox(
          stalls,
          stallW * 0.44,
          1.95,
          0.03,
          px + stallW * 0.28,
          1.22,
          wallZ + inwardSignZ * (stallD - 0.08),
          curtainMat,
        );
      }
    }
    parent.add(stalls);
  };

  // Helper to build a vanity mirror + double sink counter
  const buildSinkCounter = (
    parent: THREE.Object3D,
    cx: number,
    wallZ: number,
    inwardSignZ: number,
  ) => {
    const g = new THREE.Group();
    const cz = wallZ + inwardSignZ * 0.34;
    addOutlinedBox(g, 3.6, 0.86, 0.64, cx, 0.43, cz, darkMetalMat);
    addOutlinedBox(g, 3.68, 0.08, 0.68, cx, 0.88, cz, porcelainMat);
    // Two basins & faucets
    for (const dx of [-0.95, 0.95]) {
      addOutlinedBox(g, 0.62, 0.08, 0.42, cx + dx, 0.93, cz, chromeMat);
      addOutlinedBox(g, 0.06, 0.22, 0.06, cx + dx, 1.02, wallZ + inwardSignZ * 0.10, chromeMat, false);
      addOutlinedBox(g, 0.06, 0.05, 0.18, cx + dx, 1.12, wallZ + inwardSignZ * 0.17, chromeMat, false);
    }
    // Framed mirror on wall
    addOutlinedBox(g, 3.2, 1.15, 0.06, cx, 1.82, wallZ + inwardSignZ * 0.05, darkMetalMat);
    addOutlinedBox(g, 3.04, 1.00, 0.03, cx, 1.82, wallZ + inwardSignZ * 0.08, mirrorMat, false);
    parent.add(g);
  };

  // Helper to build a bank of 6 lockers along the West wall with 1 real interactive hiding locker in slot #2
  const buildLockerBankWithInteractive = (
    parent: THREE.Object3D,
    bankId: string,
    centerX: number,
    centerZ: number,
    cabMat: THREE.Material,
  ) => {
    const slotW = 0.68;
    const depth = 0.66;
    const height = 2.24;
    const count = 6;
    const interactiveIdx = 2;
    const totalSpan = count * slotW;
    const startZ = centerZ - totalSpan * 0.5;

    for (let i = 0; i < count; i++) {
      const lz = startZ + (i + 0.5) * slotW;
      if (i !== interactiveIdx) {
        // Static locker body + door face + handle + louvers
        addOutlinedBox(parent, depth, height, slotW - 0.02, centerX, height * 0.5, lz, cabMat);
        // Handle bar on front (+X) face
        addOutlinedBox(
          parent,
          0.04,
          0.22,
          0.04,
          centerX + depth * 0.5 + 0.02,
          1.12,
          lz - 0.22,
          chromeMat,
        );
        // Louver accent strips
        for (const vy of [1.72, 1.60, 1.48]) {
          addOutlinedBox(
            parent,
            0.02,
            0.03,
            0.38,
            centerX + depth * 0.5 + 0.01,
            vy,
            lz,
            sharedInkOutlineMat,
            false,
          );
        }
        continue;
      }

      // Build genuine hollow interactive locker matching SchoolLockerSpot
      const nx = 1;
      const nz = 0;
      const tx = 0;
      const tz = 1;
      const facingYaw = Math.PI / 2;
      const doorX = centerX + depth * 0.5;
      const doorZ = lz;

      // Hollow 5-sided cabinet shell (top, bottom, back, left, right)
      const wallT = 0.04;
      addOutlinedBox(parent, wallT, height, slotW - 0.02, centerX - depth * 0.5 + wallT * 0.5, height * 0.5, lz, cabMat); // back
      addOutlinedBox(parent, depth, height, wallT, centerX, height * 0.5, lz - slotW * 0.5 + wallT * 0.5, cabMat); // -Z side
      addOutlinedBox(parent, depth, height, wallT, centerX, height * 0.5, lz + slotW * 0.5 - wallT * 0.5, cabMat); // +Z side
      addOutlinedBox(parent, depth, wallT, slotW - 0.02, centerX, height - wallT * 0.5, lz, cabMat); // top
      addOutlinedBox(parent, depth, wallT, slotW - 0.02, centerX, wallT * 0.5, lz, cabMat); // bottom

      // Dark interior liner box
      addOutlinedBox(
        parent,
        depth - wallT * 1.4,
        height - wallT * 2.1,
        slotW - wallT * 2.2,
        centerX - 0.02,
        height * 0.5,
        lz,
        innerCabinetMat,
        false,
      );

      // Door pivot on +Z side, swinging outward into +X
      const hingeSign = 1;
      const openSign = -1;
      const hingeLat = hingeSign * (slotW * 0.485);
      const hingeF = -0.015;
      const hingeX = doorX + nx * hingeF;
      const hingeZ = doorZ + tz * hingeLat;

      const doorPivot = new THREE.Group();
      doorPivot.name = `LockerDoorPivot_${bankId}`;
      doorPivot.position.set(hingeX, 0, hingeZ);

      // Hollow-framed door leaf with genuine see-through upper vent slats
      const doorW = slotW - 0.02;
      const hw = doorW * 0.5;
      const y0 = 0.02;
      const y1 = height - 0.02;
      const ventBotY = 1.40;
      const ventTopY = 1.72;
      const ventHalfW = 0.22;
      const leafT = 0.042;
      const relCenterZ = -hingeLat;
      const relCenterX = -hingeF;

      // Bottom panel
      addOutlinedBox(doorPivot, leafT, ventBotY - y0, doorW, relCenterX, (y0 + ventBotY) * 0.5, relCenterZ, cabMat);
      // Top header
      addOutlinedBox(doorPivot, leafT, y1 - ventTopY, doorW, relCenterX, (ventTopY + y1) * 0.5, relCenterZ, cabMat);
      // Left & right stiles around vent
      const stileW = hw - ventHalfW;
      addOutlinedBox(
        doorPivot,
        leafT,
        ventTopY - ventBotY,
        stileW,
        relCenterX,
        (ventBotY + ventTopY) * 0.5,
        relCenterZ - ventHalfW - stileW * 0.5,
        cabMat,
      );
      addOutlinedBox(
        doorPivot,
        leafT,
        ventTopY - ventBotY,
        stileW,
        relCenterX,
        (ventBotY + ventTopY) * 0.5,
        relCenterZ + ventHalfW + stileW * 0.5,
        cabMat,
      );
      // 3 thin horizontal slats
      for (const sy of [1.47, 1.56, 1.65]) {
        addOutlinedBox(doorPivot, 0.026, 0.018, ventHalfW * 2, relCenterX, sy, relCenterZ, cabMat);
      }
      // Door handle
      addOutlinedBox(doorPivot, 0.04, 0.22, 0.04, relCenterX + 0.03, 1.12, relCenterZ - 0.22, chromeMat);

      // Highlight border & fill frame (matches extractSchoolLockers)
      const frameGroup = new THREE.Group();
      frameGroup.position.set(relCenterX + 0.026, height * 0.5, relCenterZ);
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

      const bw = slotW - 0.03;
      const bh = height - 0.04;
      const bt = 0.036;
      const fillGeo = new THREE.PlaneGeometry(1, 1);
      disposableGeos.push(fillGeo);
      const fillMesh = new THREE.Mesh(fillGeo, fillMat);
      fillMesh.scale.set(bw - bt, bh - bt, 1);
      fillMesh.position.z = -0.004;
      fillMesh.visible = false;
      frameGroup.add(fillMesh);

      const hwB = bw * 0.5;
      const hhB = bh * 0.5;
      const borderPos = new Float32Array([
        -hwB, hhB, 0, hwB, hhB, 0, hwB, hhB - bt, 0, -hwB, hhB - bt, 0,
        -hwB, -hhB + bt, 0, hwB, -hhB + bt, 0, hwB, -hhB, 0, -hwB, -hhB, 0,
        -hwB, hhB - bt, 0, -hwB + bt, hhB - bt, 0, -hwB + bt, -hhB + bt, 0, -hwB, -hhB + bt, 0,
        hwB - bt, hhB - bt, 0, hwB, hhB - bt, 0, hwB, -hhB + bt, 0, hwB - bt, -hhB + bt, 0,
      ]);
      const borderGeo = new THREE.BufferGeometry();
      borderGeo.setAttribute('position', new THREE.BufferAttribute(borderPos, 3));
      borderGeo.setIndex([
        0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 8, 11, 10, 12, 14, 13, 12, 15, 14,
      ]);
      disposableGeos.push(borderGeo);
      const borderMesh = new THREE.Mesh(borderGeo, borderMat);
      frameGroup.add(borderMesh);

      doorPivot.add(frameGroup);
      parent.add(doorPivot);

      // Floating hand + button sprite
      const promptMat = new THREE.SpriteMaterial({
        map: lockerSpriteTexs.hand,
        transparent: true,
        opacity: 0,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      });
      disposableMats.push(promptMat);
      const promptSprite = new THREE.Sprite(promptMat);
      const baseSpriteY = 1.42;
      promptSprite.position.set(doorX + nx * 0.32, baseSpriteY, doorZ + nz * 0.32);
      promptSprite.scale.set(0.42, 0.42, 1);
      promptSprite.visible = false;
      parent.add(promptSprite);

      schoolLockers.push({
        id: bankId,
        x: centerX,
        z: lz,
        doorX,
        doorZ,
        nx,
        nz,
        tx,
        tz,
        facingYaw,
        slotW,
        height,
        peekEyeY: 1.56,
        doorFrontF: 0,
        insideX: doorX - nx * 0.35,
        insideZ: doorZ,
        standX: doorX + nx * 0.72,
        standZ: doorZ,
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
  };

  // Helper to add a glowing ceiling lamp registered with engine.ts lampPointLights
  const haloTex = makeLampHaloTexture(disposableTexs);
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  disposableGeos.push(haloGeo);
  const addCeilingLamp = (parent: THREE.Object3D, id: string, x: number, z: number) => {
    const y = ROOM_H - 0.08;
    const sx = 1.4;
    const sz = 0.7;
    const unit = new THREE.Group();
    unit.position.set(x, y, z);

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

    const panelGeo = new THREE.BoxGeometry(sx, 0.07, sz);
    disposableGeos.push(panelGeo);
    const panel = new THREE.Mesh(panelGeo, panelMat);
    const edges = new THREE.EdgesGeometry(panelGeo, 20);
    disposableGeos.push(edges);
    panel.add(new THREE.LineSegments(edges, inkEdgeMat));
    unit.add(panel);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.05;
    halo.scale.set(sx * 1.9, sz * 1.9, 1);
    unit.add(halo);

    parent.add(unit);
    ceilingLamps.push({
      id,
      x,
      y,
      z,
      sx,
      sz,
      isTall: false,
      panelMat,
      haloMat,
    });
  };

  // Helper to place a crisp doorway signboard on BOTH sides of a doorway
  const addDoorSigns = (
    parent: THREE.Object3D,
    _doorX: number,
    doorZ: number,
    y: number,
    tex: THREE.CanvasTexture,
    width = 2.15,
    height = 0.54,
  ) => {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, fog: true, toneMapped: false });
    disposableGeos.push(geo);
    disposableMats.push(mat);

    const eastFace = new THREE.Mesh(geo, mat);
    eastFace.position.set(-55.82, y, doorZ);
    eastFace.rotation.y = Math.PI / 2;
    parent.add(eastFace);

    const westFace = new THREE.Mesh(geo, mat);
    westFace.position.set(-56.48, y, doorZ);
    westFace.rotation.y = -Math.PI / 2;
    parent.add(westFace);
  };

  // Helper to mount a wall poster facing +X (on west wall) or +Z/-Z
  const addWallPoster = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY: number,
    tex: THREE.CanvasTexture,
  ) => {
    const geo = new THREE.PlaneGeometry(0.95, 1.18);
    const mat = new THREE.MeshLambertMaterial({
      map: tex,
      color: nightTint.clone(),
      fog: true,
      toneMapped: false,
    });
    disposableGeos.push(geo);
    disposableMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    parent.add(m);
  };

  // =========================================================================
  // 1. POOL GIRLS' LOCKER ROOM (North Pool Door: x=-56.21, z=-53.355)
  // =========================================================================
  const girlsGroup = new THREE.Group();
  girlsGroup.name = 'PoolGirlsLockerRoom';
  buildFloorAndCeiling(
    girlsGroup,
    POOL_GIRLS_BOUNDS.minX,
    POOL_GIRLS_BOUNDS.maxX,
    POOL_GIRLS_BOUNDS.minZ,
    POOL_GIRLS_BOUNDS.maxZ,
    girlsFloorMat,
  );
  // Outer walls
  addOutlinedBox(
    girlsGroup,
    WALL_T,
    ROOM_H,
    POOL_GIRLS_BOUNDS.maxZ - POOL_GIRLS_BOUNDS.minZ,
    POOL_GIRLS_BOUNDS.minX - WALL_T * 0.5,
    ROOM_H * 0.5,
    (POOL_GIRLS_BOUNDS.minZ + POOL_GIRLS_BOUNDS.maxZ) * 0.5,
    girlsWallMat,
  ); // West
  addOutlinedBox(
    girlsGroup,
    POOL_GIRLS_BOUNDS.maxX - POOL_GIRLS_BOUNDS.minX + WALL_T,
    ROOM_H,
    WALL_T,
    (POOL_GIRLS_BOUNDS.minX + POOL_GIRLS_BOUNDS.maxX) * 0.5,
    ROOM_H * 0.5,
    POOL_GIRLS_BOUNDS.minZ - WALL_T * 0.5,
    girlsWallMat,
  ); // North
  // Solid dividing wall between Girls & Boys (z = -40.75 to -40.25)
  addOutlinedBox(
    girlsGroup,
    POOL_GIRLS_BOUNDS.maxX - POOL_GIRLS_BOUNDS.minX + WALL_T,
    ROOM_H,
    0.50,
    (POOL_GIRLS_BOUNDS.minX + POOL_GIRLS_BOUNDS.maxX) * 0.5,
    ROOM_H * 0.5,
    -40.50,
    girlsWallMat,
  );
  // East wall segments framing North Pool Door (z in [-54.21, -52.50], y in [0, 2.5])
  addOutlinedBox(girlsGroup, WALL_T, ROOM_H, 0.78, -56.28, ROOM_H * 0.5, -54.60, girlsWallMat);
  addOutlinedBox(girlsGroup, WALL_T, ROOM_H - 2.48, 1.76, -56.28, 2.48 + (ROOM_H - 2.48) * 0.5, -53.35, girlsWallMat);
  addOutlinedBox(girlsGroup, WALL_T, ROOM_H, 11.75, -56.28, ROOM_H * 0.5, -46.62, girlsWallMat);

  addDoorSigns(
    girlsGroup,
    -56.21,
    -53.355,
    2.95,
    makeRoomSignTexture('РАЗДЕВАЛКА', 'ДЕВОЧКИ · БАССЕЙН', '♀', '#db2777', '#fdf2f8', disposableTexs),
    2.05,
    0.52,
  );
  buildLockerBankWithInteractive(girlsGroup, 'school_lock_west_pool_girls', -66.32, -50.70, girlsLockerMat);
  buildChangingBench(girlsGroup, -61.50, -47.90, 4.4, 0xf9a8d4);
  buildShowerStalls(girlsGroup, -65.25, -40.76, -1, showerCurtainPinkMat);
  buildSinkCounter(girlsGroup, -61.70, -54.92, 1);
  addWallPoster(
    girlsGroup,
    -66.82,
    2.0,
    -45.5,
    Math.PI / 2,
    makePosterTexture('БАССЕЙН', '1. ДУШ ОБЯЗАТЕЛЕН', '2. НЕ БЕГАТЬ!', '#db2777', disposableTexs),
  );
  addCeilingLamp(girlsGroup, 'lamp_west_pool_girls_1', -61.5, -50.8);
  addCeilingLamp(girlsGroup, 'lamp_west_pool_girls_2', -61.5, -44.2);
  group.add(girlsGroup);

  // =========================================================================
  // 2. POOL BOYS' LOCKER ROOM (South Pool Door: x=-56.21, z=-27.695)
  // =========================================================================
  const boysGroup = new THREE.Group();
  boysGroup.name = 'PoolBoysLockerRoom';
  buildFloorAndCeiling(
    boysGroup,
    POOL_BOYS_BOUNDS.minX,
    POOL_BOYS_BOUNDS.maxX,
    POOL_BOYS_BOUNDS.minZ,
    POOL_BOYS_BOUNDS.maxZ,
    boysFloorMat,
  );
  // West outer wall
  addOutlinedBox(
    boysGroup,
    WALL_T,
    ROOM_H,
    POOL_BOYS_BOUNDS.maxZ - POOL_BOYS_BOUNDS.minZ,
    POOL_BOYS_BOUNDS.minX - WALL_T * 0.5,
    ROOM_H * 0.5,
    (POOL_BOYS_BOUNDS.minZ + POOL_BOYS_BOUNDS.maxZ) * 0.5,
    boysWallMat,
  );
  // South outer wall
  addOutlinedBox(
    boysGroup,
    POOL_BOYS_BOUNDS.maxX - POOL_BOYS_BOUNDS.minX + WALL_T,
    ROOM_H,
    WALL_T,
    (POOL_BOYS_BOUNDS.minX + POOL_BOYS_BOUNDS.maxX) * 0.5,
    ROOM_H * 0.5,
    POOL_BOYS_BOUNDS.maxZ + WALL_T * 0.5,
    boysWallMat,
  );
  // East wall segments framing South Pool Door (z in [-28.55, -26.84], y in [0, 2.5])
  addOutlinedBox(boysGroup, WALL_T, ROOM_H, 11.72, -56.28, ROOM_H * 0.5, -34.41, boysWallMat);
  addOutlinedBox(boysGroup, WALL_T, ROOM_H - 2.48, 1.76, -56.28, 2.48 + (ROOM_H - 2.48) * 0.5, -27.70, boysWallMat);
  addOutlinedBox(boysGroup, WALL_T, ROOM_H, 0.90, -56.28, ROOM_H * 0.5, -26.40, boysWallMat);

  addDoorSigns(
    boysGroup,
    -56.21,
    -27.695,
    2.95,
    makeRoomSignTexture('РАЗДЕВАЛКА', 'МАЛЬЧИКИ · БАССЕЙН', '♂', '#2563eb', '#eff6ff', disposableTexs),
    2.05,
    0.52,
  );
  buildLockerBankWithInteractive(boysGroup, 'school_lock_west_pool_boys', -66.32, -31.50, boysLockerMat);
  buildChangingBench(boysGroup, -61.50, -33.30, 4.4, 0x60a5fa);
  buildShowerStalls(boysGroup, -65.25, -40.24, 1, showerCurtainBlueMat);
  buildSinkCounter(boysGroup, -61.70, -25.98, -1);
  addWallPoster(
    boysGroup,
    -66.82,
    2.0,
    -36.2,
    Math.PI / 2,
    makePosterTexture('ПРАВИЛА', 'ШКАФЧИКИ ЗАКРЫТЬ', 'ВХОД В ТАПОЧКАХ', '#2563eb', disposableTexs),
  );
  addCeilingLamp(boysGroup, 'lamp_west_pool_boys_1', -61.5, -36.5);
  addCeilingLamp(boysGroup, 'lamp_west_pool_boys_2', -61.5, -30.0);
  group.add(boysGroup);

  // =========================================================================
  // 3. CAP THE UNLIT WEST HALLWAY STUB BETWEEN POOL & GYM (x=-56.15)
  // =========================================================================
  const capGroup = new THREE.Group();
  capGroup.name = 'WestHallwayEndCap';
  addOutlinedBox(capGroup, 0.34, 4.08, 5.75, -56.15, 2.04, -23.05, gymWallMat);
  // Decorative noticeboard on hallway side (+X)
  addWallPoster(
    capGroup,
    -55.96,
    2.05,
    -23.05,
    Math.PI / 2,
    makePosterTexture('ВНИМАНИЕ', 'ПРОХОД ЗАКРЫТ', 'НА РЕКОНСТРУКЦИЮ', '#dc2626', disposableTexs),
  );
  group.add(capGroup);

  // =========================================================================
  // 4. GYM LOCKER ROOM (Both Gym West Doors: z=-14.045 & z=-2.895)
  // =========================================================================
  const gymGroup = new THREE.Group();
  gymGroup.name = 'GymLockerRoom';
  buildFloorAndCeiling(
    gymGroup,
    GYM_LOCKER_BOUNDS.minX,
    GYM_LOCKER_BOUNDS.maxX,
    GYM_LOCKER_BOUNDS.minZ,
    GYM_LOCKER_BOUNDS.maxZ,
    gymFloorMat,
  );
  // West outer wall
  addOutlinedBox(
    gymGroup,
    WALL_T,
    ROOM_H,
    GYM_LOCKER_BOUNDS.maxZ - GYM_LOCKER_BOUNDS.minZ,
    GYM_LOCKER_BOUNDS.minX - WALL_T * 0.5,
    ROOM_H * 0.5,
    (GYM_LOCKER_BOUNDS.minZ + GYM_LOCKER_BOUNDS.maxZ) * 0.5,
    gymWallMat,
  );
  // North outer wall
  addOutlinedBox(
    gymGroup,
    GYM_LOCKER_BOUNDS.maxX - GYM_LOCKER_BOUNDS.minX + WALL_T,
    ROOM_H,
    WALL_T,
    (GYM_LOCKER_BOUNDS.minX + GYM_LOCKER_BOUNDS.maxX) * 0.5,
    ROOM_H * 0.5,
    GYM_LOCKER_BOUNDS.minZ - WALL_T * 0.5,
    gymWallMat,
  );
  // South outer wall
  addOutlinedBox(
    gymGroup,
    GYM_LOCKER_BOUNDS.maxX - GYM_LOCKER_BOUNDS.minX + WALL_T,
    ROOM_H,
    WALL_T,
    (GYM_LOCKER_BOUNDS.minX + GYM_LOCKER_BOUNDS.maxX) * 0.5,
    ROOM_H * 0.5,
    GYM_LOCKER_BOUNDS.maxZ + WALL_T * 0.5,
    gymWallMat,
  );
  // East wall segments framing BOTH Gym double doors (z=-14.045 & z=-2.895, y in [0, 2.5])
  addOutlinedBox(gymGroup, WALL_T, ROOM_H, 4.55, -56.06, ROOM_H * 0.5, -17.98, gymWallMat);
  addOutlinedBox(gymGroup, WALL_T, ROOM_H - 2.48, 3.38, -56.06, 2.48 + (ROOM_H - 2.48) * 0.5, -14.05, gymWallMat);
  addOutlinedBox(gymGroup, WALL_T, ROOM_H, 7.82, -56.06, ROOM_H * 0.5, -8.47, gymWallMat);
  addOutlinedBox(gymGroup, WALL_T, ROOM_H - 2.48, 3.38, -56.06, 2.48 + (ROOM_H - 2.48) * 0.5, -2.90, gymWallMat);
  addOutlinedBox(gymGroup, WALL_T, ROOM_H, 4.58, -56.06, ROOM_H * 0.5, 1.06, gymWallMat);

  const gymSignTex = makeRoomSignTexture(
    'РАЗДЕВАЛКА',
    'СПОРТЗАЛ · ШКАФЧИКИ',
    '★',
    '#1e3a5f',
    '#f4f1ea',
    disposableTexs,
  );
  addDoorSigns(gymGroup, -55.95, -14.045, 2.95, gymSignTex, 2.45, 0.56);
  addDoorSigns(gymGroup, -55.95, -2.895, 2.95, gymSignTex, 2.45, 0.56);

  // Two interactive locker banks along the West wall
  buildLockerBankWithInteractive(gymGroup, 'school_lock_west_gym_n', -66.32, -14.0, gymLockerMat);
  buildLockerBankWithInteractive(gymGroup, 'school_lock_west_gym_s', -66.32, -2.9, gymLockerMat);

  // Two central benches leaving a wide looping passage at z in [-11.4, -5.5]
  buildChangingBench(gymGroup, -61.50, -13.60, 4.2, 0xfacc15);
  buildChangingBench(gymGroup, -61.50, -3.30, 4.2, 0x38bdf8);

  // Shower alcove at north end
  buildShowerStalls(gymGroup, -65.25, -20.18, 1, showerCurtainGymMat);

  // Sports gear & gym mat rack at south end
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-61.7, 0, 2.68);
  addOutlinedBox(rackGroup, 5.4, 1.55, 0.64, 0, 0.78, 0, darkMetalMat);
  const ballMat = makeLitMat({ color: 0xea580c });
  const ballGeo = new THREE.SphereGeometry(0.18, 12, 10);
  disposableGeos.push(ballGeo);
  for (const bx of [-1.8, -1.1, -0.4, 0.3]) {
    const ball = new THREE.Mesh(ballGeo, ballMat);
    ball.position.set(bx, 1.72, 0);
    rackGroup.add(ball);
  }
  const matMat = makeLitMat({ color: 0x2563eb });
  addOutlinedBox(rackGroup, 1.5, 0.28, 0.54, 1.55, 1.69, 0, matMat);
  gymGroup.add(rackGroup);

  addWallPoster(
    gymGroup,
    -66.82,
    2.05,
    -8.5,
    Math.PI / 2,
    makePosterTexture('СПОРТЗАЛ', 'ФОРМА ОБЯЗАТЕЛЬНА', 'НЕ ОПАЗДЫВАТЬ!', '#1e3a5f', disposableTexs),
  );
  addCeilingLamp(gymGroup, 'lamp_west_gym_1', -61.5, -15.0);
  addCeilingLamp(gymGroup, 'lamp_west_gym_2', -61.5, -8.5);
  addCeilingLamp(gymGroup, 'lamp_west_gym_3', -61.5, -2.0);
  group.add(gymGroup);

  root.add(group);
  // Ensure navGrid marks all walls/furniture cleanly even if caller didn't pre-apply
  applyWestLockerRoomNavColliders(navGrid.markSolidRect);
}
