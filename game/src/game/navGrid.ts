import wallMeta from './fpeSchoolWalls.json' with { type: 'json' };
import { applyWestLockerRoomNavColliders } from './westLockerRooms.ts';

function clampNum(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export interface SchoolNavGrid {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cell: number;
  W: number;
  H: number;
  data: Uint8Array;
  // Coarse grid for fast A* pathfinding around walls and furniture
  coarseStep: number;
  cW: number;
  cH: number;
  cWall: Uint8Array;
  isWall: (x: number, z: number) => boolean;
  isTallBlocker: (x: number, z: number) => boolean;
  isClear: (x: number, z: number, radius: number) => boolean;
  markSolidRect: (minX: number, maxX: number, minZ: number, maxZ: number) => void;
  hasLineOfSight: (x1: number, z1: number, x2: number, z2: number) => boolean;
  hasWalkableLOS: (x1: number, z1: number, x2: number, z2: number, radius?: number) => boolean;
  findNearestClearPoint: (x: number, z: number, radius?: number) => { x: number; z: number };
  findPath: (sx: number, sz: number, tx: number, tz: number) => Array<{ x: number; z: number }>;
}

// Nav grid 2-bit encoding:
// bit 0 (1) = walls & tall furniture (blocks movement AND line of sight)
// bit 1 (2) = low/mid furniture like desks, chairs, tables (blocks movement, allows LOS over them)
export function buildNavGrid(buf: ArrayBuffer | Uint8Array): SchoolNavGrid {
  const { minX, maxX, minZ, maxZ } = wallMeta;
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);

  let W = wallMeta.W;
  let H = wallMeta.H;
  let cell = wallMeta.cell;
  let raw = bytes;

  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x46 && // 'F'
    bytes[1] === 0x4e && // 'N'
    bytes[2] === 0x41 && // 'A'
    bytes[3] === 0x56    // 'V'
  ) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    W = dv.getUint16(4, true);
    H = dv.getUint16(6, true);
    cell = (maxX - minX) / W;
    raw = bytes.subarray(8, 8 + W * H);
  }

  const isWall = (x: number, z: number): boolean => {
    const gx = Math.floor((x - minX) / cell);
    const gz = Math.floor((z - minZ) / cell);
    if (gx < 0 || gx >= W || gz < 0 || gz >= H) return true;
    return (raw[gz * W + gx] & 3) !== 0;
  };

  const isTallBlocker = (x: number, z: number): boolean => {
    const gx = Math.floor((x - minX) / cell);
    const gz = Math.floor((z - minZ) / cell);
    if (gx < 0 || gx >= W || gz < 0 || gz >= H) return true;
    return (raw[gz * W + gx] & 1) !== 0;
  };

  const isClear = (x: number, z: number, radius: number): boolean => {
    const gx0 = Math.floor((x - radius - minX) / cell);
    const gx1 = Math.floor((x + radius - minX) / cell);
    const gz0 = Math.floor((z - radius - minZ) / cell);
    const gz1 = Math.floor((z + radius - minZ) / cell);
    const radSq = (radius + cell * 0.35) ** 2;
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        if (gx < 0 || gx >= W || gz < 0 || gz >= H) return false;
        if ((raw[gz * W + gx] & 3) === 0) continue;
        const cx = minX + (gx + 0.5) * cell;
        const cz = minZ + (gz + 0.5) * cell;
        const dx = cx - x;
        const dz = cz - z;
        if (dx * dx + dz * dz <= radSq) return false;
      }
    }
    return true;
  };

  let navDirty = true;

  const markSolidRect = (rx0: number, rx1: number, rz0: number, rz1: number): void => {
    const gx0 = clampNum(Math.floor((rx0 - minX) / cell), 0, W - 1);
    const gx1 = clampNum(Math.floor((rx1 - minX) / cell), 0, W - 1);
    const gz0 = clampNum(Math.floor((rz0 - minZ) / cell), 0, H - 1);
    const gz1 = clampNum(Math.floor((rz1 - minZ) / cell), 0, H - 1);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        raw[gz * W + gx] |= 1;
      }
    }
    navDirty = true;
  };

  const hasLineOfSight = (x1: number, z1: number, x2: number, z2: number): boolean => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    const steps = Math.ceil(dist / Math.max(0.18, cell));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (isTallBlocker(x1 + dx * t, z1 + dz * t)) return false;
    }
    return true;
  };

  const hasWalkableLOS = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    radius = 0.27,
  ): boolean => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return isClear(x2, z2, radius);
    const steps = Math.ceil(dist / 0.18);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!isClear(x1 + dx * t, z1 + dz * t, radius)) return false;
    }
    return true;
  };

  const findNearestClearPoint = (
    x: number,
    z: number,
    radius = 0.28,
  ): { x: number; z: number } => {
    if (isClear(x, z, radius)) return { x, z };
    for (let r = 0.22; r <= 3.6; r += 0.22) {
      const samples = 12;
      for (let k = 0; k < samples; k++) {
        const ang = (k / samples) * Math.PI * 2;
        const px = x + Math.cos(ang) * r;
        const pz = z + Math.sin(ang) * r;
        if (isClear(px, pz, radius)) return { x: px, z: pz };
      }
    }
    return { x, z };
  };

  const coarseStep = Math.max(1, Math.round(0.4 / cell));
  const cW = Math.floor(W / coarseStep);
  const cH = Math.floor(H / coarseStep);
  const cWall = new Uint8Array(cW * cH);
  const navStepWorld = cell * coarseStep;

  const rebuildNavMask = (): void => {
    for (let cz = 0; cz < cH; cz++) {
      const wz = minZ + (cz + 0.5) * navStepWorld;
      for (let cx = 0; cx < cW; cx++) {
        const wx = minX + (cx + 0.5) * navStepWorld;
        cWall[cz * cW + cx] = isClear(wx, wz, 0.25) ? 0 : 1;
      }
    }
    navDirty = false;
  };
  applyWestLockerRoomNavColliders(markSolidRect);
  rebuildNavMask();

  const totalCells = cW * cH;
  const gScore = new Float32Array(totalCells);
  const cameFrom = new Int32Array(totalCells);
  const seenStamp = new Uint32Array(totalCells);
  const closedStamp = new Uint32Array(totalCells);
  const heapIdx = new Int32Array(totalCells);
  const heapF = new Float32Array(totalCells);
  let stampCounter = 1;

  const worldToCoarse = (x: number, z: number): [number, number] => {
    const cx = clampNum(Math.floor((x - minX) / navStepWorld), 0, cW - 1);
    const cz = clampNum(Math.floor((z - minZ) / navStepWorld), 0, cH - 1);
    return [cx, cz];
  };

  const coarseToWorld = (cx: number, cz: number): { x: number; z: number } => ({
    x: minX + (cx + 0.5) * navStepWorld,
    z: minZ + (cz + 0.5) * navStepWorld,
  });

  const findNearestOpenCoarse = (cx: number, cz: number): number => {
    const startIdx = cz * cW + cx;
    if (!cWall[startIdx]) return startIdx;
    let bestIdx = startIdx;
    let bestD2 = Infinity;
    for (let r = 1; r <= 12; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nx >= cW || nz < 0 || nz >= cH) continue;
          const idx = nz * cW + nx;
          if (!cWall[idx]) {
            const d2 = dx * dx + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestIdx = idx;
            }
          }
        }
      }
      if (bestD2 < Infinity) return bestIdx;
    }
    return startIdx;
  };

  const DIRS: ReadonlyArray<[number, number, number]> = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];

  const findPath = (
    sx: number,
    sz: number,
    tx: number,
    tz: number,
  ): Array<{ x: number; z: number }> => {
    if (navDirty) rebuildNavMask();

    const safeTarget = findNearestClearPoint(tx, tz, 0.27);
    if (hasWalkableLOS(sx, sz, safeTarget.x, safeTarget.z, 0.26)) {
      return [safeTarget];
    }

    const [scx, scz] = worldToCoarse(sx, sz);
    const [tcx, tcz] = worldToCoarse(safeTarget.x, safeTarget.z);
    const start = findNearestOpenCoarse(scx, scz);
    const goal = findNearestOpenCoarse(tcx, tcz);
    if (start === goal) return [safeTarget];

    stampCounter = (stampCounter + 1) >>> 0;
    if (stampCounter === 0) {
      seenStamp.fill(0);
      closedStamp.fill(0);
      stampCounter = 1;
    }
    const stamp = stampCounter;

    const goalX = goal % cW;
    const goalZ = (goal - goalX) / cW;
    const octile = (x: number, z: number): number => {
      const adx = Math.abs(x - goalX);
      const adz = Math.abs(z - goalZ);
      const mn = adx < adz ? adx : adz;
      const mx = adx > adz ? adx : adz;
      return mx + (Math.SQRT2 - 1) * mn;
    };

    let heapSize = 0;
    const pushHeap = (idx: number, fVal: number) => {
      let i = heapSize++;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heapF[parent] <= fVal) break;
        heapIdx[i] = heapIdx[parent];
        heapF[i] = heapF[parent];
        i = parent;
      }
      heapIdx[i] = idx;
      heapF[i] = fVal;
    };
    const popHeap = (): number => {
      const top = heapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        const lastIdx = heapIdx[heapSize];
        const lastF = heapF[heapSize];
        let i = 0;
        const half = heapSize >> 1;
        while (i < half) {
          let child = (i << 1) + 1;
          const right = child + 1;
          if (right < heapSize && heapF[right] < heapF[child]) child = right;
          if (lastF <= heapF[child]) break;
          heapIdx[i] = heapIdx[child];
          heapF[i] = heapF[child];
          i = child;
        }
        heapIdx[i] = lastIdx;
        heapF[i] = lastF;
      }
      return top;
    };

    seenStamp[start] = stamp;
    gScore[start] = 0;
    cameFrom[start] = -1;
    pushHeap(start, octile(start % cW, (start - (start % cW)) / cW));

    let found = false;
    let expanded = 0;
    while (heapSize > 0 && expanded < 42000) {
      const cur = popHeap();
      if (closedStamp[cur] === stamp) continue;
      closedStamp[cur] = stamp;
      if (cur === goal) {
        found = true;
        break;
      }
      expanded++;

      const cx = cur % cW;
      const cz = (cur - cx) / cW;
      const curG = gScore[cur];

      for (let d = 0; d < DIRS.length; d++) {
        const dx = DIRS[d][0];
        const dz = DIRS[d][1];
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= cW || nz < 0 || nz >= cH) continue;
        const nIdx = nz * cW + nx;
        if (cWall[nIdx] || closedStamp[nIdx] === stamp) continue;

        if (dx !== 0 && dz !== 0) {
          if (cWall[cz * cW + nx] || cWall[nz * cW + cx]) continue;
        }

        const ng = curG + DIRS[d][2];
        if (seenStamp[nIdx] !== stamp || ng < gScore[nIdx]) {
          seenStamp[nIdx] = stamp;
          gScore[nIdx] = ng;
          cameFrom[nIdx] = cur;
          pushHeap(nIdx, ng + octile(nx, nz));
        }
      }
    }

    if (!found) {
      return [findNearestClearPoint(tx, tz, 0.27)];
    }

    const rawPts: Array<{ x: number; z: number }> = [];
    let c = goal;
    while (c !== -1 && c !== start) {
      const cx = c % cW;
      const cz = (c - cx) / cW;
      rawPts.push(coarseToWorld(cx, cz));
      c = cameFrom[c];
    }
    rawPts.reverse();
    if (rawPts.length === 0) return [safeTarget];

    rawPts[rawPts.length - 1] = safeTarget;

    const smoothed: Array<{ x: number; z: number }> = [];
    let anchorX = sx;
    let anchorZ = sz;
    let idx = 0;
    while (idx < rawPts.length) {
      let furthest = idx;
      const maxLook = Math.min(rawPts.length - 1, idx + 18);
      for (let probe = maxLook; probe > idx; probe--) {
        if (hasWalkableLOS(anchorX, anchorZ, rawPts[probe].x, rawPts[probe].z, 0.25)) {
          furthest = probe;
          break;
        }
      }
      const chosen = rawPts[furthest];
      smoothed.push(chosen);
      anchorX = chosen.x;
      anchorZ = chosen.z;
      idx = furthest + 1;
    }

    return smoothed.length > 0 ? smoothed : [safeTarget];
  };

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cell,
    W,
    H,
    data: raw,
    coarseStep,
    cW,
    cH,
    cWall,
    isWall,
    isTallBlocker,
    isClear,
    markSolidRect,
    hasLineOfSight,
    hasWalkableLOS,
    findNearestClearPoint,
    findPath,
  };
}
