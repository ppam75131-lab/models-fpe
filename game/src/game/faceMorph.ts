import * as THREE from 'three';

const CLOSED_EYE_KEYS = new Set([
  'blink',
  'blink2',
  'blink3',
  'blink4',
  'xd',
  'xd2',
  'ded',
  'bubblexx',
]);

/**
 * Activate the glTF shape-key(s) that bring a stacked eye or mouth decal plane
 * from inside the head mesh out onto the front surface of the face.
 *
 * Across all FPE character GLBs, the base geometry (morph weight = 0) stores
 * stacked decal planes tucked near z ≈ 0 inside the head. Each primitive has
 * exact morph target(s) (2 for eyes: L & R; 1 for mouths) with strong +Z delta.
 */
export function activateFaceDecalMorphs(mesh: THREE.Mesh, isEye: boolean): number[] {
  const posMorphs = mesh.geometry?.morphAttributes?.position;
  if (!posMorphs || posMorphs.length === 0) return [];

  if (!mesh.morphTargetInfluences || mesh.morphTargetInfluences.length !== posMorphs.length) {
    mesh.updateMorphTargets();
  }
  const influences = mesh.morphTargetInfluences;
  if (!influences || influences.length === 0) return [];

  const scored: Array<{ index: number; avgDz: number }> = [];
  for (let ti = 0; ti < posMorphs.length; ti++) {
    const attr = posMorphs[ti];
    if (!attr) continue;
    let sumDz = 0;
    let movedCount = 0;
    for (let vi = 0; vi < attr.count; vi++) {
      const dx = attr.getX(vi);
      const dy = attr.getY(vi);
      const dz = attr.getZ(vi);
      if (Math.hypot(dx, dy, dz) > 0.005) {
        sumDz += dz;
        movedCount++;
      }
    }
    if (movedCount > 0) {
      const avgDz = sumDz / movedCount;
      if (avgDz > 0.02) {
        scored.push({ index: ti, avgDz });
      }
    }
  }

  for (let i = 0; i < influences.length; i++) {
    influences[i] = 0;
  }

  scored.sort((a, b) => b.avgDz - a.avgDz);
  const picked = scored.slice(0, isEye ? 2 : 1).map((entry) => entry.index);
  for (const idx of picked) {
    influences[idx] = 1;
  }
  return picked;
}

/**
 * Matches the main character head pupil cylinder (`pupils` / `pupil`), while
 * deliberately excluding accessory meshes like `compasspupil` and `catPupils`.
 */
export function isHeadPupilMesh(mesh: THREE.Mesh): boolean {
  const parentName = (mesh.parent?.name || '').toLowerCase();
  const objName = (mesh.name || '').toLowerCase();
  return /^pupils?(\d|_|$)/.test(parentName) || /^pupils?(\d|_|$)/.test(objName);
}

export function shouldHidePupilsForEye(eyeKey: string): boolean {
  const norm = eyeKey.toLowerCase().replace(/[^a-z0-9]/g, '');
  return CLOSED_EYE_KEYS.has(norm);
}

/**
 * Consistent depth layering order so decals never Z-fight the head or cover pupils:
 * head (0) < eyes & mouths (-1) < pupils (-3).
 */
export function applyFaceDecalMaterialSettings(
  mat: THREE.MeshBasicMaterial,
  alphaTest = 0.35,
): void {
  mat.side = THREE.DoubleSide;
  mat.alphaTest = alphaTest;
  mat.transparent = false;
  mat.depthWrite = true;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -1;
}

export function applyPupilMaterialSettings(mat: THREE.MeshBasicMaterial): void {
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -3;
  mat.polygonOffsetUnits = -3;
}
