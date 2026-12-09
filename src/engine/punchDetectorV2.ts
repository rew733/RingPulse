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
 * Adaptive One-Euro Filter (Casiez et al., CHI 2012) for a single 1D channel.
 * Suppresses micro-jitter during static High Guard / Slip / Roll (low cutoff),
 * while opening bandwidth instantaneously during high-velocity jab launches (high beta).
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

  filter(x: number, dt: number, minCutoff: number, beta: number, dCutoff = 1.0): number {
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

  filter(p: WorldLandmark3D, dt: number, minCutoff: number, beta: number): Vec3 {
    return {
      x: this.fx.filter(p.x, dt, minCutoff, beta),
      y: this.fy.filter(p.y, dt, minCutoff, beta),
      z: this.fz.filter(p.z, dt, minCutoff, beta),
    };
  }
}

interface V2Thresholds {
  minCutoff: number;
  beta: number;
  // Stage transitions (GUARD -> EXTENDING)
  startVelDist: number;
  startVelElbow: number;
  startVelZ: number;
  // Peak punch confirmation (EXTENDING -> PEAK)
  minPeakDist: number;
  minReachRatio: number;
  minPeakElbow: number;
  minDistGain: number;
  minRelZGain: number;
  minElbowGain: number;
  peakVelDist: number;
  peakVelZ: number;
  hookSpeed3D: number;
  // Retraction re-arm (RETRACTING -> GUARD)
  retractDistDrop: number;
  retractZDrop: number;
  guardDistMax: number;
  guardElbowMax: number;
  // Timing
  cooldownMs: number;
  altGapMs: number;
}

const MAX_SPEED = 150;

/**
 * Maps the shared 1..150 capture speed slider to pure 3D metric (meter/degree) FSM thresholds.
 */
function computeV2Thresholds(captureSpeed: number): V2Thresholds {
  const clamped = Math.max(1, Math.min(MAX_SPEED, Math.round(captureSpeed || 55)));
  const t = (clamped - 1) / (MAX_SPEED - 1);
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    minCutoff: lerp(1.35, 2.35),
    beta: lerp(14, 34),
    startVelDist: lerp(0.52, 0.21),
    startVelElbow: lerp(82, 32),
    startVelZ: lerp(0.54, 0.21),
    minPeakDist: lerp(0.41, 0.30),
    minReachRatio: lerp(0.75, 0.56),
    minPeakElbow: lerp(120, 92),
    minDistGain: lerp(0.115, 0.048),
    minRelZGain: lerp(0.115, 0.045),
    minElbowGain: lerp(20, 8),
    peakVelDist: lerp(0.72, 0.28),
    peakVelZ: lerp(0.76, 0.30),
    hookSpeed3D: lerp(1.42, 0.62),
    retractDistDrop: lerp(0.085, 0.036),
    retractZDrop: lerp(0.085, 0.036),
    guardDistMax: lerp(0.30, 0.26),
    guardElbowMax: lerp(104, 92),
    cooldownMs: Math.round(lerp(210, 55)),
    altGapMs: Math.round(lerp(105, 32)),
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
  relZGain: number
): PunchClass {
  // In MediaPipe poseWorldLandmarks: -Y is UP, -Z is TOWARD CAMERA, X is lateral
  const upGain = -relVecDelta.y;
  const latGain = Math.abs(relVecDelta.x);
  const fwdGain = Math.max(0, relZGain, -relVecDelta.z);

  if (upGain > 0.14 && upGain > fwdGain * 0.9 && elbow.y > wrist.y - 0.04) {
    return 'uppercut';
  }
  if (latGain > 0.14 && latGain > fwdGain * 0.85 && latGain > upGain * 1.05) {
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
  stillFrames: number;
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
    stillFrames: 0,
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
  arm.stillFrames = 0;
}

interface ArmEvalOut {
  fired: boolean;
  punchType: PunchClass;
  speed: number;
  state: ArmFsmState;
}

/**
 * Isolated V2 3D-World Biomechanical FSM Punch Detector.
 *
 * Uses ONLY MediaPipe `poseWorldLandmarks` (metric 3D space, meters).
 * Zero 2D screen-space coordinates, zero optical face-loom sensor.
 * Immune to High Guard, Slip, Roll, and Mayweather Shoulder Roll false positives,
 * while capturing fast centerline jabs covering the face immediately.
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
    arm: ArmFsm,
    visible: boolean,
    sRaw: WorldLandmark3D | undefined,
    eRaw: WorldLandmark3D | undefined,
    wRaw: WorldLandmark3D | undefined,
    now: number,
    dt: number,
    cfg: V2Thresholds
  ): ArmEvalOut {
    if (!visible || !sRaw || !eRaw || !wRaw) {
      if (now - arm.lastSeenAt > 260) {
        resetArmFsm(arm);
      }
      return { fired: false, punchType: 'straight', speed: 0, state: arm.state };
    }

    arm.lastSeenAt = now;

    // 1. Apply Adaptive One-Euro Filter independently to Shoulder, Elbow, and Wrist (3D meters)
    const s = arm.filterS.filter(sRaw, dt, cfg.minCutoff, cfg.beta);
    const e = arm.filterE.filter(eRaw, dt, cfg.minCutoff, cfg.beta);
    const w = arm.filterW.filter(wRaw, dt, cfg.minCutoff, cfg.beta);

    // 2. Pure 3D Arm Biomechanics (completely invariant to camera translation / Slip / Roll / Shoulder Roll!)
    const upperLen = dist3(s, e);
    const foreLen = dist3(e, w);
    const armTotalLen = Math.max(0.28, upperLen + foreLen);

    // (a) 3D distance between wrist and shoulder (meters)
    const wristToShoulderDist = dist3(s, w);
    const reachRatio = Math.min(1, wristToShoulderDist / armTotalLen);

    // (b) 3D interior elbow angle (degrees)
    const elbowAngle = elbowAngle3D(s, e, w);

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
    const velElbow = (elbowAngle - arm.prevElbow) / dt;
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
      Math.abs(velDist) < 0.22 && Math.abs(velZ) < 0.24 && Math.abs(velElbow) < 35;
    if (isCalm) {
      arm.stillFrames = Math.min(20, arm.stillFrames + 1);
    } else {
      arm.stillFrames = 0;
    }

    // 3. 4-Stage Finite State Machine: GUARD -> EXTENDING -> PEAK -> RETRACTING
    // If previous frame just fired in PEAK, immediately advance to RETRACTING
    if (arm.state === 'PEAK') {
      arm.state = 'RETRACTING';
      arm.stateEnteredAt = now;
    }

    if (arm.state === 'RETRACTING') {
      arm.peakDist = Math.max(arm.peakDist, wristToShoulderDist);
      arm.peakRelZ = Math.max(arm.peakRelZ, relZ);
      arm.peakElbow = Math.max(arm.peakElbow, elbowAngle);

      const retractedDist = arm.peakDist - wristToShoulderDist >= cfg.retractDistDrop;
      const retractedZ = arm.peakRelZ - relZ >= cfg.retractZDrop;
      const pullingBack = velDist < -0.10 || velZ < -0.12 || velElbow < -28;
      const backInGuard =
        wristToShoulderDist <= Math.max(arm.guardDist + 0.065, cfg.guardDistMax) &&
        elbowAngle <= cfg.guardElbowMax;
      const stationarySafetyRearm =
        now - arm.lastPunchAt > Math.max(480, cfg.cooldownMs * 3) && arm.stillFrames >= 4;

      if (
        (retractedDist && pullingBack) ||
        (retractedZ && pullingBack) ||
        backInGuard ||
        (retractedDist && retractedZ)
      ) {
        arm.state = 'GUARD';
        arm.stateEnteredAt = now;
        arm.guardDist = Math.min(arm.guardDist, wristToShoulderDist);
        arm.guardRelZ = Math.min(arm.guardRelZ, relZ);
        arm.guardElbow = Math.min(arm.guardElbow, elbowAngle);
      } else if (stationarySafetyRearm) {
        arm.state = 'GUARD';
        arm.stateEnteredAt = now;
        // Anchor baseline to current stationary pose so a held-out arm never re-fires
        arm.guardDist = wristToShoulderDist;
        arm.guardRelZ = relZ;
        arm.guardElbow = elbowAngle;
      }

      return { fired: false, punchType: 'straight', speed: relSpeed3D, state: arm.state };
    }

    if (arm.state === 'GUARD') {
      // Smoothly adapt guard baseline when hand is calm/tucked (High Guard, Philly Shell, Slip, Roll)
      if (
        isCalm ||
        (wristToShoulderDist < cfg.minPeakDist - 0.04 && elbowAngle < cfg.minPeakElbow - 10)
      ) {
        const adapt = isCalm ? 0.18 : 0.08;
        arm.guardDist = arm.guardDist * (1 - adapt) + wristToShoulderDist * adapt;
        arm.guardRelZ = arm.guardRelZ * (1 - adapt) + relZ * adapt;
        arm.guardElbow = arm.guardElbow * (1 - adapt) + elbowAngle * adapt;
      }

      // Check GUARD -> EXTENDING launch criteria (pure 3D extension + elbow opening + forward Z drive)
      const straightLaunch =
        velDist >= cfg.startVelDist &&
        velElbow >= cfg.startVelElbow &&
        velZ >= cfg.startVelZ;

      const arcLaunch =
        velDist >= cfg.startVelDist * 1.15 &&
        relSpeed3D >= cfg.hookSpeed3D * 0.85 &&
        velElbow >= cfg.startVelElbow * 0.55 &&
        velZ >= cfg.startVelZ * 0.35;

      if (straightLaunch || arcLaunch) {
        arm.state = 'EXTENDING';
        arm.stateEnteredAt = now;
        arm.extendStartDist = Math.min(arm.guardDist, wristToShoulderDist);
        arm.extendStartRelZ = Math.min(arm.guardRelZ, relZ);
        arm.extendStartElbow = Math.min(arm.guardElbow, elbowAngle);
        arm.extendStartRelVec = { ...relVec };
        arm.peakDist = wristToShoulderDist;
        arm.peakRelZ = relZ;
        arm.peakElbow = elbowAngle;
        // Fall through to EXTENDING check on the SAME frame so explosive 1-frame jabs have 0ms lag!
      } else {
        return { fired: false, punchType: 'straight', speed: relSpeed3D, state: arm.state };
      }
    }

    // Stage 2 -> Stage 3: EXTENDING -> PEAK (Punch is counted HERE ONLY!)
    if (arm.state === 'EXTENDING') {
      arm.peakDist = Math.max(arm.peakDist, wristToShoulderDist);
      arm.peakRelZ = Math.max(arm.peakRelZ, relZ);
      arm.peakElbow = Math.max(arm.peakElbow, elbowAngle);

      const baseDist = Math.min(arm.guardDist, arm.extendStartDist);
      const baseRelZ = Math.min(arm.guardRelZ, arm.extendStartRelZ);
      const baseElbow = Math.min(arm.guardElbow, arm.extendStartElbow);

      const distGain = wristToShoulderDist - baseDist;
      const relZGain = relZ - baseRelZ;
      const elbowGain = elbowAngle - baseElbow;

      const cooledDown = now - arm.lastPunchAt > cfg.cooldownMs;

      // Reject pure lifting/dropping into High Guard without forward Z extension
      const upwardOnly =
        relVec.y - arm.extendStartRelVec.y < -0.10 &&
        relZGain < cfg.minRelZGain * 0.7 &&
        velZ < cfg.peakVelZ;

      const straightPeak =
        !upwardOnly &&
        (wristToShoulderDist >= cfg.minPeakDist || reachRatio >= cfg.minReachRatio) &&
        elbowAngle >= cfg.minPeakElbow &&
        distGain >= cfg.minDistGain &&
        relZGain >= cfg.minRelZGain &&
        elbowGain >= cfg.minElbowGain &&
        (velZ >= cfg.peakVelZ || velDist >= cfg.peakVelDist);

      const arcPeak =
        !upwardOnly &&
        (wristToShoulderDist >= cfg.minPeakDist * 0.88 ||
          reachRatio >= cfg.minReachRatio * 0.88) &&
        elbowAngle >= cfg.minPeakElbow - 14 &&
        distGain >= cfg.minDistGain * 0.9 &&
        relSpeed3D >= cfg.hookSpeed3D &&
        (relZGain >= cfg.minRelZGain * 0.45 || elbowGain >= cfg.minElbowGain * 0.9);

      if (cooledDown && (straightPeak || arcPeak)) {
        arm.state = 'PEAK';
        arm.stateEnteredAt = now;
        arm.lastPunchAt = now;
        const deltaVec: Vec3 = {
          x: relVec.x - arm.extendStartRelVec.x,
          y: relVec.y - arm.extendStartRelVec.y,
          z: relVec.z - arm.extendStartRelVec.z,
        };
        const punchType: PunchClass = straightPeak
          ? 'straight'
          : classifyPunch3D(deltaVec, w, e, relZGain);
        const normSpeed = Math.min(
          2.5,
          Math.max(0.85, Math.max(velZ, velDist, relSpeed3D * 0.65) * 0.85)
        );
        return {
          fired: true,
          punchType,
          speed: normSpeed,
          state: 'PEAK',
        };
      }

      // Abort back to GUARD if extension stalled, timed out, or pulled back without reaching PEAK
      const elapsed = now - arm.stateEnteredAt;
      const abortedRetract = elapsed > 45 && velDist < -0.14 && velZ < 0.05;
      if (elapsed > 360 || abortedRetract) {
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
    captureSpeed: number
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
      this.left,
      leftVisible,
      worldLandmarks[11],
      worldLandmarks[13],
      worldLandmarks[15],
      now,
      dt,
      cfg
    );
    const rRes = this.evaluateArm(
      this.right,
      rightVisible,
      worldLandmarks[12],
      worldLandmarks[14],
      worldLandmarks[16],
      now,
      dt,
      cfg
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
