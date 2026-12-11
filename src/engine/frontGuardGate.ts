import type { PunchClass } from '../types/boxing';

export interface GateLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
}

interface ArmGuardState {
  initialized: boolean;
  // Front-guard zone tracking
  inFrontGuard: boolean;
  frontGuardSince: number;
  frontGuardGraceUntil: number;
  // Baselines recorded while hands sit in Front Guard
  guardWristToShoulder: number;
  guardNoseFwdZ: number;
  guardReach3D: number;
  guardElbowDeg: number;
  // Current frame metrics
  wristToShoulder: number;
  noseFwdZ: number;
  reach3D: number;
  elbowDeg: number;
  elbowReliable: boolean;
  // Previous frame history for coherence & flicker detection
  prevWristToShoulder: number;
  prevNoseFwdZ: number;
  prevW3: { x: number; y: number; z: number };
  prevWVis: number;
  prevEVis: number;
  // Stability & coherent extension tracking
  coherentExtendFrames: number;
  stableFrames: number;
  trackingUnstableUntil: number;
  lastGenuineLaunchAt: number;
}

function createArmGuardState(): ArmGuardState {
  return {
    initialized: false,
    inFrontGuard: false,
    frontGuardSince: 0,
    frontGuardGraceUntil: 0,
    guardWristToShoulder: 0.22,
    guardNoseFwdZ: 0.05,
    guardReach3D: 0.48,
    guardElbowDeg: 75,
    wristToShoulder: 0.22,
    noseFwdZ: 0.05,
    reach3D: 0.48,
    elbowDeg: 75,
    elbowReliable: false,
    prevWristToShoulder: 0.22,
    prevNoseFwdZ: 0.05,
    prevW3: { x: 0, y: 0, z: 0 },
    prevWVis: 0,
    prevEVis: 0,
    coherentExtendFrames: 0,
    stableFrames: 0,
    trackingUnstableUntil: 0,
    lastGenuineLaunchAt: 0,
  };
}

function dist3D(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function calcArmMetrics(s: GateLandmark, e: GateLandmark, w: GateLandmark) {
  const upper = dist3D(s, e);
  const fore = dist3D(e, w);
  const total = Math.max(0.12, upper + fore);
  const wristToShoulder = dist3D(s, w);
  const reach3D = Math.min(1, wristToShoulder / total);

  const v1x = s.x - e.x;
  const v1y = s.y - e.y;
  const v1z = s.z - e.z;
  const v2x = w.x - e.x;
  const v2y = w.y - e.y;
  const v2z = w.z - e.z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  let elbowDeg = 80;
  if (m1 > 1e-4 && m2 > 1e-4) {
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2)));
    elbowDeg = (Math.acos(cos) * 180) / Math.PI;
  }

  return { wristToShoulder, reach3D, elbowDeg };
}

const MAX_SPEED = 150;

function computeGateThresholds(captureSpeed: number) {
  const clamped = Math.max(1, Math.min(MAX_SPEED, Math.round(captureSpeed || 55)));
  const t = (clamped - 1) / (MAX_SPEED - 1);
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    // True forward extension past Front Guard (meters)
    reqDistGain: lerp(0.125, 0.068),
    reqNoseFwdGain: lerp(0.115, 0.060),
    reqMinNoseFwdZ: lerp(0.19, 0.115),
    reqNoElbowDist: lerp(0.40, 0.31),
    // True arm unfolding (reach ratio & elbow degrees)
    reqReach3D: lerp(0.73, 0.59),
    reqElbowDeg: lerp(116, 98),
    reqReachGain: lerp(0.11, 0.052),
    reqElbowGain: lerp(18, 9),
    // Full extension override (allows an ultra-fast 1-frame full jab if tracking is clean)
    fullReach3D: lerp(0.82, 0.72),
    fullElbowDeg: lerp(136, 118),
  };
}

/**
 * Shared Front-Guard Gate applied to BOTH V1 and V2 punch engines.
 *
 * Prevents phantom JAB/straight detections when hands are held in Front Guard / High Guard
 * in front of the face/chin (including MediaPipe Z-jitter & visibility flicker during face occlusion),
 * while allowing real forward JABs thrown from Front Guard to pass immediately.
 */
export class SharedFrontGuardGate {
  private left: ArmGuardState = createArmGuardState();
  private right: ArmGuardState = createArmGuardState();
  private prevTs = 0;
  private prevNoseVis = 0;
  private faceFlickerUntil = 0;
  private lastBodyValidAt = 0;

  reset() {
    this.left = createArmGuardState();
    this.right = createArmGuardState();
    this.prevTs = 0;
    this.prevNoseVis = 0;
    this.faceFlickerUntil = 0;
    this.lastBodyValidAt = 0;
  }

  /**
   * Called when face/pose briefly drops out (e.g., hand blocking camera/face).
   * Suppresses false occlusion punches while hands were in Front Guard without a coherent launch.
   */
  noteFaceOccluded(now: number) {
    if (this.isAnyFrontGuardActive(now)) {
      this.faceFlickerUntil = Math.max(this.faceFlickerUntil, now + 260);
    }
  }

  isAnyFrontGuardActive(now: number): boolean {
    return (
      this.left.inFrontGuard ||
      this.right.inFrontGuard ||
      now < this.left.frontGuardGraceUntil ||
      now < this.right.frontGuardGraceUntil
    );
  }

  private updateArm(
    arm: ArmGuardState,
    visible: boolean,
    nose2: GateLandmark,
    s2: GateLandmark,
    e2: GateLandmark,
    w2: GateLandmark,
    nose3: GateLandmark,
    s3: GateLandmark,
    e3: GateLandmark,
    w3: GateLandmark,
    shoulderY: number,
    guardBand: number,
    invSpan: number,
    aspect: number,
    noseVis: number,
    noseFlickered: boolean,
    now: number,
    dt: number
  ) {
    const wVis = w2.visibility ?? 0;
    const wPres = w2.presence ?? 1;
    const eVis = e2.visibility ?? 0;
    const ePres = e2.presence ?? 1;

    if (!visible) {
      // If the arm vanished while in Front Guard, mark tracking unstable briefly so re-appearance jitter can't fire JAB
      if (arm.inFrontGuard || now < arm.frontGuardGraceUntil) {
        arm.trackingUnstableUntil = Math.max(arm.trackingUnstableUntil, now + 260);
      }
      arm.coherentExtendFrames = 0;
      arm.stableFrames = 0;
      arm.prevWVis = wVis;
      arm.prevEVis = eVis;
      return;
    }

    const fnX = (w2.x - nose2.x) * invSpan;
    const fnY = ((w2.y - nose2.y) * aspect) * invSpan;
    const wristFromNose2D = Math.hypot(fnX, fnY);
    const { wristToShoulder, reach3D, elbowDeg } = calcArmMetrics(s3, e3, w3);
    // In MediaPipe worldLandmarks, -Z points toward the camera lens
    const noseFwdZ = nose3.z - w3.z;
    const elbowReliable =
      e2.x >= 0.01 &&
      e2.x <= 0.99 &&
      e2.y >= 0.01 &&
      e2.y <= 0.97 &&
      eVis >= 0.45 &&
      ePres >= 0.52;

    // Front-Guard spatial shell: wrist is raised near the face/chin/cheeks (not down at waist)
    const wristNearFace2D = wristFromNose2D < 0.85 && w2.y < shoulderY + guardBand * 0.65;
    // Also detect tucked guard even if 2D projection shifts slightly: arm compact + hand near face height
    const armCompactAtFace =
      w2.y < shoulderY + guardBand * 0.55 &&
      wristFromNose2D < 1.0 &&
      reach3D < 0.62 &&
      (!elbowReliable || elbowDeg < 102);
    const inGuardZoneNow = wristNearFace2D || armCompactAtFace;

    if (!arm.initialized) {
      arm.initialized = true;
      arm.inFrontGuard = inGuardZoneNow;
      arm.frontGuardSince = inGuardZoneNow ? now : 0;
      arm.frontGuardGraceUntil = inGuardZoneNow ? now + 240 : 0;
      arm.guardWristToShoulder = wristToShoulder;
      arm.guardNoseFwdZ = noseFwdZ;
      arm.guardReach3D = reach3D;
      arm.guardElbowDeg = elbowDeg;
      arm.wristToShoulder = wristToShoulder;
      arm.noseFwdZ = noseFwdZ;
      arm.reach3D = reach3D;
      arm.elbowDeg = elbowDeg;
      arm.elbowReliable = elbowReliable;
      arm.prevWristToShoulder = wristToShoulder;
      arm.prevNoseFwdZ = noseFwdZ;
      arm.prevW3 = { x: w3.x, y: w3.y, z: w3.z };
      arm.prevWVis = wVis;
      arm.prevEVis = eVis;
      return;
    }

    if (inGuardZoneNow) {
      if (!arm.inFrontGuard) arm.frontGuardSince = now;
      arm.inFrontGuard = true;
      arm.frontGuardGraceUntil = now + 240;
    } else {
      arm.inFrontGuard = false;
    }
    const frontGuardActive = arm.inFrontGuard || now < arm.frontGuardGraceUntil;

    const dDist = wristToShoulder - arm.prevWristToShoulder;
    const dNoseFwdZ = noseFwdZ - arm.prevNoseFwdZ;
    const distVel = dDist / dt;
    const noseFwdZVel = dNoseFwdZ / dt;
    const rawStep3D = dist3D(w3, arm.prevW3);

    // Requirement 3: Detect confidence flicker, occlusion drop, or unphysical 1-frame Z-teleport while hands are in Front Guard
    const visWeak = wVis < 0.54 || wPres < 0.60;
    const visFlickered =
      Math.abs(wVis - arm.prevWVis) > 0.17 ||
      (elbowReliable && Math.abs(eVis - arm.prevEVis) > 0.22);
    const faceOccludedJitter = frontGuardActive && (noseVis < 0.50 || noseFlickered);
    const unphysicalTeleport =
      frontGuardActive &&
      rawStep3D > 0.24 &&
      arm.coherentExtendFrames === 0 &&
      (!elbowReliable || elbowDeg < 115);

    const frameUnstable =
      frontGuardActive && (visWeak || visFlickered || faceOccludedJitter || unphysicalTeleport);

    if (frameUnstable) {
      // Only lock out if NOT already mid-flight on a coherent real jab launch!
      if (arm.coherentExtendFrames < 2) {
        arm.trackingUnstableUntil = Math.max(arm.trackingUnstableUntil, now + 250);
      }
      arm.stableFrames = 0;
    } else {
      arm.stableFrames = Math.min(10, arm.stableFrames + 1);
    }

    // Track coherent multi-frame forward arm extension (kills 1-frame Z-jitter spikes!)
    const isCoherentForwardStep =
      !unphysicalTeleport &&
      distVel >= 0.18 &&
      noseFwdZVel >= 0.16 &&
      dDist > 0.008 &&
      dNoseFwdZ > 0.007;

    if (isCoherentForwardStep) {
      arm.coherentExtendFrames = Math.min(8, arm.coherentExtendFrames + 1);
      if (
        arm.coherentExtendFrames >= 2 &&
        wristToShoulder - arm.guardWristToShoulder >= 0.06 &&
        noseFwdZ - arm.guardNoseFwdZ >= 0.055
      ) {
        arm.lastGenuineLaunchAt = now;
      }
    } else if (distVel < 0.05 || noseFwdZVel < 0.05) {
      arm.coherentExtendFrames = 0;
    }

    // Adapt Front-Guard resting baseline ONLY when arm is compact & calm (never absorbs a real jab!)
    const isCalmAtGuard =
      frontGuardActive &&
      Math.abs(distVel) < 0.20 &&
      Math.abs(noseFwdZVel) < 0.22 &&
      reach3D < 0.64 &&
      (!elbowReliable || elbowDeg < 104);

    if (isCalmAtGuard) {
      const a = 0.22;
      arm.guardWristToShoulder = arm.guardWristToShoulder * (1 - a) + wristToShoulder * a;
      arm.guardNoseFwdZ = arm.guardNoseFwdZ * (1 - a) + noseFwdZ * a;
      arm.guardReach3D = arm.guardReach3D * (1 - a) + reach3D * a;
      if (elbowReliable) {
        arm.guardElbowDeg = arm.guardElbowDeg * (1 - a) + elbowDeg * a;
      }
    } else if (distVel < -0.08 && frontGuardActive) {
      // Pulling hand back into Front Guard lowers baseline cleanly for the next real jab
      arm.guardWristToShoulder = Math.min(arm.guardWristToShoulder, wristToShoulder);
      arm.guardNoseFwdZ = Math.min(arm.guardNoseFwdZ, noseFwdZ);
      arm.guardReach3D = Math.min(arm.guardReach3D, reach3D);
      if (elbowReliable) {
        arm.guardElbowDeg = Math.min(arm.guardElbowDeg, elbowDeg);
      }
    }

    arm.wristToShoulder = wristToShoulder;
    arm.noseFwdZ = noseFwdZ;
    arm.reach3D = reach3D;
    arm.elbowDeg = elbowDeg;
    arm.elbowReliable = elbowReliable;
    arm.prevWristToShoulder = wristToShoulder;
    arm.prevNoseFwdZ = noseFwdZ;
    arm.prevW3 = { x: w3.x, y: w3.y, z: w3.z };
    arm.prevWVis = wVis;
    arm.prevEVis = eVis;
  }

  /**
   * Call once per valid pose frame (BEFORE V1 or V2 evaluates punches).
   */
  updateFrame(
    lm2: GateLandmark[],
    lm3: GateLandmark[],
    leftVisible: boolean,
    rightVisible: boolean,
    shoulderY: number,
    guardBand: number,
    invSpan: number,
    aspect: number,
    now: number
  ) {
    const dt =
      this.prevTs > 0 ? Math.max(0.014, Math.min(0.12, (now - this.prevTs) / 1000)) : 0.033;
    this.prevTs = now;
    this.lastBodyValidAt = now;

    const nose2 = lm2[0];
    const nose3 = lm3[0];
    const noseVis = nose2.visibility ?? 0.8;
    const noseFlickered = this.prevNoseVis > 0 && Math.abs(noseVis - this.prevNoseVis) > 0.18;
    if (noseFlickered && this.isAnyFrontGuardActive(now)) {
      this.faceFlickerUntil = Math.max(this.faceFlickerUntil, now + 240);
    }
    this.prevNoseVis = noseVis;

    this.updateArm(
      this.left,
      leftVisible,
      nose2,
      lm2[11],
      lm2[13],
      lm2[15],
      nose3,
      lm3[11],
      lm3[13],
      lm3[15],
      shoulderY,
      guardBand,
      invSpan,
      aspect,
      noseVis,
      noseFlickered,
      now,
      dt
    );
    this.updateArm(
      this.right,
      rightVisible,
      nose2,
      lm2[12],
      lm2[14],
      lm2[16],
      nose3,
      lm3[12],
      lm3[14],
      lm3[16],
      shoulderY,
      guardBand,
      invSpan,
      aspect,
      noseVis,
      noseFlickered,
      now,
      dt
    );
  }

  /**
   * Shared verification gate called by BOTH V1 and V2 right before emitting a punch.
   * Returns `false` to suppress phantom Front-Guard JABs, or `true` when real forward arm extension is proven.
   */
  verifyPunch(
    side: 'left' | 'right',
    punchType: PunchClass,
    now: number,
    captureSpeed: number
  ): boolean {
    const arm = side === 'left' ? this.left : this.right;
    if (!arm.initialized) return true;

    const frontGuardActive = arm.inFrontGuard || now < arm.frontGuardGraceUntil;
    if (!frontGuardActive) {
      // Hand is clearly outside Front Guard shell — allow normal open-stance punches freely
      return true;
    }

    const cfg = computeGateThresholds(captureSpeed);
    const distGain = arm.wristToShoulder - arm.guardWristToShoulder;
    const noseFwdGain = arm.noseFwdZ - arm.guardNoseFwdZ;
    const reachGain = arm.reach3D - arm.guardReach3D;
    const elbowGain = arm.elbowDeg - arm.guardElbowDeg;

    // Requirement 3: Suppress jitter/flicker while hands are in front of the face
    const unstableNow = now < arm.trackingUnstableUntil || now < this.faceFlickerUntil;
    if (unstableNow && arm.coherentExtendFrames < 2 && now - arm.lastGenuineLaunchAt > 180) {
      return false;
    }

    // Hooks / Uppercuts launched out of Front Guard must still show clear wrist-to-shoulder expansion
    if (punchType !== 'straight') {
      const hookExpanded =
        distGain >= cfg.reqDistGain * 0.85 &&
        (arm.coherentExtendFrames >= 2 ||
          (arm.elbowReliable && (arm.reach3D >= cfg.reqReach3D || elbowGain >= cfg.reqElbowGain)));
      return hookExpanded;
    }

    // Requirement 1 & 2: Strict Real Forward Arm Extension Verification for JAB / Cross from Front Guard!
    // (a) Wrist must truly project forward PAST the Front-Guard face plane
    const forwardPastFace =
      distGain >= cfg.reqDistGain &&
      noseFwdGain >= cfg.reqNoseFwdGain &&
      arm.noseFwdZ >= cfg.reqMinNoseFwdZ;

    if (!forwardPastFace) return false;

    // (b) Arm must genuinely unfold (not stay tightly bent against cheeks/chin)
    const armUnfolded = arm.elbowReliable
      ? (arm.reach3D >= cfg.reqReach3D || arm.elbowDeg >= cfg.reqElbowDeg) &&
        (reachGain >= cfg.reqReachGain || elbowGain >= cfg.reqElbowGain)
      : arm.wristToShoulder >= cfg.reqNoElbowDist &&
        distGain >= cfg.reqDistGain * 1.2 &&
        noseFwdGain >= cfg.reqNoseFwdGain * 1.2;

    if (!armUnfolded) return false;

    // (c) Must be coherent multi-frame extension (blocks 1-frame Z-teleports) OR unmistakable clean full extension
    const fullCleanExtension =
      !unstableNow &&
      arm.stableFrames >= 2 &&
      arm.elbowReliable &&
      arm.reach3D >= cfg.fullReach3D &&
      arm.elbowDeg >= cfg.fullElbowDeg &&
      noseFwdGain >= cfg.reqNoseFwdGain * 1.25;

    if (arm.coherentExtendFrames < 2 && !fullCleanExtension) {
      return false;
    }

    return true;
  }

  /**
   * Shared gate for face-occluded frames (V1 optical centerline jab & V2 !faceVisible pass-through).
   * If hands were sitting in Front Guard, blocks occlusion-only triggers unless a real coherent launch
   * occurred immediately prior (<190ms).
   */
  verifyOccludedPunch(side: 'left' | 'right', now: number): boolean {
    if (now - this.lastBodyValidAt > 360) return false;
    const arm = side === 'left' ? this.left : this.right;
    const anyGuard = this.isAnyFrontGuardActive(now);
    if (!anyGuard) return true;
    return now - arm.lastGenuineLaunchAt < 190 || arm.coherentExtendFrames >= 2;
  }
}
