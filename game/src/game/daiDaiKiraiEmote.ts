export type DaiDaiExpression =
  | 'confident'
  | 'cute'
  | 'shadow'
  | 'grin'
  | 'psycho';

export interface Vec3Tuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface DaiDaiKiraiPose {
  phase:
    | 'intro'
    | 'pose_a'
    | 'swish_ab'
    | 'pose_b'
    | 'hop_bc'
    | 'pose_c'
    | 'side_turn'
    | 'recap_a'
    | 'recap_b'
    | 'recap_c'
    | 'reset_cut'
    | 'v2_a'
    | 'v2_swish'
    | 'v2_b'
    | 'v2_hop'
    | 'v2_c'
    | 'dark_c'
    | 'dark_a'
    | 'chara_grin'
    | 'finale_lunge'
    | 'finale_slash'
    | 'outro_tremble';
  rootYaw: number;
  hipOffsetY: number;
  hipOffsetX: number;
  hipOffsetZ: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  upperArmL: Vec3Tuple;
  foreArmL: Vec3Tuple;
  upperArmR: Vec3Tuple;
  foreArmR: Vec3Tuple;
  thighL: Vec3Tuple;
  shinL: Vec3Tuple;
  thighR: Vec3Tuple;
  shinR: Vec3Tuple;
  expression: DaiDaiExpression;
  skirtFlare: number;
  bounceIntensity: number;
  hitImpulse: number;
}

export const DAI_DAI_KIRAI_DURATION = 18.0;
const BEAT_PERIOD = 0.4375;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function easeOutBack(t: number, overshoot = 1.15): number {
  const c = clamp01(t) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

function v3(x: number, y: number, z: number): Vec3Tuple {
  return { x, y, z };
}

function normV3(v: Vec3Tuple): Vec3Tuple {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return v3(0, -1, 0);
  return v3(v.x / len, v.y / len, v.z / len);
}

function lerpV3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return normV3(v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)));
}

function blendPose(a: DaiDaiKiraiPose, b: DaiDaiKiraiPose, t: number): DaiDaiKiraiPose {
  const u = clamp01(t);
  return {
    phase: u < 0.5 ? a.phase : b.phase,
    rootYaw: lerp(a.rootYaw, b.rootYaw, u),
    hipOffsetY: lerp(a.hipOffsetY, b.hipOffsetY, u),
    hipOffsetX: lerp(a.hipOffsetX, b.hipOffsetX, u),
    hipOffsetZ: lerp(a.hipOffsetZ, b.hipOffsetZ, u),
    torsoPitch: lerp(a.torsoPitch, b.torsoPitch, u),
    torsoYaw: lerp(a.torsoYaw, b.torsoYaw, u),
    torsoRoll: lerp(a.torsoRoll, b.torsoRoll, u),
    headPitch: lerp(a.headPitch, b.headPitch, u),
    headYaw: lerp(a.headYaw, b.headYaw, u),
    headRoll: lerp(a.headRoll, b.headRoll, u),
    upperArmL: lerpV3(a.upperArmL, b.upperArmL, u),
    foreArmL: lerpV3(a.foreArmL, b.foreArmL, u),
    upperArmR: lerpV3(a.upperArmR, b.upperArmR, u),
    foreArmR: lerpV3(a.foreArmR, b.foreArmR, u),
    thighL: lerpV3(a.thighL, b.thighL, u),
    shinL: lerpV3(a.shinL, b.shinL, u),
    thighR: lerpV3(a.thighR, b.thighR, u),
    shinR: lerpV3(a.shinR, b.shinR, u),
    expression: u < 0.5 ? a.expression : b.expression,
    skirtFlare: lerp(a.skirtFlare, b.skirtFlare, u),
    bounceIntensity: lerp(a.bounceIntensity, b.bounceIntensity, u),
    hitImpulse: lerp(a.hitImpulse, b.hitImpulse, u),
  };
}

function makePoseA(phase: DaiDaiKiraiPose['phase'], localT: number, intense: boolean): DaiDaiKiraiPose {
  const beat = Math.sin((localT / BEAT_PERIOD) * Math.PI * 2);
  const pulse = Math.abs(Math.sin((localT / BEAT_PERIOD) * Math.PI));
  const dip = -0.04 - pulse * (intense ? 0.065 : 0.048);
  const sway = (intense ? 0.055 : 0.04) * beat;
  const flexBounce = beat * (intense ? 0.09 : 0.06);

  return {
    phase,
    rootYaw: intense ? -0.18 : -0.12,
    hipOffsetY: dip,
    hipOffsetX: -0.05 + sway,
    hipOffsetZ: 0.0,
    torsoPitch: (intense ? 0.09 : -0.03) + pulse * 0.04,
    torsoYaw: -0.26 + sway * 1.4,
    torsoRoll: (intense ? 0.14 : 0.1) + beat * 0.05,
    headPitch: (intense ? 0.24 : 0.06) + pulse * 0.05,
    headYaw: -0.46 + beat * 0.06,
    headRoll: (intense ? -0.12 : -0.08) - beat * 0.04,
    upperArmR: normV3(v3(-0.96, 0.2 + flexBounce, 0.22)),
    foreArmR: normV3(v3(0.32, 0.92, 0.28 + pulse * 0.06)),
    upperArmL: normV3(v3(0.84, -0.42 - pulse * 0.08, -0.08)),
    foreArmL: normV3(v3(-0.56, -0.66, 0.34)),
    thighR: normV3(v3(-0.22, -0.94, 0.18 + pulse * 0.08)),
    shinR: normV3(v3(-0.08, -0.98, -0.14 - pulse * 0.08)),
    thighL: normV3(v3(0.18, -0.95, -0.06 + pulse * 0.06)),
    shinL: normV3(v3(0.08, -0.98, -0.1 - pulse * 0.06)),
    expression: intense ? 'shadow' : 'confident',
    skirtFlare: 0.14 + pulse * 0.08,
    bounceIntensity: 0.35 + pulse * 0.35,
    hitImpulse: 0,
  };
}

function makeSwishAB(phase: DaiDaiKiraiPose['phase'], u: number): DaiDaiKiraiPose {
  const s = smoothstep(u);
  return {
    phase,
    rootYaw: lerp(-0.1, 0.06, s),
    hipOffsetY: -0.055 - Math.sin(s * Math.PI) * 0.03,
    hipOffsetX: lerp(-0.03, 0.03, s),
    hipOffsetZ: 0.02,
    torsoPitch: 0.08,
    torsoYaw: lerp(-0.22, 0.22, s),
    torsoRoll: lerp(0.06, -0.06, s),
    headPitch: 0.06,
    headYaw: lerp(-0.24, 0.04, s),
    headRoll: lerp(-0.06, 0.08, s),
    upperArmR: normV3(v3(lerp(-0.4, 0.35, s), -0.35, 0.85)),
    foreArmR: normV3(v3(lerp(0.65, 0.88, s), 0.38, 0.36)),
    upperArmL: normV3(v3(0.45, -0.45, 0.72)),
    foreArmL: normV3(v3(0.28, 0.72, 0.54)),
    thighR: normV3(v3(-0.12, -0.96, 0.12)),
    shinR: normV3(v3(-0.04, -0.99, -0.1)),
    thighL: normV3(v3(0.12, -0.96, 0.04)),
    shinL: normV3(v3(0.04, -0.99, -0.1)),
    expression: 'cute',
    skirtFlare: 0.22,
    bounceIntensity: 0.6,
    hitImpulse: 0.12,
  };
}

function makePoseB(phase: DaiDaiKiraiPose['phase'], localT: number, intense: boolean): DaiDaiKiraiPose {
  const beat = Math.sin((localT / BEAT_PERIOD) * Math.PI * 2);
  const half = Math.sin((localT / (BEAT_PERIOD * 2)) * Math.PI * 2);
  const pulse = Math.abs(Math.sin((localT / BEAT_PERIOD) * Math.PI));

  return {
    phase,
    rootYaw: half * 0.08,
    hipOffsetY: -0.025 - pulse * (intense ? 0.06 : 0.045),
    hipOffsetX: 0.06 * half,
    hipOffsetZ: 0.0,
    torsoPitch: (intense ? 0.06 : -0.05) + pulse * 0.04,
    torsoYaw: half * 0.12,
    torsoRoll: -0.14 + half * 0.06,
    headPitch: (intense ? 0.22 : -0.06) + pulse * 0.05,
    headYaw: half * 0.1,
    headRoll: 0.16 - half * 0.08,
    upperArmR: normV3(v3(-0.74, 0.64 + beat * 0.06, 0.18)),
    foreArmR: normV3(v3(0.32, -0.78 + beat * 0.08, 0.42)),
    upperArmL: normV3(v3(0.92, -0.1 + beat * 0.06, 0.26)),
    foreArmL: normV3(v3(-0.24, 0.94, 0.22)),
    thighR: normV3(v3(0.08 + half * 0.06, -0.96, 0.16 + pulse * 0.06)),
    shinR: normV3(v3(-0.14, -0.97, -0.16 - pulse * 0.06)),
    thighL: normV3(v3(-0.08 + half * 0.06, -0.96, 0.1 + pulse * 0.06)),
    shinL: normV3(v3(0.12, -0.97, -0.14 - pulse * 0.06)),
    expression: intense ? 'shadow' : 'cute',
    skirtFlare: 0.2 + pulse * 0.08,
    bounceIntensity: 0.4 + pulse * 0.35,
    hitImpulse: 0,
  };
}

function makeHopBC(phase: DaiDaiKiraiPose['phase'], u: number): DaiDaiKiraiPose {
  const arc = Math.sin(clamp01(u) * Math.PI);
  return {
    phase,
    rootYaw: 0,
    hipOffsetY: arc * 0.24 - 0.02,
    hipOffsetX: 0,
    hipOffsetZ: 0.04 * arc,
    torsoPitch: -0.06 * arc,
    torsoYaw: 0,
    torsoRoll: 0.04 * arc,
    headPitch: -0.1 * arc,
    headYaw: 0,
    headRoll: -0.06 * arc,
    upperArmR: normV3(v3(-0.98, 0.16 + 0.1 * arc, 0.18)),
    foreArmR: normV3(v3(-0.94, 0.28, 0.22)),
    upperArmL: normV3(v3(0.98, 0.16 + 0.1 * arc, 0.18)),
    foreArmL: normV3(v3(0.94, 0.28, 0.22)),
    thighR: normV3(v3(-0.1, -0.98, 0.12)),
    shinR: normV3(v3(-0.04, -0.98, -0.12)),
    thighL: normV3(v3(0.16, -0.82, 0.34)),
    shinL: normV3(v3(0.12, -0.42, -0.88)),
    expression: 'cute',
    skirtFlare: 0.36 * arc + 0.12,
    bounceIntensity: 0.9,
    hitImpulse: 0.15 * arc,
  };
}

function makePoseC(phase: DaiDaiKiraiPose['phase'], localT: number, intense: boolean): DaiDaiKiraiPose {
  const beat = Math.sin((localT / BEAT_PERIOD) * Math.PI * 2);
  const pulse = Math.abs(Math.sin((localT / BEAT_PERIOD) * Math.PI));

  return {
    phase,
    rootYaw: 0.05 * beat,
    hipOffsetY: -0.065 - pulse * (intense ? 0.065 : 0.045),
    hipOffsetX: -0.02 + beat * 0.03,
    hipOffsetZ: 0.03,
    torsoPitch: (intense ? 0.3 : 0.22) + pulse * 0.05,
    torsoYaw: beat * 0.07,
    torsoRoll: -0.08 + beat * 0.05,
    headPitch: (intense ? 0.34 : 0.24) + pulse * 0.04,
    headYaw: 0.04,
    headRoll: 0.1 - beat * 0.05,
    upperArmR: normV3(v3(-0.74, -0.62 + pulse * 0.06, 0.26)),
    foreArmR: normV3(v3(-0.62, -0.42, 0.66)),
    upperArmL: normV3(v3(0.74, -0.62 + pulse * 0.06, 0.26)),
    foreArmL: normV3(v3(0.62, -0.42, 0.66)),
    thighL: normV3(v3(-0.34, -0.88, 0.32)),
    shinL: normV3(v3(-0.26, -0.94, -0.18)),
    thighR: normV3(v3(0.24, -0.93, -0.16)),
    shinR: normV3(v3(0.22, -0.96, -0.12)),
    expression: 'shadow',
    skirtFlare: 0.28 + pulse * 0.06,
    bounceIntensity: 0.35 + pulse * 0.25,
    hitImpulse: 0,
  };
}

function makeSideTurn(phase: DaiDaiKiraiPose['phase'], localT: number): DaiDaiKiraiPose {
  const pulse = Math.abs(Math.sin(localT * 10));
  return {
    phase,
    rootYaw: -1.12,
    hipOffsetY: -0.05 - pulse * 0.02,
    hipOffsetX: 0,
    hipOffsetZ: 0,
    torsoPitch: 0.14,
    torsoYaw: -0.16,
    torsoRoll: 0.04,
    headPitch: 0.12,
    headYaw: -0.22,
    headRoll: -0.04,
    upperArmR: normV3(v3(-0.25, -0.88, 0.36)),
    foreArmR: normV3(v3(0.22, 0.15, 0.94)),
    upperArmL: normV3(v3(0.18, -0.88, -0.28)),
    foreArmL: normV3(v3(-0.18, -0.12, -0.92)),
    thighR: normV3(v3(-0.08, -0.94, 0.26)),
    shinR: normV3(v3(-0.04, -0.98, -0.18)),
    thighL: normV3(v3(0.08, -0.96, -0.18)),
    shinL: normV3(v3(0.04, -0.98, -0.16)),
    expression: 'shadow',
    skirtFlare: 0.18,
    bounceIntensity: 0.45,
    hitImpulse: 0.08,
  };
}

function makeFinaleLunge(phase: DaiDaiKiraiPose['phase'], u: number): DaiDaiKiraiPose {
  const pop = easeOutBack(u, 1.35);
  return {
    phase,
    rootYaw: 0.12,
    hipOffsetY: -0.11 - 0.04 * pop,
    hipOffsetX: -0.04,
    hipOffsetZ: 0.12 * pop,
    torsoPitch: 0.36,
    torsoYaw: -0.28,
    torsoRoll: -0.14,
    headPitch: 0.18,
    headYaw: 0.18,
    headRoll: -0.22,
    upperArmR: normV3(v3(-0.88, 0.34, 0.32)),
    foreArmR: normV3(v3(-0.34, 0.32, 0.88)),
    upperArmL: normV3(v3(0.76, -0.58, 0.3)),
    foreArmL: normV3(v3(0.68, -0.44, 0.58)),
    thighR: normV3(v3(-0.28, -0.78, 0.56)),
    shinR: normV3(v3(-0.1, -0.92, -0.34)),
    thighL: normV3(v3(0.32, -0.84, -0.42)),
    shinL: normV3(v3(0.18, -0.94, -0.24)),
    expression: 'psycho',
    skirtFlare: 0.32,
    bounceIntensity: 0.9,
    hitImpulse: 0.55 * pop,
  };
}

function makeFinaleSlash(
  phase: DaiDaiKiraiPose['phase'],
  localT: number,
  trembleAmount: number,
): DaiDaiKiraiPose {
  const jx = Math.sin(localT * 58) * 0.04 * trembleAmount;
  const jy = Math.cos(localT * 49) * 0.03 * trembleAmount;
  const jz = Math.sin(localT * 67) * 0.05 * trembleAmount;
  return {
    phase,
    rootYaw: -0.22,
    hipOffsetY: -0.17 + jy * 0.3,
    hipOffsetX: -0.06 + jx * 0.3,
    hipOffsetZ: 0.14,
    torsoPitch: 0.42,
    torsoYaw: 0.38 + jz,
    torsoRoll: 0.16 + jx,
    headPitch: 0.12 - jy,
    headYaw: -0.28 + jz * 1.4,
    headRoll: -0.26 + jx * 1.6,
    upperArmR: normV3(v3(-0.56, 0.12 + jy, 0.82)),
    foreArmR: normV3(v3(0.86, 0.42 + jy, 0.28)),
    upperArmL: normV3(v3(0.76, -0.52, -0.38)),
    foreArmL: normV3(v3(0.58, -0.26, -0.76)),
    thighR: normV3(v3(-0.42, -0.72, 0.56)),
    shinR: normV3(v3(-0.08, -0.9, -0.42)),
    thighL: normV3(v3(0.54, -0.78, -0.32)),
    shinL: normV3(v3(0.32, -0.92, -0.2)),
    expression: 'psycho',
    skirtFlare: 0.38,
    bounceIntensity: 0.8 * trembleAmount + 0.15,
    hitImpulse: trembleAmount > 0.1 ? 0.65 * trembleAmount : 0,
  };
}

export function sampleDaiDaiKiraiPose(rawTime: number): DaiDaiKiraiPose {
  const t = Number.isFinite(rawTime) ? Math.max(0, Math.min(DAI_DAI_KIRAI_DURATION, rawTime)) : 0;

  if (t < 1.25) {
    if (t < 0.36) {
      const p = makePoseA('intro', 0, true);
      p.hipOffsetY = -0.1;
      p.torsoPitch = 0.16;
      p.expression = 'shadow';
      p.hitImpulse = 0.18 * (1 - t / 0.36);
      return p;
    }
    if (t < 0.68) {
      const p = makePoseB('intro', 0, true);
      p.hipOffsetY = -0.11;
      p.expression = 'shadow';
      p.hitImpulse = 0.16 * (1 - (t - 0.36) / 0.32);
      return p;
    }
    if (t < 0.98) {
      const p = makePoseC('intro', 0, true);
      p.hipOffsetY = -0.14;
      p.expression = 'shadow';
      p.hitImpulse = 0.16 * (1 - (t - 0.68) / 0.3);
      return p;
    }
    const u = smoothstep((t - 0.98) / 0.27);
    const coil = makePoseC('intro', 0, true);
    coil.hipOffsetY = -0.16 - 0.04 * u;
    coil.torsoPitch = 0.32;
    coil.expression = 'shadow';
    return blendPose(coil, makePoseA('pose_a', 0, false), u * 0.28);
  }
  if (t < 3.0) {
    const p = makePoseA('pose_a', t - 1.25, false);
    return t < 1.38 ? { ...p, hitImpulse: 0.25 * (1 - (t - 1.25) / 0.13) } : p;
  }
  if (t < 3.16) return makeSwishAB('swish_ab', (t - 3.0) / 0.16);
  if (t < 4.75) {
    const p = makePoseB('pose_b', t - 3.16, false);
    return t < 3.28 ? blendPose(makeSwishAB('swish_ab', 1), p, smoothstep((t - 3.16) / 0.12)) : p;
  }
  if (t < 4.96) return makeHopBC('hop_bc', (t - 4.75) / 0.21);
  if (t < 6.46) {
    const p = makePoseC('pose_c', t - 4.96, false);
    return t < 5.08 ? blendPose(makeHopBC('hop_bc', 1), p, smoothstep((t - 4.96) / 0.12)) : p;
  }
  if (t < 6.72) return makeSideTurn('side_turn', t - 6.46);
  if (t < 6.96) return makePoseA('recap_a', t - 6.72, false);
  if (t < 7.42) return makePoseB('recap_b', t - 6.96, false);
  if (t < 7.96) return makePoseC('recap_c', t - 7.42, false);
  if (t < 8.4) {
    const u = clamp01((t - 7.96) / 0.44);
    const p = makePoseC('reset_cut', 0, true);
    p.hipOffsetY = -0.14 - Math.sin(u * Math.PI) * 0.05;
    p.headPitch = 0.42;
    p.expression = 'shadow';
    p.hitImpulse = 0.35 * (1 - u);
    return p;
  }
  if (t < 9.96) {
    const p = makePoseA('v2_a', t - 8.4, true);
    return t < 8.54 ? { ...p, hitImpulse: 0.3 * (1 - (t - 8.4) / 0.14) } : p;
  }
  if (t < 10.12) return makeSwishAB('v2_swish', (t - 9.96) / 0.16);
  if (t < 11.72) {
    const p = makePoseB('v2_b', t - 10.12, true);
    return t < 10.24 ? blendPose(makeSwishAB('v2_swish', 1), p, smoothstep((t - 10.12) / 0.12)) : p;
  }
  if (t < 11.92) return makeHopBC('v2_hop', (t - 11.72) / 0.2);
  if (t < 13.15) {
    const p = makePoseC('v2_c', t - 11.92, true);
    return t < 12.04 ? blendPose(makeHopBC('v2_hop', 1), p, smoothstep((t - 11.92) / 0.12)) : p;
  }
  if (t < 13.45) {
    const p = makePoseC('dark_c', t - 13.15, true);
    p.hipOffsetY = -0.11;
    p.torsoPitch = 0.36;
    p.headPitch = 0.4;
    p.hitImpulse = 0.25 * (1 - (t - 13.15) / 0.3);
    return p;
  }
  if (t < 13.92) return makePoseA('dark_a', t - 13.45, true);
  if (t < 14.66) {
    const p = makePoseB('chara_grin', t - 13.92, true);
    if (t >= 14.08) {
      p.expression = 'grin';
      p.headPitch = -0.02 + Math.sin((t - 14.08) * 18) * 0.04;
      p.headRoll = 0.24;
      p.hitImpulse = 0.22 * Math.max(0, 1 - (t - 14.08) / 0.22);
    }
    return p;
  }
  if (t < 14.96) return makeFinaleLunge('finale_lunge', (t - 14.66) / 0.3);
  if (t < 15.45) {
    const u = (t - 14.96) / 0.49;
    const slash = makeFinaleSlash('finale_slash', t - 14.96, 1.0 - u * 0.3);
    return u < 0.16 ? blendPose(makeFinaleLunge('finale_lunge', 1), slash, smoothstep(u / 0.16)) : slash;
  }
  const decay = t > 17.45 ? clamp01((DAI_DAI_KIRAI_DURATION - t) / 0.55) : 1.0;
  return makeFinaleSlash('outro_tremble', t - 15.45, decay);
}
