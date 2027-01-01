export type StreetcatExpression = 'happy' | 'wink' | 'smug' | 'focused';

export interface StreetcatVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface StreetcatPose {
  phase:
    | 'kick_shield'
    | 'stomp_dip'
    | 'kick_forward'
    | 'tilt_kick'
    | 'high_knee_up'
    | 'drop_in'
    | 'paw_groove_l'
    | 'paw_groove_r'
    | 'pop_reset';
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
  /** Character space: +X = char left (viewer right), +Y = up, +Z = forward toward camera */
  upperArmL: StreetcatVec3;
  foreArmL: StreetcatVec3;
  upperArmR: StreetcatVec3;
  foreArmR: StreetcatVec3;
  thighL: StreetcatVec3;
  shinL: StreetcatVec3;
  thighR: StreetcatVec3;
  shinR: StreetcatVec3;
  expression: StreetcatExpression;
  /** Normalized glowing white cat tail sweep (-1 = char right, +1 = char left) */
  tailSweep: number;
  /** Tail lift (0 = low curl, 1 = high arc behind head) */
  tailLift: number;
  /** Skirt flare amount for Bubble */
  skirtFlare: number;
  /** Bounce factor for ears/hair/bow/ribbon */
  bounceIntensity: number;
  /** Subtle showcase camera accent impulse (0..1) */
  hitImpulse: number;
}

/** One full choreographed cycle matches 00:00–00:11.2 of the reference video (loops seamlessly). */
export const STREETCAT_CYCLE_DURATION = 11.2;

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

function easeOutBack(t: number, overshoot = 1.05): number {
  const c = clamp01(t) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

function v3(x: number, y: number, z: number): StreetcatVec3 {
  return { x, y, z };
}

function normV3(v: StreetcatVec3): StreetcatVec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return v3(0, -1, 0);
  return v3(v.x / len, v.y / len, v.z / len);
}

function lerpV3(a: StreetcatVec3, b: StreetcatVec3, t: number): StreetcatVec3 {
  return normV3(v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)));
}

function blendPose(a: StreetcatPose, b: StreetcatPose, t: number): StreetcatPose {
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
    tailSweep: lerp(a.tailSweep, b.tailSweep, u),
    tailLift: lerp(a.tailLift, b.tailLift, u),
    skirtFlare: lerp(a.skirtFlare, b.skirtFlare, u),
    bounceIntensity: lerp(a.bounceIntensity, b.bounceIntensity, u),
    hitImpulse: lerp(a.hitImpulse, b.hitImpulse, u),
  };
}

function poseKickShield(u: number): StreetcatPose {
  const b = Math.sin(clamp01(u) * Math.PI);
  return {
    phase: 'kick_shield',
    rootYaw: -0.06,
    hipOffsetY: -0.02 + b * 0.04,
    hipOffsetX: 0.03,
    hipOffsetZ: 0.0,
    torsoPitch: -0.08,
    torsoYaw: -0.14,
    torsoRoll: -0.12,
    headPitch: 0.06,
    headYaw: 0.08,
    headRoll: 0.14,
    upperArmR: normV3(v3(-0.34, 0.72, 0.6)),
    foreArmR: normV3(v3(0.42, 0.84, 0.34)),
    upperArmL: normV3(v3(0.56, -0.78, 0.16)),
    foreArmL: normV3(v3(0.44, -0.72, 0.52)),
    thighR: normV3(v3(-0.1, -0.08 + 0.14 * b, 0.98)),
    shinR: normV3(v3(-0.04, -0.92, -0.38)),
    thighL: normV3(v3(0.08, -0.98, -0.08)),
    shinL: normV3(v3(0.04, -0.99, -0.08)),
    expression: 'smug',
    tailSweep: -0.55 + b * 0.45,
    tailLift: 0.85,
    skirtFlare: 0.44,
    bounceIntensity: 0.65,
    hitImpulse: 0.12 * (1 - clamp01(u)),
  };
}

function poseStompDip(u: number): StreetcatPose {
  const pulse = Math.sin(clamp01(u) * Math.PI);
  return {
    phase: 'stomp_dip',
    rootYaw: 0.02,
    hipOffsetY: -0.075 - pulse * 0.03,
    hipOffsetX: -0.02,
    hipOffsetZ: 0.02,
    torsoPitch: 0.12,
    torsoYaw: 0.04,
    torsoRoll: 0.06,
    headPitch: 0.1,
    headYaw: 0,
    headRoll: -0.06,
    upperArmR: normV3(v3(-0.56, -0.76, 0.3)),
    foreArmR: normV3(v3(-0.18, -0.58, 0.78)),
    upperArmL: normV3(v3(0.62, -0.72, 0.24)),
    foreArmL: normV3(v3(0.24, -0.58, 0.76)),
    thighR: normV3(v3(-0.18, -0.92, 0.28)),
    shinR: normV3(v3(-0.06, -0.96, -0.26)),
    thighL: normV3(v3(0.18, -0.94, 0.16)),
    shinL: normV3(v3(0.08, -0.96, -0.22)),
    expression: 'happy',
    tailSweep: 0.45,
    tailLift: 0.65,
    skirtFlare: 0.28,
    bounceIntensity: 0.55,
    hitImpulse: 0,
  };
}

function poseKickForward(u: number): StreetcatPose {
  const pop = easeOutBack(u, 0.8);
  return {
    phase: 'kick_forward',
    rootYaw: -0.1,
    hipOffsetY: 0.03 * pop - 0.015,
    hipOffsetX: 0.05,
    hipOffsetZ: 0.02,
    torsoPitch: -0.18,
    torsoYaw: -0.08,
    torsoRoll: -0.16,
    headPitch: 0.12,
    headYaw: 0.12,
    headRoll: 0.18,
    upperArmR: normV3(v3(-0.62, -0.54, 0.56)),
    foreArmR: normV3(v3(0.3, -0.2, 0.92)),
    upperArmL: normV3(v3(0.72, -0.62, 0.28)),
    foreArmL: normV3(v3(0.45, -0.42, 0.78)),
    thighR: normV3(v3(-0.12, 0.22 * pop, 0.97)),
    shinR: normV3(v3(-0.06, -0.28, 0.95)),
    thighL: normV3(v3(0.1, -0.97, -0.16)),
    shinL: normV3(v3(0.04, -0.99, -0.08)),
    expression: 'wink',
    tailSweep: -0.85 + 0.35 * clamp01(u),
    tailLift: 0.92,
    skirtFlare: 0.5,
    bounceIntensity: 0.78,
    hitImpulse: 0.15 * (1 - clamp01(u)),
  };
}

function poseTiltKick(u: number): StreetcatPose {
  const b = Math.sin(clamp01(u) * Math.PI);
  return {
    phase: 'tilt_kick',
    rootYaw: 0.06,
    hipOffsetY: 0.01 + b * 0.045,
    hipOffsetX: 0.06,
    hipOffsetZ: 0.0,
    torsoPitch: -0.16,
    torsoYaw: 0.08,
    torsoRoll: -0.28,
    headPitch: 0.06,
    headYaw: -0.12,
    headRoll: 0.24,
    upperArmR: normV3(v3(-0.78, 0.6, 0.18)),
    foreArmR: normV3(v3(-0.56, 0.8, 0.22)),
    upperArmL: normV3(v3(0.8, -0.58, 0.12)),
    foreArmL: normV3(v3(0.68, -0.7, 0.22)),
    thighR: normV3(v3(-0.08, 0.18 + 0.1 * b, 0.98)),
    shinR: normV3(v3(-0.02, -0.32, 0.94)),
    thighL: normV3(v3(0.16, -0.96, -0.14)),
    shinL: normV3(v3(0.06, -0.99, -0.1)),
    expression: 'happy',
    tailSweep: 0.78,
    tailLift: 0.96,
    skirtFlare: 0.56,
    bounceIntensity: 0.85,
    hitImpulse: 0.16 * (1 - clamp01(u)),
  };
}

function poseHighKneeUp(u: number): StreetcatPose {
  const pulse = Math.sin(clamp01(u) * Math.PI);
  const armWave = Math.sin(clamp01(u) * Math.PI * 2) * 0.12;
  return {
    phase: 'high_knee_up',
    rootYaw: -0.04,
    hipOffsetY: 0.02 + pulse * 0.035,
    hipOffsetX: -0.04,
    hipOffsetZ: 0.0,
    torsoPitch: -0.12,
    torsoYaw: -0.06,
    torsoRoll: 0.16,
    headPitch: -0.04,
    headYaw: 0.08,
    headRoll: -0.14,
    upperArmL: normV3(v3(0.46 + armWave, 0.86, 0.18)),
    foreArmL: normV3(v3(0.12 + armWave, 0.98, 0.14)),
    upperArmR: normV3(v3(-0.78, -0.58, 0.22)),
    foreArmR: normV3(v3(-0.42, -0.78, 0.45)),
    thighL: normV3(v3(0.06, 0.08 + 0.08 * pulse, 0.99)),
    shinL: normV3(v3(0.02, -0.62, 0.78)),
    thighR: normV3(v3(-0.1, -0.98, -0.08)),
    shinR: normV3(v3(-0.04, -0.99, -0.08)),
    expression: 'happy',
    tailSweep: -0.35 + pulse * 0.7,
    tailLift: 1.0,
    skirtFlare: 0.52,
    bounceIntensity: 0.72,
    hitImpulse: 0.12 * (1 - clamp01(u)),
  };
}

function posePawGroove(side: -1 | 1, u: number): StreetcatPose {
  const pulse = Math.sin(clamp01(u) * Math.PI);
  const phase: StreetcatPose['phase'] = side < 0 ? 'paw_groove_l' : 'paw_groove_r';
  const s = side;

  return {
    phase,
    rootYaw: s * 0.18,
    hipOffsetY: -0.14 - pulse * 0.075,
    hipOffsetX: -s * (0.09 + 0.03 * pulse),
    hipOffsetZ: 0.04,
    torsoPitch: 0.22 + pulse * 0.06,
    torsoYaw: -s * 0.22,
    torsoRoll: s * 0.24,
    headPitch: -0.04 + pulse * 0.05,
    headYaw: s * 0.16,
    headRoll: -s * 0.22,
    upperArmL: normV3(v3(0.42 - s * 0.18, -0.58, 0.68)),
    foreArmL: normV3(v3(-0.74 - s * 0.12, 0.34 + 0.12 * (s > 0 ? 1 : -1), 0.56)),
    upperArmR: normV3(v3(-0.42 - s * 0.18, -0.58, 0.68)),
    foreArmR: normV3(v3(0.74 - s * 0.12, 0.34 + 0.12 * (s < 0 ? 1 : -1), 0.56)),
    thighL: normV3(v3(0.14 - s * 0.34, -0.82, 0.45)),
    shinL: normV3(v3(0.08 + s * 0.16, -0.88, -0.44)),
    thighR: normV3(v3(-0.14 - s * 0.34, -0.82, 0.45)),
    shinR: normV3(v3(-0.08 + s * 0.16, -0.88, -0.44)),
    expression: side < 0 ? 'happy' : 'smug',
    tailSweep: s * (0.88 - 0.12 * pulse),
    tailLift: 0.94 + 0.06 * pulse,
    skirtFlare: 0.38 + pulse * 0.12,
    bounceIntensity: 0.62 + pulse * 0.32,
    hitImpulse: 0,
  };
}

export function sampleStreetcatPose(rawTime: number): StreetcatPose {
  const safeTime = Number.isFinite(rawTime) ? Math.max(0, rawTime) : 0;
  const t = safeTime % STREETCAT_CYCLE_DURATION;

  if (t < 1.05) {
    return poseKickShield(t / 1.05);
  }
  if (t < 1.95) {
    const u = (t - 1.05) / 0.9;
    const p = poseStompDip(u);
    return u < 0.22 ? blendPose(poseKickShield(1), p, smoothstep(u / 0.22)) : p;
  }
  if (t < 2.95) {
    const u = (t - 1.95) / 1.0;
    const p = poseKickForward(u);
    return u < 0.18 ? blendPose(poseStompDip(1), p, smoothstep(u / 0.18)) : p;
  }
  if (t < 4.1) {
    const u = (t - 2.95) / 1.15;
    const p = poseTiltKick(u);
    return u < 0.18 ? blendPose(poseKickForward(1), p, smoothstep(u / 0.18)) : p;
  }
  if (t < 5.25) {
    const u = (t - 4.1) / 1.15;
    const p = poseHighKneeUp(u);
    return u < 0.18 ? blendPose(poseTiltKick(1), p, smoothstep(u / 0.18)) : p;
  }
  if (t < 5.95) {
    const u = (t - 5.25) / 0.7;
    const p = blendPose(poseHighKneeUp(1), posePawGroove(-1, 0), smoothstep(u));
    return { ...p, phase: 'drop_in' };
  }
  if (t < 7.15) {
    return posePawGroove(-1, (t - 5.95) / 1.2);
  }
  if (t < 8.35) {
    const u = (t - 7.15) / 1.2;
    const p = posePawGroove(1, u);
    return u < 0.24 ? blendPose(posePawGroove(-1, 1), p, smoothstep(u / 0.24)) : p;
  }
  if (t < 9.55) {
    const u = (t - 8.35) / 1.2;
    const p = posePawGroove(-1, u);
    return u < 0.24 ? blendPose(posePawGroove(1, 1), p, smoothstep(u / 0.24)) : p;
  }
  if (t < 10.75) {
    const u = (t - 9.55) / 1.2;
    const p = posePawGroove(1, u);
    return u < 0.24 ? blendPose(posePawGroove(-1, 1), p, smoothstep(u / 0.24)) : p;
  }
  const u = (t - 10.75) / (STREETCAT_CYCLE_DURATION - 10.75);
  const p = blendPose(posePawGroove(1, 1), poseKickShield(0), smoothstep(u));
  return { ...p, phase: 'pop_reset' };
}
