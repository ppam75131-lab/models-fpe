// Exact multi-floor staircase & mezzanine balcony geometry extracted from fpe_school.glb
// Covers the grand Library staircase (y = 0 -> 4.08), Library 2F->3F staircase (y = 4.08 -> 8.40) + 3rd-floor balcony,
// and the Main Stairwell (y = 0 -> 4.50 -> 9.01)

export interface StairRegion {
  id: string;
  kind: 'slope' | 'flat';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  // Optional tie-break priority when a slope overlaps a flat landing/balcony
  priority?: number;
  // For flat regions
  y?: number;
  // For slope regions
  axis?: 'x' | 'z';
  startCoord?: number; // coordinate where y === startY
  endCoord?: number; // coordinate where y === endY
  startY?: number;
  endY?: number;
  // Connected zone label for smart teacher routing
  group: 'library' | 'stairwell';
  // True if accessible directly from ground floor (y ≈ 0)
  groundEntry?: boolean;
  // Optional soft entrance apron along the bottom step (so ground-floor navGrid never blocks step #1)
  entryMinX?: number;
  entryMaxX?: number;
  entryMinZ?: number;
  entryMaxZ?: number;
}

// Library grand staircase (1F -> 2F, col_Library, exact GLB coords)
export const LIBRARY_STAIRS_BOTTOM_ENTRY = { x: 21.86, z: -96.55 };
export const LIBRARY_STAIRS_TOP_ENTRY = { x: 21.86, z: -103.85 };
export const LIBRARY_STAIRS_MID_POINT = { x: 21.86, z: -100.45 };

// Library upper staircase (2F -> 3F, col_Library, exact GLB coords)
export const LIBRARY_2F_STAIRS_BOTTOM_ENTRY = { x: 10.55, z: -100.55 };
export const LIBRARY_2F_STAIRS_MID_POINT = { x: 10.55, z: -105.05 };
export const LIBRARY_2F_STAIRS_TOP_ENTRY = { x: 10.55, z: -108.10 };

// Main stairwell (col_stairs, exact GLB coords)
export const MAIN_STAIRS_BOTTOM_ENTRY = { x: -2.35, z: -35.14 };
export const MAIN_STAIRS_TOP_ENTRY = { x: 4.35, z: -37.7 };

export const STAIR_REGIONS: readonly StairRegion[] = [
  // --- LIBRARY GRAND STAIRCASE (ascending along -Z from y=0 to y=4.08) ---
  {
    id: 'lib_lower',
    kind: 'slope',
    group: 'library',
    minX: 20.42,
    maxX: 23.30,
    minZ: -99.44,
    maxZ: -97.10,
    axis: 'z',
    startCoord: -97.19,
    endCoord: -99.44,
    startY: 0,
    endY: 2.30,
    groundEntry: true,
    entryMinX: 20.48,
    entryMaxX: 23.24,
    entryMinZ: -99.44,
    entryMaxZ: -96.45,
  },
  {
    id: 'lib_landing',
    kind: 'flat',
    group: 'library',
    minX: 20.42,
    maxX: 23.30,
    minZ: -101.48,
    maxZ: -99.44,
    y: 2.30,
  },
  {
    id: 'lib_upper',
    kind: 'slope',
    group: 'library',
    minX: 20.42,
    maxX: 23.30,
    minZ: -103.10,
    maxZ: -101.45,
    axis: 'z',
    startCoord: -101.45,
    endCoord: -103.02,
    startY: 2.30,
    endY: 4.08,
  },

  // --- LIBRARY 2ND FLOOR MEZZANINE BALCONY (y = 4.08, wrapping around wooden railing) ---
  // North walkway (connects grand stairs at x∈[20.42..23.30]; stops cleanly at the side wall of the 2F->3F stairs x=11.35)
  {
    id: 'lib_balcony_n',
    kind: 'flat',
    group: 'library',
    minX: 11.35,
    maxX: 27.85,
    minZ: -106.45,
    maxZ: -103.05,
    y: 4.08,
  },
  // West walkway (leads cleanly right up to the foot of the 2F->3F staircase at z=-101.20)
  {
    id: 'lib_balcony_w',
    kind: 'flat',
    group: 'library',
    minX: 9.35,
    maxX: 11.88,
    minZ: -101.28,
    maxZ: -84.75,
    y: 4.08,
  },
  // East walkway
  {
    id: 'lib_balcony_e',
    kind: 'flat',
    group: 'library',
    minX: 25.18,
    maxX: 27.85,
    minZ: -106.45,
    maxZ: -84.75,
    y: 4.08,
  },
  // South walkway
  {
    id: 'lib_balcony_s',
    kind: 'flat',
    group: 'library',
    minX: 9.35,
    maxX: 27.85,
    minZ: -87.88,
    maxZ: -84.75,
    y: 4.08,
  },

  // --- LIBRARY 2F -> 3F STAIRCASE (West walkway, ascending along -Z from y=4.08 to y=8.40) ---
  {
    id: 'lib_2f_lower',
    kind: 'slope',
    group: 'library',
    priority: 2,
    minX: 9.75,
    maxX: 11.35,
    minZ: -104.22,
    maxZ: -101.18,
    axis: 'z',
    startCoord: -101.25,
    endCoord: -104.22,
    startY: 4.08,
    endY: 7.05,
  },
  {
    id: 'lib_2f_landing',
    kind: 'flat',
    group: 'library',
    priority: 2,
    minX: 9.75,
    maxX: 11.35,
    minZ: -105.96,
    maxZ: -104.20,
    y: 7.05,
  },
  {
    id: 'lib_2f_upper',
    kind: 'slope',
    group: 'library',
    priority: 2,
    minX: 9.75,
    maxX: 11.35,
    minZ: -107.62,
    maxZ: -105.92,
    axis: 'z',
    startCoord: -105.94,
    endCoord: -107.30,
    startY: 7.05,
    endY: 8.40,
  },

  // --- LIBRARY 3RD FLOOR BALCONY (y = 8.40, outer perimeter surrounding atrium railing x∈[8.39..28.86], z∈[-107.54..-83.72]) ---
  // North walkway (meets the exact open railing gap at x∈[9.60..11.60], z≈-107.40)
  {
    id: 'lib_3f_n',
    kind: 'flat',
    group: 'library',
    minX: 3.90,
    maxX: 33.35,
    minZ: -119.70,
    maxZ: -107.52,
    y: 8.40,
  },
  // West walkway
  {
    id: 'lib_3f_w',
    kind: 'flat',
    group: 'library',
    minX: 3.90,
    maxX: 8.32,
    minZ: -119.70,
    maxZ: -71.50,
    y: 8.40,
  },
  // East walkway
  {
    id: 'lib_3f_e',
    kind: 'flat',
    group: 'library',
    minX: 28.92,
    maxX: 33.35,
    minZ: -119.70,
    maxZ: -71.50,
    y: 8.40,
  },
  // South walkway
  {
    id: 'lib_3f_s',
    kind: 'flat',
    group: 'library',
    minX: 3.90,
    maxX: 33.35,
    minZ: -83.68,
    maxZ: -71.50,
    y: 8.40,
  },

  // --- MAIN SCHOOL STAIRWELL (col_stairs: y=0 -> 4.50 -> 9.01) ---
  {
    id: 'main_lower',
    kind: 'slope',
    group: 'stairwell',
    minX: -1.78,
    maxX: 3.12,
    minZ: -36.42,
    maxZ: -33.86,
    axis: 'x',
    startCoord: -1.70,
    endCoord: 3.07,
    startY: 0,
    endY: 4.50,
    groundEntry: true,
    entryMinX: -2.25,
    entryMaxX: 3.12,
    entryMinZ: -36.42,
    entryMaxZ: -33.86,
  },
  {
    id: 'main_landing',
    kind: 'flat',
    group: 'stairwell',
    minX: 3.07,
    maxX: 5.75,
    minZ: -41.52,
    maxZ: -33.86,
    y: 4.50,
  },
  {
    id: 'main_upper',
    kind: 'slope',
    group: 'stairwell',
    minX: -1.75,
    maxX: 3.12,
    minZ: -41.52,
    maxZ: -38.55,
    axis: 'x',
    startCoord: 3.07,
    endCoord: -1.70,
    startY: 4.50,
    endY: 9.01,
  },
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function getRegionY(r: StairRegion, x: number, z: number): number {
  if (r.kind === 'flat') return r.y ?? 0;
  const c = r.axis === 'x' ? x : z;
  const sc = r.startCoord ?? 0;
  const ec = r.endCoord ?? 1;
  const t = clamp01((c - sc) / (ec - sc));
  return (r.startY ?? 0) + t * ((r.endY ?? 0) - (r.startY ?? 0));
}

export interface FloorSample {
  y: number;
  region: StairRegion | null;
  onSlope: boolean;
  onUpperFloor: boolean;
}

/**
 * Finds the best matching elevated stair or balcony surface near (x, z)
 * reachable from the actor's current elevation `curY` (prevents snapping
 * straight up onto a 2nd-floor balcony from the ground floor beneath it!).
 */
export function sampleSchoolElevation(x: number, z: number, curY: number): FloorSample {
  const maxStepUp = curY < 0.35 ? 0.95 : 1.15;
  const maxDropDown = curY < 0.35 ? 0.4 : 1.15;

  let best: StairRegion | null = null;
  let bestY = 0;
  let bestPriority = -1;
  let bestDelta = Infinity;

  for (let i = 0; i < STAIR_REGIONS.length; i++) {
    const r = STAIR_REGIONS[i];
    if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) continue;
    const ry = getRegionY(r, x, z);
    const delta = ry - curY;
    if (delta > maxStepUp || delta < -maxDropDown) continue;
    const absD = Math.abs(delta);
    const prio = r.priority ?? (r.kind === 'slope' ? 1 : 0);
    if (
      best === null ||
      absD < bestDelta - 0.14 ||
      (Math.abs(absD - bestDelta) <= 0.14 && prio > bestPriority)
    ) {
      bestDelta = absD;
      bestPriority = prio;
      best = r;
      bestY = ry;
    }
  }

  if (!best) {
    // Allow staying smoothly on ground floor when below 0.65m
    return {
      y: 0,
      region: null,
      onSlope: false,
      onUpperFloor: false,
    };
  }

  return {
    y: bestY,
    region: best,
    onSlope: best.kind === 'slope',
    onUpperFloor: bestY > 0.35,
  };
}

/**
 * Returns true if (x, z) lies inside a ground-floor stair entrance apron so the
 * ground-floor navGrid never blocks the player or teacher from stepping onto step #1.
 */
export function isInStairGroundEntry(x: number, z: number): boolean {
  for (let i = 0; i < STAIR_REGIONS.length; i++) {
    const r = STAIR_REGIONS[i];
    if (!r.groundEntry) continue;
    const x0 = r.entryMinX ?? r.minX;
    const x1 = r.entryMaxX ?? r.maxX;
    const z0 = r.entryMinZ ?? r.minZ;
    const z1 = r.entryMaxZ ?? r.maxZ;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
  }
  return false;
}

/**
 * Returns true when (x, z) is cleanly walkable on the elevated stair/balcony
 * structure starting from `curY` (including capsule inset margin `r`).
 */
export function isElevatedSpotWalkable(x: number, z: number, curY: number, radius = 0.16): boolean {
  // Check the center AND 4 cardinal perimeter probes for smooth railing/wall containment
  const center = sampleSchoolElevation(x, z, curY);
  if (center.region === null) {
    // Allow stepping cleanly back onto the ground floor from the bottom of a ground-entry stair
    return curY < 0.72;
  }

  // Slight inset keeps characters from visually clipping through the wooden railing or outer bookshelves
  const probes: ReadonlyArray<[number, number]> = [
    [x + radius, z],
    [x - radius, z],
    [x, z + radius],
    [x, z - radius],
  ];
  for (let i = 0; i < probes.length; i++) {
    const [px, pz] = probes[i];
    const s = sampleSchoolElevation(px, pz, center.y);
    if (s.region === null && center.y > 0.68) {
      return false;
    }
  }
  return true;
}

/**
 * Guides an AI enemy smoothly across all 3 Library levels:
 *   0: Ground floor (y < 2.2)
 *   1: 2nd-floor balcony (2.2 <= y < 6.2) via the grand staircase (x ≈ 21.86)
 *   2: 3rd-floor balcony (y >= 6.2) via the 2F->3F staircase (x ≈ 10.55)
 */
export function getLibraryStairWaypoint(
  ex: number,
  ez: number,
  ey: number,
  tx: number,
  tz: number,
  ty: number,
): { x: number; z: number } | null {
  const inLibraryArea = (x: number, z: number) =>
    x >= 3.5 && x <= 34.0 && z >= -120.5 && z <= -71.0;

  const levelOf = (y: number) => (y >= 6.2 ? 2 : y >= 2.2 ? 1 : 0);
  const eLvl = levelOf(ey);
  const tLvl = levelOf(ty);

  // Pick shortest corner around an atrium opening when enemy & target share an upper balcony
  const routeAroundAtrium = (
    corners: ReadonlyArray<{ x: number; z: number }>,
    westLimit: number,
    eastLimit: number,
    northLimit: number,
    southLimit: number,
  ): { x: number; z: number } | null => {
    const sameSide =
      (ex < westLimit && tx < westLimit) ||
      (ex > eastLimit && tx > eastLimit) ||
      (ez < northLimit && tz < northLimit) ||
      (ez > southLimit && tz > southLimit);
    if (sameSide) return null;

    let best = corners[0];
    let bestScore = Infinity;
    for (const c of corners) {
      const d1 = Math.hypot(c.x - ex, c.z - ez);
      const d2 = Math.hypot(tx - c.x, tz - c.z);
      const alongWalkway =
        (Math.abs(ex - c.x) < 3.0 && (ex < westLimit + 0.5 || ex > eastLimit - 0.5)) ||
        (Math.abs(ez - c.z) < 3.2 && (ez < northLimit + 0.5 || ez > southLimit - 0.5));
      const score = d1 + d2 + (alongWalkway ? 0 : 14);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return Math.hypot(best.x - ex, best.z - ez) > 0.7 ? best : null;
  };

  if (eLvl === tLvl) {
    if (eLvl === 1 && inLibraryArea(ex, ez) && inLibraryArea(tx, tz)) {
      // On 2F, North walkway stops at x=11.35 (solid 2F->3F stairs), so route via South/East/West corners
      return routeAroundAtrium(
        [
          { x: 10.6, z: -86.3 }, // SW
          { x: 26.5, z: -86.3 }, // SE
          { x: 26.5, z: -104.8 }, // NE
        ],
        12.1,
        25.0,
        -102.9,
        -88.1,
      );
    }
    if (eLvl === 2 && inLibraryArea(ex, ez) && inLibraryArea(tx, tz)) {
      return routeAroundAtrium(
        [
          { x: 6.2, z: -112.0 }, // NW
          { x: 31.0, z: -112.0 }, // NE
          { x: 6.2, z: -78.5 }, // SW
          { x: 31.0, z: -78.5 }, // SE
        ],
        8.4,
        28.8,
        -107.4,
        -83.7,
      );
    }
    return null;
  }

  // Ground -> 2F (or 3F via 2F)
  if (eLvl === 0 && tLvl >= 1) {
    if (!inLibraryArea(tx, tz)) return null;
    if (ez > -97.15 || ex < 20.3 || ex > 23.4) {
      return LIBRARY_STAIRS_BOTTOM_ENTRY;
    }
    if (ez > -100.3) return LIBRARY_STAIRS_MID_POINT;
    return LIBRARY_STAIRS_TOP_ENTRY;
  }

  // 2F -> Ground
  if (eLvl === 1 && tLvl === 0) {
    if (ex < 20.3 || ex > 23.4 || ez < -103.4) {
      if (ez > -102.7) {
        if (ex < 13.0) return { x: 10.6, z: -86.3 };
        if (ex > 24.8) return { x: 26.5, z: -104.8 };
        return { x: 26.5, z: -86.3 };
      }
      return LIBRARY_STAIRS_TOP_ENTRY;
    }
    if (ez < -100.4) return LIBRARY_STAIRS_MID_POINT;
    return LIBRARY_STAIRS_BOTTOM_ENTRY;
  }

  // 2F -> 3F
  if (eLvl === 1 && tLvl === 2) {
    if (!inLibraryArea(tx, tz)) return null;
    if (ex < 9.75 || ex > 11.4 || ez > -100.3) {
      if (ez < -102.8) return { x: 26.5, z: -104.8 };
      if (ex > 12.1 && ez > -88.2) return { x: 10.6, z: -86.3 };
      if (ex > 12.1) return { x: 26.5, z: -86.3 };
      return LIBRARY_2F_STAIRS_BOTTOM_ENTRY;
    }
    if (ez > -105.0) return LIBRARY_2F_STAIRS_MID_POINT;
    return LIBRARY_2F_STAIRS_TOP_ENTRY;
  }

  // 3F -> 2F (or Ground via 2F)
  if (eLvl === 2 && tLvl <= 1) {
    if (ex < 9.75 || ex > 11.4 || ez < -108.5) {
      if (ez > -107.4) {
        return ex < 18.5 ? { x: 6.2, z: -112.0 } : { x: 31.0, z: -112.0 };
      }
      return LIBRARY_2F_STAIRS_TOP_ENTRY;
    }
    if (ez < -105.1) return LIBRARY_2F_STAIRS_MID_POINT;
    return LIBRARY_2F_STAIRS_BOTTOM_ENTRY;
  }

  return null;
}

/**
 * Returns true if the given world point lies within the Library's 2nd floor mezzanine or grand staircase.
 */
export function isOnLibraryUpperStructure(y: number): boolean {
  return y > 0.35;
}
