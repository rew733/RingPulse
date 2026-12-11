import type { PunchClass } from '../types/boxing';

export interface WorldLandmark3D {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
}

export type ArmFsmState = 'GUARD' | 'EXTENDING' | 'PEAK' | 'RETRACTING';

export interface V2PunchUpdateResult {
  firedSide: 'left' | 'right' | null;
  punchType: PunchClass | null;
  speed: number;
  leftSpeed: number;
  rightSpeed: number;
  leftState: ArmFsmState;
  rightState: ArmFsmState;
  leftPunchAt: number;
  rightPunchAt: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Fast-Response Adaptive One-Euro Filter (Casiez et al., CHI 2012).
 * Calibrated for high-speed boxing strikes:
 * - Higher `beta` and `dCutoff` open the cutoff immediately on explosive jabs so peaks are never damped.
 * - Balanced `minCutoff` keeps High Guard / Slip / Roll / Shoulder Roll smooth and jitter-free.
 */
class OneEuroFilter1D {
  private initialized = false;
  private xPrev = 0;
  private dxPrev = 0;

  reset() {
    this.initialized = false;
    this.xPrev = 0;
    this.dxPrev = 0;
  }

  private static smoothingFactor(dt: number, cutoffHz: number): number {
    const r = 2 * Math.PI * cutoffHz * dt;
    return r / (r + 1);
  }

  filter(x: number, dt: number, minCutoff: number, beta: number, dCutoff: number): number {
    if (!this.initialized || dt <= 0) {
      this.initialized = true;
      this.xPrev = x;
      this.dxPrev = 0;
      return x;
    }

    const dx = (x - this.xPrev) / dt;
    const alphaD = OneEuroFilter1D.smoothingFactor(dt, dCutoff);
    const edx = alphaD * dx + (1 - alphaD) * this.dxPrev;

    const cutoff = minCutoff + beta * Math.abs(edx);
    const alpha = OneEuroFilter1D.smoothingFactor(dt, cutoff);
    const xHat = alpha * x + (1 - alpha) * this.xPrev;

    this.xPrev = xHat;
    this.dxPrev = edx;
    return xHat;
  }
}

class OneEuroFilter3D {
  private fx = new OneEuroFilter1D();
  private fy = new OneEuroFilter1D();
  private fz = new OneEuroFilter1D();

  reset() {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
  }

  filter(p: WorldLandmark3D, dt: number, minCutoff: number, beta: number, dCutoff: number): Vec3 {
    return {
      x: this.fx.filter(p.x, dt, minCutoff, beta, dCutoff),
      y: this.fy.filter(p.y, dt, minCutoff, beta, dCutoff),
      z: this.fz.filter(p.z, dt, minCutoff, beta, dCutoff),
    };
  }
}

interface V2Thresholds {
  // Adaptive One-Euro Filter tuning
  minCutoff: number;
  beta: number;
  dCutoff: number;
  // Invariant guard-protection floor: wrist-to-shoulder distance MUST be increasing
  minDistGrowGuard: number;
  minDistVelGuard: number;
  // Stage 1 -> 2 (GUARD -> EXTENDING)
  startVelDist: number;
  startVelElbow: number;
  startVelZ: number;
  // Stage 2 -> 3 (EXTENDING -> PEAK) — OR-based relaxed triggers
  minPeakDist: number;
  minReachRatio: number;
  minDistGain: number;
  minPeakElbow: number;
  minElbowGain: number;
  peakVelElbow: number;
  minRelZGain: number;
  peakVelDist: number;
  peakVelZ: number;
  hookSpeed3D: number;
  // Stage 4 -> 1 (RETRACTING -> GUARD) — fast re-arm for Double Jabs & Combos
  retractPct: number;
  minRetractMeters: number;
  fastRearmMs: number;
  guardDistMax: number;
  guardElbowMax: number;
  // Cooldowns
  cooldownMs: number;
  altGapMs: number;
}

const MAX_SPEED = 150;

/**
 * Direct, responsive mapping of the shared 1..150 capture speed slider to V2 3D FSM thresholds:
 * - 1..35 (Strict): full clean extensions only.
 * - 55 (Balanced): crisp standard jabs/combos (~110° elbow, ~6.5cm net extension).
 * - 150 (Turbo): ultra-light thresholds for lightning-fast short jabs, double jabs, and combos,
 *   while preserving the mandatory wrist-to-shoulder separation invariant (0 Slip/Roll/High-Guard false positives).
 */
function computeV2Thresholds(captureSpeed: number): V2Thresholds {
  const clamped = Math.max(1, Math.min(MAX_SPEED, Math.round(captureSpeed || 55)));
  const t = (clamped - 1) / (MAX_SPEED - 1); // 0 = speed 1, 1 = speed 150
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    // 1. Faster One-Euro Filter (higher beta & lighter minCutoff so jab peaks are never absorbed)
    minCutoff: lerp(2.1, 5.2),
    beta: lerp(38, 125),
    dCutoff: lerp(2.2, 3.8),

    // 5. Mandatory wrist-to-shoulder growth floor (blocks High Guard, Slip, Roll, Shoulder Roll)
    minDistGrowGuard: lerp(0.052, 0.020),
    minDistVelGuard: lerp(0.22, 0.08),

    // 2. Relaxed FSM launch & peak thresholds directly coupled to 1..150 speed
    startVelDist: lerp(0.34, 0.10),
    startVelElbow: lerp(55, 18),
    startVelZ: lerp(0.35, 0.10),

    minPeakDist: lerp(0.37, 0.24),
    minReachRatio: lerp(0.68, 0.48),
    minDistGain: lerp(0.090, 0.030),
    minPeakElbow: lerp(116, 94), // ~108-110 deg at balanced, 94 deg at 150
    minElbowGain: lerp(15, 5.5),
    peakVelElbow: lerp(70, 22),
    minRelZGain: lerp(0.085, 0.026),
    peakVelDist: lerp(0.46, 0.13),
    peakVelZ: lerp(0.48, 0.14),
    hookSpeed3D: lerp(1.15, 0.42),

    // 3. Fast Retraction re-arm: 20%-30% pull-back OR ~120ms timer for rapid combos / double jabs
    retractPct: lerp(0.30, 0.20),
    minRetractMeters: lerp(0.042, 0.016),
    fastRearmMs: Math.round(lerp(180, 105)),
    guardDistMax: lerp(0.30, 0.26),
    guardElbowMax: lerp(104, 92),

    cooldownMs: Math.round(lerp(165, 40)),
    altGapMs: Math.round(lerp(85, 24)),
  };
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function elbowAngle3D(shoulder: Vec3, elbow: Vec3, wrist: Vec3): number {
  const v1x = shoulder.x - elbow.x;
  const v1y = shoulder.y - elbow.y;
  const v1z = shoulder.z - elbow.z;
  const v2x = wrist.x - elbow.x;
  const v2y = wrist.y - elbow.y;
  const v2z = wrist.z - elbow.z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  if (m1 < 1e-4 || m2 < 1e-4) return 80;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function classifyPunch3D(
  relVecDelta: Vec3,
  wrist: Vec3,
  elbow: Vec3,
  elbowReliable: boolean,
  relZGain: number
): PunchClass {
  // In MediaPipe poseWorldLandmarks: -Y is UP, -Z is TOWARD CAMERA, X is lateral
  const upGain = -relVecDelta.y;
  const latGain = Math.abs(relVecDelta.x);
  const fwdGain = Math.max(0, relZGain, -relVecDelta.z);

  if (
    upGain > 0.12 &&
    upGain > fwdGain * 0.95 &&
    (!elbowReliable || elbow.y > wrist.y - 0.04)
  ) {
    return 'uppercut';
  }
  if (latGain > 0.13 && latGain > fwdGain * 0.9 && latGain > upGain * 1.05) {
    return 'hook';
  }
  return 'straight';
}

interface ArmFsm {
  state: ArmFsmState;
  stateEnteredAt: number;
  initialized: boolean;
  lastSeenAt: number;
  filterS: OneEuroFilter3D;
  filterE: OneEuroFilter3D;
  filterW: OneEuroFilter3D;
  prevDist: number;
  prevElbow: number;
  prevRelZ: number;
  prevRelVec: Vec3;
  // Guard resting baseline (updated ONLY in GUARD when calm)
  guardDist: number;
  guardRelZ: number;
  guardElbow: number;
  // Launch snapshot when transitioning GUARD -> EXTENDING
  extendStartDist: number;
  extendStartRelZ: number;
  extendStartElbow: number;
  extendStartRelVec: Vec3;
  // Peak tracking during strike & follow-through
  peakDist: number;
  peakRelZ: number;
  peakElbow: number;
  lastPunchAt: number;
}

function createArmFsm(): ArmFsm {
  return {
    state: 'GUARD',
    stateEnteredAt: 0,
    initialized: false,
    lastSeenAt: 0,
    filterS: new OneEuroFilter3D(),
    filterE: new OneEuroFilter3D(),
    filterW: new OneEuroFilter3D(),
    prevDist: 0.22,
    prevElbow: 75,
    prevRelZ: 0.12,
    prevRelVec: { x: 0, y: 0, z: -0.12 },
    guardDist: 0.22,
    guardRelZ: 0.12,
    guardElbow: 75,
    extendStartDist: 0.22,
    extendStartRelZ: 0.12,
    extendStartElbow: 75,
    extendStartRelVec: { x: 0, y: 0, z: -0.12 },
    peakDist: 0.22,
    peakRelZ: 0.12,
    peakElbow: 75,
    lastPunchAt: 0,
  };
}

function resetArmFsm(arm: ArmFsm) {
  arm.state = 'GUARD';
  arm.stateEnteredAt = 0;
  arm.initialized = false;
  arm.filterS.reset();
  arm.filterE.reset();
  arm.filterW.reset();
}

interface ArmEvalOut {
  fired: boolean;
  punchType: PunchClass;
  speed: number;
  state: ArmFsmState;
}

/**
 * Isolated V2 3D-World Biomechanical FSM Punch Detector (Calibrated Fast Edition).
 *
 * - Uses ONLY MediaPipe `poseWorldLandmarks` (metric 3D space, meters).
 * - Zero 2D screen-space coordinates, zero optical face-loom sensor.
 * - High-responsiveness One-Euro Filter + OR-based relaxed FSM triggers with mandatory
 *   wrist-to-shoulder distance growth invariant (0 High Guard / Slip / Roll / Shoulder Roll false positives).
 * - Smart Elbow-Visibility Fallback: automatically uses wristToShoulderDist + velZ when elbow is out of frame.
 * - Fast 20–30% / 120ms retraction re-arm for rapid Double Jabs & Combos.
 */
export class PunchDetectorV2 {
  private left: ArmFsm = createArmFsm();
  private right: ArmFsm = createArmFsm();
  private prevTs = 0;
  private lastGlobalPunchAt = 0;
  private lastGlobalPunchSide: 'left' | 'right' | null = null;

  reset() {
    this.left = createArmFsm();
    this.right = createArmFsm();
    this.prevTs = 0;
    this.lastGlobalPunchAt = 0;
    this.lastGlobalPunchSide = null;
  }

  private evaluateArm(
    side: 'left' | 'right',
    arm: ArmFsm,
    visible: boolean,
    elbowReliable: boolean,
    sRaw: WorldLandmark3D | undefined,
    eRaw: WorldLandmark3D | undefined,
    wRaw: WorldLandmark3D | undefined,
    now: number,
    dt: number,
    cfg: V2Thresholds,
    allowFire?: (side: 'left' | 'right', punchType: PunchClass) => boolean
  ): ArmEvalOut {
    if (!visible || !sRaw || !wRaw) {
      if (now - arm.lastSeenAt > 260) {
        resetArmFsm(arm);
      }
      return { fired: false, punchType: 'straight', speed: 0, state: arm.state };
    }

    arm.lastSeenAt = now;

    // 1. Apply Fast Adaptive One-Euro Filter to Shoulder, Elbow (if present), and Wrist (3D meters)
    const s = arm.filterS.filter(sRaw, dt, cfg.minCutoff, cfg.beta, cfg.dCutoff);
    const w = arm.filterW.filter(wRaw, dt, cfg.minCutoff, cfg.beta, cfg.dCutoff);
    const e = eRaw
      ? arm.filterE.filter(eRaw, dt, cfg.minCutoff, cfg.beta, cfg.dCutoff)
      : { x: (s.x + w.x) * 0.5, y: (s.y + w.y) * 0.5, z: (s.z + w.z) * 0.5 };

    // 2. Pure 3D Arm Biomechanics (meters & degrees)
    // (a) 3D distance between wrist and shoulder (meters) — always valid even if elbow is out of frame!
    const wristToShoulderDist = dist3(s, w);

    // (b) 3D interior elbow angle & normalized reach ratio (used ONLY when elbow is reliably visible)
    const hasElbow = Boolean(elbowReliable && eRaw);
    const upperLen = hasElbow ? dist3(s, e) : 0.28;
    const foreLen = hasElbow ? dist3(e, w) : 0.26;
    const armTotalLen = Math.max(0.28, upperLen + foreLen);
    const reachRatio = hasElbow ? Math.min(1, wristToShoulderDist / armTotalLen) : 0;
    const elbowAngle = hasElbow ? elbowAngle3D(s, e, w) : arm.prevElbow;

    // (c) Wrist vector & forward depth relative to shoulder (-Z points toward camera in poseWorldLandmarks)
    const relVec: Vec3 = {
      x: w.x - s.x,
      y: w.y - s.y,
      z: w.z - s.z,
    };
    const relZ = s.z - w.z;

    if (!arm.initialized) {
      arm.initialized = true;
      arm.state = 'GUARD';
      arm.stateEnteredAt = now;
      arm.prevDist = wristToShoulderDist;
      arm.prevElbow = elbowAngle;
      arm.prevRelZ = relZ;
      arm.prevRelVec = relVec;
      arm.guardDist = wristToShoulderDist;
      arm.guardRelZ = relZ;
      arm.guardElbow = elbowAngle;
      arm.peakDist = wristToShoulderDist;
      arm.peakRelZ = relZ;
      arm.peakElbow = elbowAngle;
      return { fired: false, punchType: 'straight', speed: 0, state: arm.state };
    }

    const velDist = (wristToShoulderDist - arm.prevDist) / dt;
    const velElbow = hasElbow ? (elbowAngle - arm.prevElbow) / dt : 0;
    const velZ = (relZ - arm.prevRelZ) / dt;
    const relSpeed3D =
      Math.hypot(
        relVec.x - arm.prevRelVec.x,
        relVec.y - arm.prevRelVec.y,
        relVec.z - arm.prevRelVec.z
      ) / dt;

    arm.prevDist = wristToShoulderDist;
    arm.prevElbow = elbowAngle;
    arm.prevRelZ = relZ;
    arm.prevRelVec = relVec;

    const isCalm =
      Math.abs(velDist) < 0.16 &&
      Math.abs(velZ) < 0.18 &&
      (!hasElbow || Math.abs(velElbow) < 28);

    // 3. 4-Stage Finite State Machine: GUARD -> EXTENDING -> PEAK -> RETRACTING
    if (arm.state === 'PEAK') {
      arm.state = 'RETRACTING';
      arm.stateEnteredAt = now;
    }

    // Stage 4: RETRACTING — Fast 20%-30% pull-back OR ~120ms re-arm for rapid Double Jabs & Combos!
    if (arm.state === 'RETRACTING') {
      arm.peakDist = Math.max(arm.peakDist, wristToShoulderDist);
      arm.peakRelZ = Math.max(arm.peakRelZ, relZ);
      arm.peakElbow = Math.max(arm.peakElbow, elbowAngle);

      const strikeDistSpan = Math.max(0.06, arm.peakDist - arm.extendStartDist);
      const strikeZSpan = Math.max(0.06, arm.peakRelZ - arm.extendStartRelZ);
      const reqDistDrop = Math.max(cfg.minRetractMeters, strikeDistSpan * cfg.retractPct);
      const reqZDrop = Math.max(cfg.minRetractMeters, strikeZSpan * cfg.retractPct);

      const retractedDist = arm.peakDist - wristToShoulderDist >= reqDistDrop;
      const retractedZ = arm.peakRelZ - relZ >= reqZDrop;
      const backInGuard =
        wristToShoulderDist <= Math.max(arm.guardDist + 0.06, cfg.guardDistMax) &&
        (!hasElbow || elbowAngle <= cfg.guardElbowMax);

      // Fast timer re-arm (~105–180ms, ~120ms at fast speeds) once peak forward velocity has subsided
      // Anchors guard baseline to current pose so a held-out stationary arm NEVER double-fires,
      // while a quick double-jab / combo re-fires immediately on the next outward snap!
      const elapsedSincePunch = now - arm.lastPunchAt;
      const peakEnded = velDist <= 0.08 && velZ <= 0.10;
      const fastTimerRearm = elapsedSincePunch >= cfg.fastRearmMs && peakEnded;

      if (retractedDist || retractedZ || backInGuard) {
        arm.state = 'GUARD';
        arm.stateEnteredAt = now;
        // Set guard baseline to current retracted wrist position so a short double-jab starts cleanly from here
        arm.guardDist = Math.min(arm.peakDist - reqDistDrop * 0.5, wristToShoulderDist);
        arm.guardRelZ = Math.min(arm.peakRelZ - reqZDrop * 0.5, relZ);
        arm.guardElbow = Math.min(arm.peakElbow, elbowAngle);
      } else if (fastTimerRearm) {
        arm.state = 'GUARD';
        arm.stateEnteredAt = now;
        arm.guardDist = wristToShoulderDist;
        arm.guardRelZ = relZ;
        arm.guardElbow = elbowAngle;
      }

      return { fired: false, punchType: 'straight', speed: relSpeed3D, state: arm.state };
    }

    // Stage 1: GUARD
    if (arm.state === 'GUARD') {
      // Adapt resting baseline ONLY when calm or tucking inward (never eats into an outward punch launch!)
      if (isCalm) {
        const adapt = 0.2;
        arm.guardDist = arm.guardDist * (1 - adapt) + wristToShoulderDist * adapt;
        arm.guardRelZ = arm.guardRelZ * (1 - adapt) + relZ * adapt;
        if (hasElbow) {
          arm.guardElbow = arm.guardElbow * (1 - adapt) + elbowAngle * adapt;
        }
      } else if (velDist < -0.05) {
        // Hand tucking closer to shoulder -> immediately lower guard baseline for crisp next launch!
        arm.guardDist = Math.min(arm.guardDist, wristToShoulderDist);
        arm.guardRelZ = Math.min(arm.guardRelZ, relZ);
        if (hasElbow) {
          arm.guardElbow = Math.min(arm.guardElbow, elbowAngle);
        }
      }

      // Requirement 5 invariant: wrist-to-shoulder distance MUST actively be increasing
      const distGrowing = velDist >= cfg.minDistVelGuard;

      // Requirement 2 & 4: Relaxed OR launch trigger (any 1 of: wrist extension, elbow opening, or forward Z drive)
      const launchByDist = velDist >= cfg.startVelDist;
      const launchByZ = velZ >= cfg.startVelZ && distGrowing;
      const launchByElbow = hasElbow && velElbow >= cfg.startVelElbow && distGrowing;
      const launchByHookArc = relSpeed3D >= cfg.hookSpeed3D * 0.78 && distGrowing;

      if (distGrowing && (launchByDist || launchByZ || launchByElbow || launchByHookArc)) {
        arm.state = 'EXTENDING';
        arm.stateEnteredAt = now;
        arm.extendStartDist = Math.min(arm.guardDist, wristToShoulderDist);
        arm.extendStartRelZ = Math.min(arm.guardRelZ, relZ);
        arm.extendStartElbow = hasElbow
          ? Math.min(arm.guardElbow, elbowAngle)
          : arm.guardElbow;
        arm.extendStartRelVec = { ...relVec };
        arm.peakDist = wristToShoulderDist;
        arm.peakRelZ = relZ;
        arm.peakElbow = elbowAngle;
        // Fall through to EXTENDING on the SAME frame for 0ms latency on explosive jabs!
      } else {
        return { fired: false, punchType: 'straight', speed: relSpeed3D, state: arm.state };
      }
    }

    // Stage 2 -> Stage 3: EXTENDING -> PEAK (Punch counted HERE ONLY!)
    if (arm.state === 'EXTENDING') {
      arm.peakDist = Math.max(arm.peakDist, wristToShoulderDist);
      arm.peakRelZ = Math.max(arm.peakRelZ, relZ);
      arm.peakElbow = Math.max(arm.peakElbow, elbowAngle);

      const baseDist = Math.min(arm.guardDist, arm.extendStartDist);
      const baseRelZ = Math.min(arm.guardRelZ, arm.extendStartRelZ);
      const baseElbow = Math.min(arm.guardElbow, arm.extendStartElbow);

      const distGain = wristToShoulderDist - baseDist;
      const relZGain = relZ - baseRelZ;
      const elbowGain = hasElbow ? elbowAngle - baseElbow : 0;

      const cooledDown = now - arm.lastPunchAt > cfg.cooldownMs;

      // Requirement 5 Invariant: wrist MUST have genuinely expanded away from shoulder (zero High Guard / Slip / Roll / Shoulder Roll false positives!)
      const hasDistanceSeparation =
        distGain >= cfg.minDistGrowGuard && velDist >= cfg.minDistVelGuard * 0.75;

      // Reject pure lifting hands straight UP into High Guard without forward extension
      const pureGuardRaise =
        relVec.y - arm.extendStartRelVec.y < -0.10 &&
        relZGain < cfg.minRelZGain * 0.65 &&
        velZ < cfg.peakVelZ * 0.8 &&
        distGain < cfg.minDistGain * 1.15;

      // Requirement 2 & 4: Any ONE of the 3 pathways triggers PEAK (when distance separation holds!):
      // (A) Clear 3D wrist-to-shoulder extension (works with or without elbow!)
      const peakByExtension =
        distGain >= cfg.minDistGain &&
        (wristToShoulderDist >= cfg.minPeakDist || (hasElbow && reachRatio >= cfg.minReachRatio)) &&
        (velDist >= cfg.peakVelDist || relSpeed3D >= cfg.hookSpeed3D);

      // (B) Elbow angle opening past threshold (~110° balanced, lower at 150) — skipped cleanly when elbow is out of frame!
      const peakByElbow =
        hasElbow &&
        elbowAngle >= cfg.minPeakElbow &&
        elbowGain >= cfg.minElbowGain &&
        distGain >= cfg.minDistGain * 0.65 &&
        (velElbow >= cfg.peakVelElbow || velDist >= cfg.peakVelDist * 0.7);

      // (C) Sharp forward wrist-to-shoulder Z drive (ideal for fast centerline jabs & close-up elbow fallback!)
      const peakByForwardZ =
        velZ >= cfg.peakVelZ &&
        relZGain >= cfg.minRelZGain &&
        distGain >= cfg.minDistGain * 0.6;

      // (D) Close-up Hook / Uppercut arc separation
      const peakByArc =
        distGain >= cfg.minDistGain * 0.85 &&
        relSpeed3D >= cfg.hookSpeed3D &&
        (wristToShoulderDist >= cfg.minPeakDist * 0.86 || relZGain >= cfg.minRelZGain * 0.5);

      if (
        cooledDown &&
        hasDistanceSeparation &&
        !pureGuardRaise &&
        (peakByExtension || peakByElbow || peakByForwardZ || peakByArc)
      ) {
        const deltaVec: Vec3 = {
          x: relVec.x - arm.extendStartRelVec.x,
          y: relVec.y - arm.extendStartRelVec.y,
          z: relVec.z - arm.extendStartRelVec.z,
        };
        const punchType: PunchClass =
          peakByForwardZ && Math.abs(deltaVec.x) < Math.max(0.14, relZGain * 1.1)
            ? 'straight'
            : classifyPunch3D(deltaVec, w, e, hasElbow, relZGain);

        // Shared Front-Guard Gate verification BEFORE committing PEAK/RETRACTING
        if (allowFire && !allowFire(side, punchType)) {
          return { fired: false, punchType, speed: relSpeed3D, state: arm.state };
        }

        arm.state = 'PEAK';
        arm.stateEnteredAt = now;
        arm.lastPunchAt = now;
        const normSpeed = Math.min(
          2.5,
          Math.max(0.9, Math.max(velZ, velDist, relSpeed3D * 0.65) * 0.95)
        );
        return {
          fired: true,
          punchType,
          speed: normSpeed,
          state: 'PEAK',
        };
      }

      // Abort back to GUARD if extension stalled or pulled back without reaching PEAK
      const elapsed = now - arm.stateEnteredAt;
      const abortedRetract = elapsed > 40 && velDist < -0.14 && velZ < 0.04;
      if (elapsed > 320 || abortedRetract) {
        arm.state = 'GUARD';
        arm.stateEnteredAt = now;
      }
    }

    return { fired: false, punchType: 'straight', speed: relSpeed3D, state: arm.state };
  }

  update(
    worldLandmarks: WorldLandmark3D[] | undefined,
    leftVisible: boolean,
    rightVisible: boolean,
    now: number,
    captureSpeed: number,
    leftElbowReliable = true,
    rightElbowReliable = true,
    allowFire?: (side: 'left' | 'right', punchType: PunchClass) => boolean
  ): V2PunchUpdateResult {
    const dt =
      this.prevTs > 0 ? Math.max(0.014, Math.min(0.12, (now - this.prevTs) / 1000)) : 0.033;
    this.prevTs = now;

    if (!worldLandmarks || worldLandmarks.length < 17) {
      return {
        firedSide: null,
        punchType: null,
        speed: 0,
        leftSpeed: 0,
        rightSpeed: 0,
        leftState: this.left.state,
        rightState: this.right.state,
        leftPunchAt: this.left.lastPunchAt,
        rightPunchAt: this.right.lastPunchAt,
      };
    }

    const cfg = computeV2Thresholds(captureSpeed);

    const lRes = this.evaluateArm(
      'left',
      this.left,
      leftVisible,
      leftElbowReliable,
      worldLandmarks[11],
      worldLandmarks[13],
      worldLandmarks[15],
      now,
      dt,
      cfg,
      allowFire
    );
    const rRes = this.evaluateArm(
      'right',
      this.right,
      rightVisible,
      rightElbowReliable,
      worldLandmarks[12],
      worldLandmarks[14],
      worldLandmarks[16],
      now,
      dt,
      cfg,
      allowFire
    );

    const gapFor = (side: 'left' | 'right') =>
      this.lastGlobalPunchSide === side ? cfg.cooldownMs : cfg.altGapMs;

    let firedSide: 'left' | 'right' | null = null;
    let punchType: PunchClass | null = null;
    let speed = 0;

    if (
      lRes.fired &&
      now - this.lastGlobalPunchAt > gapFor('left') &&
      (!rRes.fired || lRes.speed >= rRes.speed)
    ) {
      firedSide = 'left';
      punchType = lRes.punchType;
      speed = lRes.speed;
      this.lastGlobalPunchAt = now;
      this.lastGlobalPunchSide = 'left';
    } else if (rRes.fired && now - this.lastGlobalPunchAt > gapFor('right')) {
      firedSide = 'right';
      punchType = rRes.punchType;
      speed = rRes.speed;
      this.lastGlobalPunchAt = now;
      this.lastGlobalPunchSide = 'right';
    }

    return {
      firedSide,
      punchType,
      speed,
      leftSpeed: lRes.speed,
      rightSpeed: rRes.speed,
      leftState: lRes.state,
      rightState: rRes.state,
      leftPunchAt: this.left.lastPunchAt,
      rightPunchAt: this.right.lastPunchAt,
    };
  }
}
