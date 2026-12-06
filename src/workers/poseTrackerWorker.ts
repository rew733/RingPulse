import {
  buildTemporalFeatureVector,
  classifyTemporalWindow,
  TEMPORAL_WINDOW_SIZE,
  trainPersonalMotionModel,
  type ArmFrameSample,
  type CalibrationStep,
  type PersonalMotionModel,
  type PoseModelTier,
} from '../engine/punchMotionModel';
import type { CameraFramingMode, PunchClass } from '../types/boxing';

export interface CompactPoint2D {
  x: number;
  y: number;
  z: number;
  v: number;
}

export interface CompactPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface SkeletonDrawPoints {
  ls: { x: number; y: number };
  rs: { x: number; y: number };
  le: { x: number; y: number };
  re: { x: number; y: number };
  lw: { x: number; y: number };
  rw: { x: number; y: number };
}

export type WorkerInMessage =
  | { type: 'set_tier'; tier: PoseModelTier }
  | { type: 'video_frame'; bitmap: ImageBitmap; now: number; aspect: number }
  | { type: 'reset' }
  | { type: 'calibrate_head' }
  | { type: 'set_model'; model: PersonalMotionModel | null }
  | { type: 'start_calibration'; now: number }
  | { type: 'cancel_calibration' }
  | { type: 'finish_review' };

export type WorkerOutMessage =
  | {
      type: 'model_status';
      loading: boolean;
      ready: boolean;
      resolvedTier: PoseModelTier;
      failed?: boolean;
    }
  | {
      type: 'frame_empty';
      now: number;
    }
  | WorkerFrameResult;

export interface WorkerFrameResult {
  type: 'frame_result';
  now: number;
  fx: number;
  fy: number;
  bx: number;
  by: number;
  skeleton: SkeletonDrawPoints;
  headZone: 'center' | 'left' | 'right' | 'duck' | 'pull';
  headZoneChanged: boolean;
  guardStatus: 'high' | 'low' | 'unknown';
  guardDropAlert: boolean;
  framingMode: CameraFramingMode;
  fullBodyDetected: boolean;
  justAutoCalibrated: boolean;
  motionEnergy: number;
  lGuardLocked: boolean;
  rGuardLocked: boolean;
  lLastPunchAt: number;
  rLastPunchAt: number;
  punch: {
    side: 'left' | 'right';
    punchType: PunchClass;
    velocity: number;
    forReviewOnly: boolean;
  } | null;
  calibrationStep: CalibrationStep;
  calibrationProgress: number;
  trainedModel?: PersonalMotionModel | null;
}

/**
 * Canonical Casiez et al. One Euro Filter (1€ Filter).
 * Heavy jitter suppression in High Guard (low speed), near-0ms phase lag during explosive punches!
 */
class OneEuroFilter1D {
  public value = 0;
  public vel = 0;
  private initialized = false;
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;

  constructor(minCutoff = 1.15, beta = 1.15, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  public reset(val = 0) {
    this.value = val;
    this.vel = 0;
    this.initialized = false;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * Math.max(0.01, cutoff));
    return 1 / (1 + tau / dt);
  }

  public update(x: number, dt: number): { value: number; vel: number } {
    if (!this.initialized) {
      this.value = x;
      this.vel = 0;
      this.initialized = true;
      return { value: this.value, vel: 0 };
    }
    const safeDt = Math.max(0.008, Math.min(0.12, dt));
    const dx = (x - this.value) / safeDt;
    const aD = this.alpha(this.dCutoff, safeDt);
    this.vel = aD * dx + (1 - aD) * this.vel;

    const cutoff = this.minCutoff + this.beta * Math.abs(this.vel);
    const aX = this.alpha(cutoff, safeDt);
    this.value = aX * x + (1 - aX) * this.value;
    return { value: this.value, vel: this.vel };
  }

  public predictForward(leadSec: number): number {
    return this.value + Math.max(0, this.vel) * leadSec;
  }
}

interface UnifiedPoseFrame {
  has3D: boolean;
  hasHandTips: boolean;
  nose: CompactPoint2D;
  lShoulder: CompactPoint2D;
  rShoulder: CompactPoint2D;
  lElbow: CompactPoint2D;
  rElbow: CompactPoint2D;
  lWrist: CompactPoint2D;
  rWrist: CompactPoint2D;
  lPinky?: CompactPoint2D;
  lIndex?: CompactPoint2D;
  rPinky?: CompactPoint2D;
  rIndex?: CompactPoint2D;
  lHip?: CompactPoint2D;
  rHip?: CompactPoint2D;
  wLShoulder: CompactPoint3D;
  wLElbow: CompactPoint3D;
  wLWrist: CompactPoint3D;
  wRShoulder: CompactPoint3D;
  wRElbow: CompactPoint3D;
  wRWrist: CompactPoint3D;
}

type PoseLandmarkerInstance = {
  detectForVideo: (
    image: OffscreenCanvas | ImageBitmap,
    timestampMs: number
  ) => {
    landmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
    worldLandmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
  };
};

type MoveNetRuntime = {
  tf: typeof import('@tensorflow/tfjs-core');
  model: import('@tensorflow/tfjs-converter').GraphModel;
};

const MP_MODEL_URLS: Record<'lite' | 'full', string> = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
};

const MOVENET_TFHUB_URL = 'https://tfhub.dev/google/tfjs-model/movenet/singlepose/lightning/4';

let desiredTier: PoseModelTier = 'movenet';
let resolvedTier: PoseModelTier = 'movenet';
let moveNetRuntime: MoveNetRuntime | null = null;
let moveNetPromise: Promise<MoveNetRuntime | null> | null = null;
const mpInstances: Partial<Record<'lite' | 'full', PoseLandmarkerInstance>> = {};
const mpPromises: Partial<Record<'lite' | 'full', Promise<PoseLandmarkerInstance | null>>> = {};

// Reusable worker OffscreenCanvases (zero per-frame canvas allocations!)
let moveNetCanvas: OffscreenCanvas | null = null;
let moveNetCtx: OffscreenCanvasRenderingContext2D | null = null;
let mpCanvas: OffscreenCanvas | null = null;
let mpCtx: OffscreenCanvasRenderingContext2D | null = null;
let lastMpTimestamp = 0;

async function loadMoveNet(): Promise<MoveNetRuntime | null> {
  if (moveNetRuntime) return moveNetRuntime;
  if (moveNetPromise) return moveNetPromise;

  moveNetPromise = (async () => {
    try {
      const [tf, tfConverter, wasmBackend] = await Promise.all([
        import('@tensorflow/tfjs-core'),
        import('@tensorflow/tfjs-converter'),
        import('@tensorflow/tfjs-backend-wasm'),
      ]);

      wasmBackend.setWasmPaths(
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm@4.22.0/dist/'
      );

      let backendReady = false;
      try {
        backendReady = await tf.setBackend('wasm');
      } catch {
        backendReady = false;
      }

      if (!backendReady) {
        try {
          await import('@tensorflow/tfjs-backend-webgl');
          backendReady = await tf.setBackend('webgl');
        } catch {
          backendReady = false;
        }
      }

      await tf.ready();
      const model = await tfConverter.loadGraphModel(MOVENET_TFHUB_URL, { fromTFHub: true });

      // 1-time warmup so first real punch has zero compile lag
      const warmup = tf.zeros([1, 192, 192, 3], 'int32');
      const warmOut = model.execute(warmup);
      if (Array.isArray(warmOut)) warmOut.forEach((t) => t.dispose());
      else warmOut.dispose();
      warmup.dispose();

      moveNetRuntime = { tf, model };
      return moveNetRuntime;
    } catch {
      moveNetPromise = null;
      return null;
    }
  })();

  return moveNetPromise;
}

async function loadMediaPipe(tier: 'lite' | 'full'): Promise<PoseLandmarkerInstance | null> {
  if (mpInstances[tier]) return mpInstances[tier]!;
  if (mpPromises[tier]) return mpPromises[tier]!;

  mpPromises[tier] = (async () => {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      const modelUrl = MP_MODEL_URLS[tier];

      // For Lite inside Worker: prefer XNNPACK CPU first so we NEVER contend with Three.js WebGL!
      const delegateOrder: Array<'CPU' | 'GPU'> = tier === 'lite' ? ['CPU', 'GPU'] : ['GPU', 'CPU'];
      let inst: PoseLandmarkerInstance | null = null;
      for (const delegate of delegateOrder) {
        try {
          inst = (await vision.PoseLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: modelUrl, delegate },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.45,
            minPosePresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          })) as unknown as PoseLandmarkerInstance;
          break;
        } catch {
          inst = null;
        }
      }

      if (inst) {
        mpInstances[tier] = inst;
        return inst;
      }
      mpPromises[tier] = undefined;
      return null;
    } catch {
      mpPromises[tier] = undefined;
      return null;
    }
  })();

  return mpPromises[tier]!;
}

async function activateTier(tier: PoseModelTier) {
  desiredTier = tier;
  self.postMessage({
    type: 'model_status',
    loading: true,
    ready: false,
    resolvedTier: tier,
  } satisfies WorkerOutMessage);

  if (tier === 'movenet') {
    const mn = await loadMoveNet();
    if (desiredTier !== tier) return;
    if (mn) {
      resolvedTier = 'movenet';
      self.postMessage({
        type: 'model_status',
        loading: false,
        ready: true,
        resolvedTier: 'movenet',
      } satisfies WorkerOutMessage);
      return;
    }
    // Seamless fallback to MediaPipe Lite if MoveNet couldn't load
    const mpLite = await loadMediaPipe('lite');
    if (desiredTier !== tier) return;
    resolvedTier = 'lite';
    self.postMessage({
      type: 'model_status',
      loading: false,
      ready: Boolean(mpLite),
      resolvedTier: 'lite',
      failed: !mpLite,
    } satisfies WorkerOutMessage);
    return;
  }

  const mp = await loadMediaPipe(tier);
  if (desiredTier !== tier) return;
  if (mp) {
    resolvedTier = tier;
    self.postMessage({
      type: 'model_status',
      loading: false,
      ready: true,
      resolvedTier: tier,
    } satisfies WorkerOutMessage);
    return;
  }

  // Fallback chain: Full -> Lite -> MoveNet
  if (tier === 'full') {
    const mpLite = await loadMediaPipe('lite');
    if (desiredTier !== tier) return;
    if (mpLite) {
      resolvedTier = 'lite';
      self.postMessage({
        type: 'model_status',
        loading: false,
        ready: true,
        resolvedTier: 'lite',
      } satisfies WorkerOutMessage);
      return;
    }
  }

  const mnFallback = await loadMoveNet();
  if (desiredTier !== tier) return;
  resolvedTier = mnFallback ? 'movenet' : tier;
  self.postMessage({
    type: 'model_status',
    loading: false,
    ready: Boolean(mnFallback),
    resolvedTier,
    failed: !mnFallback,
  } satisfies WorkerOutMessage);
}

function runMoveNetOnBitmap(bitmap: ImageBitmap, aspect: number): UnifiedPoseFrame | null {
  if (!moveNetRuntime) return null;
  if (!moveNetCanvas) {
    moveNetCanvas = new OffscreenCanvas(192, 192);
    moveNetCtx = moveNetCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!moveNetCtx) return null;

  moveNetCtx.drawImage(bitmap, 0, 0, 192, 192);
  const imgData = moveNetCtx.getImageData(0, 0, 192, 192);

  const { tf, model } = moveNetRuntime;
  const outTensor = tf.tidy(() => {
    const img = tf.browser.fromPixels(imgData);
    const input = tf.cast(tf.expandDims(img, 0), 'int32');
    return model.execute(input) as import('@tensorflow/tfjs-core').Tensor;
  });

  const data = outTensor.dataSync();
  outTensor.dispose();

  if (!data || data.length < 51) return null;

  const kp = (idx: number): CompactPoint2D => ({
    y: data[idx * 3],
    x: data[idx * 3 + 1],
    z: 0,
    v: data[idx * 3 + 2],
  });

  // COCO 17-keypoint indices:
  // 0=nose, 5=lShoulder, 6=rShoulder, 7=lElbow, 8=rElbow, 9=lWrist, 10=rWrist, 11=lHip, 12=rHip
  const nose = kp(0);
  const lShoulder = kp(5);
  const rShoulder = kp(6);
  const lElbow = kp(7);
  const rElbow = kp(8);
  const lWrist = kp(9);
  const rWrist = kp(10);
  const lHip = kp(11);
  const rHip = kp(12);

  if (lShoulder.v < 0.28 || rShoulder.v < 0.28 || nose.v < 0.25) return null;

  const toPseudo3D = (p: CompactPoint2D): CompactPoint3D => ({ x: p.x, y: p.y * aspect, z: 0 });
  return {
    has3D: false,
    hasHandTips: false,
    nose,
    lShoulder,
    rShoulder,
    lElbow,
    rElbow,
    lWrist,
    rWrist,
    lHip,
    rHip,
    wLShoulder: toPseudo3D(lShoulder),
    wLElbow: toPseudo3D(lElbow),
    wLWrist: toPseudo3D(lWrist),
    wRShoulder: toPseudo3D(rShoulder),
    wRElbow: toPseudo3D(rElbow),
    wRWrist: toPseudo3D(rWrist),
  };
}

function runMediaPipeOnBitmap(
  bitmap: ImageBitmap,
  now: number,
  aspect: number
): UnifiedPoseFrame | null {
  const inst =
    resolvedTier === 'full'
      ? mpInstances.full ?? mpInstances.lite
      : mpInstances.lite ?? mpInstances.full;
  if (!inst) return null;

  const w = bitmap.width || 256;
  const h = bitmap.height || 192;
  if (!mpCanvas || mpCanvas.width !== w || mpCanvas.height !== h) {
    mpCanvas = new OffscreenCanvas(w, h);
    mpCtx = mpCanvas.getContext('2d');
  }
  if (!mpCtx) return null;

  mpCtx.drawImage(bitmap, 0, 0, w, h);
  lastMpTimestamp = Math.max(lastMpTimestamp + 1, Math.round(now));
  const result = inst.detectForVideo(mpCanvas, lastMpTimestamp);
  const lm = result.landmarks?.[0];
  if (!lm || lm.length < 17) return null;

  const pack = (idx: number): CompactPoint2D => {
    const p = lm[idx];
    return { x: p.x, y: p.y, z: p.z, v: p.visibility ?? 0.8 };
  };

  const nose = pack(0);
  const lShoulder = pack(11);
  const rShoulder = pack(12);
  if (lShoulder.v < 0.35 || rShoulder.v < 0.35 || nose.v < 0.35) return null;

  const wlm = result.worldLandmarks?.[0];
  const has3D = Boolean(wlm && wlm.length >= 17);
  const to3D = (idx: number): CompactPoint3D => {
    if (wlm && wlm.length >= 17) {
      const wp = wlm[idx];
      return { x: wp.x, y: wp.y, z: wp.z };
    }
    const lp = lm[idx];
    return { x: lp.x, y: lp.y * aspect, z: lp.z };
  };

  return {
    has3D,
    hasHandTips: lm.length >= 21,
    nose,
    lShoulder,
    rShoulder,
    lElbow: pack(13),
    rElbow: pack(14),
    lWrist: pack(15),
    rWrist: pack(16),
    lPinky: lm[17] ? pack(17) : undefined,
    lIndex: lm[19] ? pack(19) : undefined,
    rPinky: lm[18] ? pack(18) : undefined,
    rIndex: lm[20] ? pack(20) : undefined,
    lHip: lm[23] ? pack(23) : undefined,
    rHip: lm[24] ? pack(24) : undefined,
    wLShoulder: to3D(11),
    wLElbow: to3D(13),
    wLWrist: to3D(15),
    wRShoulder: to3D(12),
    wRElbow: to3D(14),
    wRWrist: to3D(16),
  };
}

// ============================================================
// One Euro Filter + Zero-Lag Boxing Biomechanics State Machine
// ============================================================

interface ArmWorkerTrack {
  phase: 'guard' | 'extending' | 'retracting';
  guardExt: number;
  guardFaceDist2D: number;
  guardHandSize: number;
  guardForearmUp: number;
  zoomStreak: number;
  launchTime: number;
  launchRelX: number;
  launchRelY: number;
  launchRelZ: number;
  peakExt: number;
  peakSpeed: number;
  lastPunchAt: number;
  oeFaceDist: OneEuroFilter1D;
  oeArmExt: OneEuroFilter1D;
  oeElbow2D: OneEuroFilter1D;
  oeForearmUp: OneEuroFilter1D;
  oeHandZoom: OneEuroFilter1D;
}

function createArmWorkerTrack(): ArmWorkerTrack {
  return {
    phase: 'guard',
    guardExt: 0.04,
    guardFaceDist2D: 0.42,
    guardHandSize: 0,
    guardForearmUp: 0.38,
    zoomStreak: 0,
    launchTime: 0,
    launchRelX: 0,
    launchRelY: 0,
    launchRelZ: 0,
    peakExt: 0,
    peakSpeed: 0,
    lastPunchAt: 0,
    // Low minCutoff crushes jitter in High Guard; high beta gives ~0ms lag on punches!
    oeFaceDist: new OneEuroFilter1D(1.1, 1.35, 1.2),
    oeArmExt: new OneEuroFilter1D(1.1, 1.35, 1.2),
    oeElbow2D: new OneEuroFilter1D(1.2, 0.08, 1.2),
    oeForearmUp: new OneEuroFilter1D(1.1, 1.15, 1.2),
    oeHandZoom: new OneEuroFilter1D(1.0, 1.1, 1.0),
  };
}

function dist3D(a: CompactPoint3D, b: CompactPoint3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function elbowAngle2DIsoDeg(
  s: CompactPoint2D,
  e: CompactPoint2D,
  w: CompactPoint2D,
  aspect: number
): number {
  const v1x = s.x - e.x;
  const v1y = (s.y - e.y) * aspect;
  const v2x = w.x - e.x;
  const v2y = (w.y - e.y) * aspect;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 0.001 || m2 < 0.001) return 75;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function armReachMetrics3D(
  s: CompactPoint3D,
  e: CompactPoint3D,
  w: CompactPoint3D
): { reachRatio: number; elbowDeg: number } {
  const upperArm = dist3D(s, e);
  const forearm = dist3D(e, w);
  const totalArm = Math.max(0.08, upperArm + forearm);
  const v1x = s.x - e.x;
  const v1y = s.y - e.y;
  const v1z = s.z - e.z;
  const v2x = w.x - e.x;
  const v2y = w.y - e.y;
  const v2z = w.z - e.z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  let elbowDeg = 90;
  if (m1 >= 0.001 && m2 >= 0.001) {
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2)));
    elbowDeg = (Math.acos(cos) * 180) / Math.PI;
  }
  return {
    reachRatio: Math.min(1, dist3D(s, w) / totalArm),
    elbowDeg,
  };
}

function classifyPunch(
  relDx: number,
  relDy: number,
  relDz: number,
  wristY: number,
  elbowY: number
): PunchClass {
  if (relDy < -0.18 && elbowY > wristY - 0.03) return 'uppercut';
  if (
    Math.abs(relDx) > 0.22 &&
    Math.abs(relDx) > Math.abs(relDy) * 1.15 &&
    Math.abs(relDx) > Math.max(0, -relDz) * 0.7
  ) {
    return 'hook';
  }
  return 'straight';
}

const oeHeadX = new OneEuroFilter1D(1.5, 0.55, 1.0);
const oeHeadY = new OneEuroFilter1D(1.5, 0.55, 1.0);
const oeSpan = new OneEuroFilter1D(1.0, 0.25, 1.0);

let baseline = { x: 0.5, y: 0.34, shoulderSpan: 0.28 };
let autoCalibFrames = 0;
let lastZone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
let guardLowSince = 0;
let lastGuardAlert = 0;
let lastImpulseTime = 0;
let lastImpulseSide: 'left' | 'right' | null = null;

let tracks: { left: ArmWorkerTrack; right: ArmWorkerTrack } = {
  left: createArmWorkerTrack(),
  right: createArmWorkerTrack(),
};
let temporalBuffers: { left: ArmFrameSample[]; right: ArmFrameSample[] } = {
  left: [],
  right: [],
};
let personalModel: PersonalMotionModel | null = null;

let calState: {
  step: CalibrationStep;
  stepStartedAt: number;
  guardWindows: number[][];
  leftWindows: number[][];
  rightWindows: number[][];
} = {
  step: 'idle',
  stepStartedAt: 0,
  guardWindows: [],
  leftWindows: [],
  rightWindows: [],
};

let prevPose: {
  timestamp: number;
  relLx: number;
  relLy: number;
  relLz: number;
  relRx: number;
  relRy: number;
  relRz: number;
  lFn2Dx: number;
  lFn2Dy: number;
  rFn2Dx: number;
  rFn2Dy: number;
} | null = null;

function resetAllState() {
  oeHeadX.reset(0.5);
  oeHeadY.reset(0.34);
  oeSpan.reset(0.28);
  baseline = { x: 0.5, y: 0.34, shoulderSpan: 0.28 };
  autoCalibFrames = 0;
  lastZone = 'center';
  guardLowSince = 0;
  lastGuardAlert = 0;
  lastImpulseTime = 0;
  lastImpulseSide = null;
  tracks = { left: createArmWorkerTrack(), right: createArmWorkerTrack() };
  temporalBuffers = { left: [], right: [] };
  calState.step = 'idle';
  prevPose = null;
}

// Micro-lead (28ms) cancels residual capture/transfer latency without overshooting
const MICRO_LEAD_SEC = 0.028;

function processUnifiedPose(pose: UnifiedPoseFrame, now: number, aspect: number): WorkerFrameResult {
  const {
    nose,
    lShoulder,
    rShoulder,
    lElbow,
    rElbow,
    lWrist,
    rWrist,
    lPinky,
    lIndex,
    rPinky,
    rIndex,
    lHip,
    rHip,
  } = pose;

  const dtSec = prevPose
    ? Math.max(0.012, Math.min(0.12, (now - prevPose.timestamp) / 1000))
    : 0.033;

  const rawNoseX = 1 - nose.x;
  const rawNoseY = nose.y;
  const rawShoulderSpan = Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y);

  const headXRes = oeHeadX.update(rawNoseX, dtSec);
  const headYRes = oeHeadY.update(rawNoseY, dtSec);
  const spanRes = oeSpan.update(Math.max(0.08, rawShoulderSpan), dtSec);

  const fx = headXRes.value;
  const fy = headYRes.value;
  const fSpan = Math.max(0.08, spanRes.value);

  let justAutoCalibrated = false;
  if (autoCalibFrames < 10) {
    autoCalibFrames += 1;
    const alpha = autoCalibFrames === 1 ? 1 : 0.32;
    baseline = {
      x: baseline.x + (fx - baseline.x) * alpha,
      y: baseline.y + (fy - baseline.y) * alpha,
      shoulderSpan: baseline.shoulderSpan + (fSpan - baseline.shoulderSpan) * alpha,
    };
    if (autoCalibFrames === 10) justAutoCalibrated = true;
  }

  const hipsVisible =
    Boolean(lHip && rHip) &&
    (lHip!.v ?? 0) > 0.35 &&
    (rHip!.v ?? 0) > 0.35 &&
    lHip!.y < 0.96 &&
    rHip!.y < 0.96;

  const shouldersClipped =
    lShoulder.x < 0.02 ||
    lShoulder.x > 0.98 ||
    rShoulder.x < 0.02 ||
    rShoulder.x > 0.98;

  const framingMode: CameraFramingMode =
    fSpan > 0.68 || shouldersClipped
      ? 'too_close'
      : hipsVisible && fSpan < 0.36
      ? 'full_body'
      : 'upper_body';

  const isUpperBodyMode = framingMode === 'upper_body' || framingMode === 'too_close';
  const fullBodyDetected = framingMode === 'full_body';

  const slipThresh = Math.max(0.068, Math.min(0.135, fSpan * 0.28));
  const duckThresh = Math.max(0.078, Math.min(0.15, fSpan * 0.32));

  const dx = fx - baseline.x;
  const dy = fy - baseline.y;
  const spanRatio = fSpan / Math.max(0.1, baseline.shoulderSpan);

  let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
  if (dy > duckThresh) zone = 'duck';
  else if (spanRatio < 0.83 && dy < 0.045) zone = 'pull';
  else if (dx < -slipThresh) zone = 'left';
  else if (dx > slipThresh) zone = 'right';

  const isCalibratingRecording =
    calState.step === 'guard' ||
    calState.step === 'left_punch' ||
    calState.step === 'right_punch';

  let headZoneChanged = false;
  if (zone !== lastZone) {
    lastZone = zone;
    if (!isCalibratingRecording && calState.step !== 'review') {
      headZoneChanged = true;
    }
  }

  const shoulderY = (lShoulder.y + rShoulder.y) * 0.5;
  const guardBand = Math.max(0.12, fSpan * (isUpperBodyMode ? 0.52 : 0.44));
  const lWristInFrame = lWrist.v >= 0.26;
  const rWristInFrame = rWrist.v >= 0.26;
  const wristsUp =
    (lWristInFrame && lWrist.y < shoulderY + guardBand) ||
    (rWristInFrame && rWrist.y < shoulderY + guardBand);
  const guardStatus: 'high' | 'low' | 'unknown' =
    !lWristInFrame && !rWristInFrame ? 'unknown' : wristsUp ? 'high' : 'low';

  let guardDropAlert = false;
  if (guardStatus === 'low') {
    if (guardLowSince === 0) {
      guardLowSince = now;
    } else if (now - guardLowSince > 1150 && now - lastGuardAlert > 4500) {
      lastGuardAlert = now;
      if (!isCalibratingRecording && calState.step !== 'review') {
        guardDropAlert = true;
      }
    }
  } else {
    guardLowSince = 0;
  }

  const lMetrics3D = armReachMetrics3D(pose.wLShoulder, pose.wLElbow, pose.wLWrist);
  const rMetrics3D = armReachMetrics3D(pose.wRShoulder, pose.wRElbow, pose.wRWrist);

  const spanIso = Math.max(
    0.12,
    Math.hypot(lShoulder.x - rShoulder.x, (lShoulder.y - rShoulder.y) * aspect)
  );
  const invSpan = 1 / Math.max(0.12, fSpan);
  const invSpanIso = 1 / spanIso;

  const computeArmState = (
    track: ArmWorkerTrack,
    m3d: { reachRatio: number; elbowDeg: number },
    shoulder: CompactPoint2D,
    elbow: CompactPoint2D,
    wrist: CompactPoint2D,
    pinky?: CompactPoint2D,
    indexFinger?: CompactPoint2D
  ) => {
    const rawArmExt2D =
      Math.hypot(wrist.x - shoulder.x, (wrist.y - shoulder.y) * aspect) * invSpanIso;
    const rawFaceDist2D =
      Math.hypot(wrist.x - nose.x, (wrist.y - nose.y) * aspect) * invSpanIso;
    const rawElbow2D = elbowAngle2DIsoDeg(shoulder, elbow, wrist, aspect);
    const rawForearmUp2D = ((elbow.y - wrist.y) * aspect) * invSpanIso;

    let handSize2D = 0;
    if (pinky && pinky.v >= 0.35) {
      handSize2D = Math.max(
        handSize2D,
        Math.hypot(pinky.x - wrist.x, (pinky.y - wrist.y) * aspect) * invSpanIso
      );
    }
    if (indexFinger && indexFinger.v >= 0.35) {
      handSize2D = Math.max(
        handSize2D,
        Math.hypot(indexFinger.x - wrist.x, (indexFinger.y - wrist.y) * aspect) * invSpanIso
      );
    }

    // One Euro Filter per metric: zero jitter in High Guard, ~0ms lag on explosive punches!
    const oeFace = track.oeFaceDist.update(rawFaceDist2D, dtSec);
    const oeArm = track.oeArmExt.update(rawArmExt2D, dtSec);
    const oeElbow = track.oeElbow2D.update(rawElbow2D, dtSec);
    const oeForearm = track.oeForearmUp.update(rawForearmUp2D, dtSec);

    const faceDist2D = oeFace.value;
    const armExt2D = oeArm.value;
    const elbow2D = oeElbow.value;
    const forearmUp2D = oeForearm.value;

    // Resting High-Guard baselines updated ONLY when tucked near face with bent elbow
    if (faceDist2D < 0.70 && elbow2D < 105) {
      track.guardFaceDist2D = Math.min(0.60, track.guardFaceDist2D * 0.88 + faceDist2D * 0.12);
      track.guardForearmUp = track.guardForearmUp * 0.88 + forearmUp2D * 0.12;
      if (handSize2D > 0.05 && handSize2D < 0.45) {
        track.guardHandSize =
          track.guardHandSize <= 0
            ? handSize2D
            : track.guardHandSize * 0.9 + handSize2D * 0.1;
      }
    }

    const rawHandZoom =
      track.guardHandSize > 0.04 && handSize2D > 0 ? handSize2D / track.guardHandSize : 1.0;
    const oeZoom = track.oeHandZoom.update(rawHandZoom, dtSec);
    const handZoom = oeZoom.value;

    const predFaceDist = track.oeFaceDist.predictForward(MICRO_LEAD_SEC);
    const predArmExt = track.oeArmExt.predictForward(MICRO_LEAD_SEC);
    const predElbow2D = track.oeElbow2D.predictForward(MICRO_LEAD_SEC);
    const predHandZoom = track.oeHandZoom.predictForward(MICRO_LEAD_SEC);

    // Dead-square straight punch detection:
    // - MediaPipe: real pinhole bare-hand zoom + forearm lift/elbow unfolding + 3D reach
    // - MoveNet (2D 17-pt): sharp forearm lift (elbow rises to shoulder height) + elbow unfolding + arm reach
    const forearmDrop = track.guardForearmUp - forearmUp2D;
    const elbowUnfolded = forearmDrop >= 0.10 || elbow2D >= 98;
    const moveNetStraightConfirm =
      !pose.hasHandTips &&
      forearmDrop >= 0.17 &&
      elbow2D >= 104 &&
      armExt2D >= 0.56 &&
      oeElbow.vel > 45;

    const lensZooming =
      pose.hasHandTips &&
      predHandZoom >= 1.26 &&
      elbowUnfolded &&
      (m3d.reachRatio >= 0.67 || m3d.elbowDeg >= 106);

    if (lensZooming || moveNetStraightConfirm) {
      track.zoomStreak = Math.min(5, track.zoomStreak + 1);
    } else {
      track.zoomStreak = 0;
    }

    const zoomConfirmed =
      moveNetStraightConfirm ||
      (track.zoomStreak >= 2 && predHandZoom >= 1.26) ||
      (pose.hasHandTips &&
        handZoom >= 1.38 &&
        oeZoom.vel > 0.65 &&
        elbowUnfolded &&
        (m3d.reachRatio >= 0.70 || m3d.elbowDeg >= 112));

    // IRONCLAD PURE-2D HIGH-GUARD LOCKOUT:
    // Hands protecting face with bent elbows NEVER leave guard during slips/ducks!
    const guardLocked = faceDist2D < 0.68 && elbow2D < 108 && !zoomConfirmed;

    let extScore = 0;
    let predExtScore = 0;
    if (!guardLocked) {
      const faceClear2D = Math.max(0, (faceDist2D - 0.56) / 0.44);
      const armOpen2D = Math.max((armExt2D - 0.52) / 0.44, (elbow2D - 84) / 56);
      const extA = Math.min(armOpen2D, faceClear2D * 1.18);
      const extB = zoomConfirmed
        ? pose.hasHandTips
          ? Math.min(1.35, (handZoom - 1.04) / 0.36)
          : Math.min(1.25, 0.55 + forearmDrop * 2.2)
        : 0;
      extScore = Math.max(0, Math.min(1.5, Math.max(extA, extB)));

      const pFaceClear = Math.max(0, (predFaceDist - 0.56) / 0.44);
      const pArmOpen = Math.max((predArmExt - 0.52) / 0.44, (predElbow2D - 84) / 56);
      const pExtA = Math.min(pArmOpen, pFaceClear * 1.18);
      const pExtB = zoomConfirmed
        ? pose.hasHandTips
          ? Math.min(1.35, (predHandZoom - 1.04) / 0.36)
          : extB
        : 0;
      predExtScore = Math.max(extScore, Math.min(1.5, Math.max(pExtA, pExtB)));
    }

    return {
      extScore,
      predExtScore,
      armExt2D,
      faceDist2D,
      predFaceDist,
      faceSepVel: oeFace.vel,
      elbow2D,
      forearmUp2D,
      handZoom,
      reach3D: pose.has3D ? m3d.reachRatio : Math.min(1, armExt2D * 0.95),
      elbow3D: pose.has3D ? m3d.elbowDeg : elbow2D,
      guardLocked,
      zoomConfirmed,
      fn2Dx: (wrist.x - nose.x) * invSpanIso,
      fn2Dy: ((wrist.y - nose.y) * aspect) * invSpanIso,
    };
  };

  const lArm = computeArmState(
    tracks.left,
    lMetrics3D,
    lShoulder,
    lElbow,
    lWrist,
    lPinky,
    lIndex
  );
  const rArm = computeArmState(
    tracks.right,
    rMetrics3D,
    rShoulder,
    rElbow,
    rWrist,
    rPinky,
    rIndex
  );

  const curPose = {
    timestamp: now,
    relLx: ((1 - lWrist.x) - (1 - lShoulder.x)) * invSpan,
    relLy: (lWrist.y - lShoulder.y) * invSpan,
    relLz: (lWrist.z - lShoulder.z) * invSpan,
    relRx: ((1 - rWrist.x) - (1 - rShoulder.x)) * invSpan,
    relRy: (rWrist.y - rShoulder.y) * invSpan,
    relRz: (rWrist.z - rShoulder.z) * invSpan,
    lFn2Dx: lArm.fn2Dx,
    lFn2Dy: lArm.fn2Dy,
    rFn2Dx: rArm.fn2Dx,
    rFn2Dy: rArm.fn2Dy,
  };

  const wristVisGate = pose.has3D ? (isUpperBodyMode ? 0.34 : 0.44) : 0.25;
  const lVisible = lWrist.v >= wristVisGate && lShoulder.v >= 0.28;
  const rVisible = rWrist.v >= wristVisGate && rShoulder.v >= 0.28;

  let motionEnergy = 0.08;
  let firedPunch: WorkerFrameResult['punch'] = null;
  let trainedModelOut: PersonalMotionModel | null | undefined = undefined;
  let calProgress = 0;

  if (prevPose) {
    const p = prevPose;
    const lRelDx = curPose.relLx - p.relLx;
    const lRelDy = curPose.relLy - p.relLy;
    const lRelDz = curPose.relLz - p.relLz;

    const rRelDx = curPose.relRx - p.relRx;
    const rRelDy = curPose.relRy - p.relRy;
    const rRelDz = curPose.relRz - p.relRz;

    const headSpeed = Math.hypot(headXRes.vel, headYRes.vel) * invSpan;
    const headMovingFast = headSpeed > 2.1;

    const lRelSpeed2D = Math.hypot(lRelDx, lRelDy) / dtSec;
    const rRelSpeed2D = Math.hypot(rRelDx, rRelDy) / dtSec;
    motionEnergy = Math.min(1, (lRelSpeed2D + rRelSpeed2D) * 0.055);

    const lFromNoseVel2D =
      Math.hypot(curPose.lFn2Dx - p.lFn2Dx, curPose.lFn2Dy - p.lFn2Dy) / dtSec;
    const rFromNoseVel2D =
      Math.hypot(curPose.rFn2Dx - p.rFn2Dx, curPose.rFn2Dy - p.rFn2Dy) / dtSec;

    const pushSample = (
      buf: ArmFrameSample[],
      arm: ReturnType<typeof computeArmState>,
      fromNoseVel2D: number,
      relSpeed2D: number
    ) => {
      buf.push({
        t: now,
        faceDist2D: arm.faceDist2D,
        armExt2D: arm.armExt2D,
        elbow2D: arm.elbow2D,
        forearmUp2D: arm.forearmUp2D,
        handZoom: arm.handZoom,
        reach3D: arm.reach3D,
        elbow3D: arm.elbow3D,
        fromNoseVel2D,
        relSpeed2D,
        headSyncRatio: Math.max(0, arm.faceSepVel, fromNoseVel2D * 0.85) / (headSpeed + 0.35),
      });
      if (buf.length > TEMPORAL_WINDOW_SIZE) buf.shift();
    };

    if (lVisible) pushSample(temporalBuffers.left, lArm, lFromNoseVel2D, lRelSpeed2D);
    if (rVisible) pushSample(temporalBuffers.right, rArm, rFromNoseVel2D, rRelSpeed2D);

    const lWindowVec = buildTemporalFeatureVector(temporalBuffers.left);
    const rWindowVec = buildTemporalFeatureVector(temporalBuffers.right);

    // 15-Second Guided Personal Calibration inside Worker
    if (isCalibratingRecording) {
      const elapsed = now - calState.stepStartedAt;
      const stepDuration = calState.step === 'guard' ? 4200 : 5200;
      calProgress = Math.min(1, elapsed / stepDuration);

      if (calState.step === 'guard') {
        if (lWindowVec) calState.guardWindows.push(lWindowVec);
        if (rWindowVec) calState.guardWindows.push(rWindowVec);
      } else if (calState.step === 'left_punch') {
        if (lWindowVec) calState.leftWindows.push(lWindowVec);
        if (rWindowVec) calState.guardWindows.push(rWindowVec);
      } else if (calState.step === 'right_punch') {
        if (rWindowVec) calState.rightWindows.push(rWindowVec);
        if (lWindowVec) calState.guardWindows.push(lWindowVec);
      }

      if (elapsed >= stepDuration) {
        if (calState.step === 'guard') {
          calState.step = 'left_punch';
          calState.stepStartedAt = now;
          calProgress = 0;
        } else if (calState.step === 'left_punch') {
          calState.step = 'right_punch';
          calState.stepStartedAt = now;
          calProgress = 0;
        } else if (calState.step === 'right_punch') {
          const trained = trainPersonalMotionModel(
            calState.guardWindows,
            calState.leftWindows,
            calState.rightWindows
          );
          if (trained) personalModel = trained;
          trainedModelOut = trained;
          calState.step = 'review';
          calProgress = 1;
        }
      }
    }

    // Zero-Lag Forward Impact Trigger (fires ON EXTENSION — never waits for retraction!)
    const stepArm = (
      side: 'left' | 'right',
      track: ArmWorkerTrack,
      visible: boolean,
      arm: ReturnType<typeof computeArmState>,
      windowVec: number[] | null,
      fromNoseVel2D: number,
      relSpeed2D: number,
      curRelX: number,
      curRelY: number,
      curRelZ: number,
      relDx: number,
      relDy: number,
      relDz: number
    ): {
      fired: boolean;
      strokeDx: number;
      strokeDy: number;
      strokeDz: number;
      speed: number;
      lockedInGuard: boolean;
    } => {
      if (!visible) {
        if (track.phase === 'extending' && now - track.launchTime > 220) {
          track.phase = 'guard';
        }
        return {
          fired: false,
          strokeDx: 0,
          strokeDy: 0,
          strokeDz: 0,
          speed: 0,
          lockedInGuard: true,
        };
      }

      const droppingToWaist =
        !arm.zoomConfirmed && curRelY > 0.56 && relDy > 0.04 && Math.abs(relDx) < 0.16;

      // MODE A: Personalized 14D Temporal ML Classifier + Zero-Lag Forward Surge
      if (personalModel && windowVec) {
        const ml = classifyTemporalWindow(personalModel, side, windowVec, headMovingFast);

        if (track.phase === 'retracting') {
          if (
            ml.inGuardEnvelope ||
            ml.probability < 0.30 ||
            (now - track.lastPunchAt > 300 && ml.probability < 0.48)
          ) {
            track.phase = 'guard';
            track.peakExt = 0;
          }
          return {
            fired: false,
            strokeDx: 0,
            strokeDy: 0,
            strokeDz: 0,
            speed: 0,
            lockedInGuard: ml.inGuardEnvelope,
          };
        }

        if (ml.inGuardEnvelope) {
          track.phase = 'guard';
          track.peakExt = 0;
          return {
            fired: false,
            strokeDx: 0,
            strokeDy: 0,
            strokeDz: 0,
            speed: 0,
            lockedInGuard: true,
          };
        }

        const forwardSurge =
          arm.faceSepVel >= 0.80 ||
          arm.predFaceDist > personalModel.guardP98[0] + 0.12 ||
          arm.zoomConfirmed;

        if (!droppingToWaist && ml.isPunch && forwardSurge && now - track.lastPunchAt > 210) {
          const speed = Math.min(2.5, Math.max(0.7, Math.max(relSpeed2D, fromNoseVel2D) * 0.14));
          track.phase = 'retracting';
          track.lastPunchAt = now;
          return {
            fired: true,
            strokeDx: relDx * 2.2,
            strokeDy: relDy * 2.2,
            strokeDz: relDz * 2.2,
            speed,
            lockedInGuard: false,
          };
        }

        return {
          fired: false,
          strokeDx: 0,
          strokeDy: 0,
          strokeDz: 0,
          speed: 0,
          lockedInGuard: false,
        };
      }

      // MODE B: Default One Euro Zero-Lag Kinematic Engine
      const curExt = arm.extScore;
      const predExt = arm.predExtScore;

      if (track.phase === 'retracting') {
        if (arm.guardLocked || curExt < 0.34 || (now - track.lastPunchAt > 290 && curExt < 0.52)) {
          track.phase = 'guard';
          track.guardExt = Math.min(0.18, curExt);
        }
        return {
          fired: false,
          strokeDx: 0,
          strokeDy: 0,
          strokeDz: 0,
          speed: 0,
          lockedInGuard: arm.guardLocked,
        };
      }

      if (arm.guardLocked) {
        track.phase = 'guard';
        track.guardExt = 0;
        return {
          fired: false,
          strokeDx: 0,
          strokeDy: 0,
          strokeDz: 0,
          speed: 0,
          lockedInGuard: true,
        };
      }

      if (track.phase === 'guard') {
        if (curExt < 0.24) {
          track.guardExt = Math.min(0.18, track.guardExt * 0.85 + curExt * 0.15);
        }

        const minSepVel = headMovingFast ? 1.85 : 1.05;
        const outwardSnap =
          (arm.faceSepVel >= minSepVel && fromNoseVel2D >= minSepVel) ||
          (arm.zoomConfirmed && !headMovingFast);

        if (
          !droppingToWaist &&
          outwardSnap &&
          predExt > track.guardExt + 0.20 &&
          now - track.lastPunchAt > 210
        ) {
          track.phase = 'extending';
          track.launchTime = now;
          track.launchRelX = curRelX - relDx;
          track.launchRelY = curRelY - relDy;
          track.launchRelZ = curRelZ - relDz;
          track.peakExt = predExt;
          track.peakSpeed = Math.max(relSpeed2D, fromNoseVel2D);
        } else {
          return {
            fired: false,
            strokeDx: 0,
            strokeDy: 0,
            strokeDz: 0,
            speed: 0,
            lockedInGuard: false,
          };
        }
      }

      if (droppingToWaist || now - track.launchTime > 360) {
        track.phase = 'retracting';
        return {
          fired: false,
          strokeDx: 0,
          strokeDy: 0,
          strokeDz: 0,
          speed: 0,
          lockedInGuard: false,
        };
      }

      if (predExt > track.peakExt) track.peakExt = predExt;
      const frameSpeed = Math.max(relSpeed2D, fromNoseVel2D);
      if (frameSpeed > track.peakSpeed) track.peakSpeed = frameSpeed;

      const faceGain2D = arm.predFaceDist - track.guardFaceDist2D;
      const clearFaceLeave =
        arm.zoomConfirmed || (arm.predFaceDist >= 0.68 && faceGain2D >= 0.18);

      const minPredImpact = headMovingFast ? 0.64 : 0.54;
      const strokeGain = predExt - track.guardExt;

      if (clearFaceLeave && predExt >= minPredImpact && strokeGain >= 0.28) {
        const strokeDx = curRelX - track.launchRelX;
        const strokeDy = curRelY - track.launchRelY;
        const strokeDz = curRelZ - track.launchRelZ;
        const speed = Math.min(2.5, Math.max(0.65, track.peakSpeed * 0.14));
        track.phase = 'retracting';
        track.lastPunchAt = now;
        return {
          fired: true,
          strokeDx,
          strokeDy,
          strokeDz,
          speed,
          lockedInGuard: false,
        };
      }

      if (arm.faceSepVel < -1.0 && track.peakExt < minPredImpact) {
        track.phase = 'guard';
      }

      return {
        fired: false,
        strokeDx: 0,
        strokeDy: 0,
        strokeDz: 0,
        speed: 0,
        lockedInGuard: false,
      };
    };

    if (!isCalibratingRecording) {
      const lRes = stepArm(
        'left',
        tracks.left,
        lVisible,
        lArm,
        lWindowVec,
        lFromNoseVel2D,
        lRelSpeed2D,
        curPose.relLx,
        curPose.relLy,
        curPose.relLz,
        lRelDx,
        lRelDy,
        lRelDz
      );

      const rRes = stepArm(
        'right',
        tracks.right,
        rVisible,
        rArm,
        rWindowVec,
        rFromNoseVel2D,
        rRelSpeed2D,
        curPose.relRx,
        curPose.relRy,
        curPose.relRz,
        rRelDx,
        rRelDy,
        rRelDz
      );

      lArm.guardLocked = lRes.lockedInGuard;
      rArm.guardLocked = rRes.lockedInGuard;

      const minGlobalGap = (side: 'left' | 'right') =>
        lastImpulseSide === side ? 220 : 120;

      if (
        lRes.fired &&
        now - lastImpulseTime > minGlobalGap('left') &&
        (!rRes.fired || lRes.speed >= rRes.speed)
      ) {
        const punchType = classifyPunch(lRes.strokeDx, lRes.strokeDy, lRes.strokeDz, lWrist.y, lElbow.y);
        lastImpulseTime = now;
        lastImpulseSide = 'left';
        firedPunch = {
          side: 'left',
          punchType,
          velocity: lRes.speed,
          forReviewOnly: calState.step === 'review',
        };
      } else if (
        rRes.fired &&
        now - lastImpulseTime > minGlobalGap('right') &&
        (!lRes.fired || rRes.speed > lRes.speed)
      ) {
        const punchType = classifyPunch(rRes.strokeDx, rRes.strokeDy, rRes.strokeDz, rWrist.y, rElbow.y);
        lastImpulseTime = now;
        lastImpulseSide = 'right';
        firedPunch = {
          side: 'right',
          punchType,
          velocity: rRes.speed,
          forReviewOnly: calState.step === 'review',
        };
      }
    }
  }

  prevPose = curPose;

  return {
    type: 'frame_result',
    now,
    fx,
    fy,
    bx: baseline.x,
    by: baseline.y,
    skeleton: {
      ls: { x: lShoulder.x, y: lShoulder.y },
      rs: { x: rShoulder.x, y: rShoulder.y },
      le: { x: lElbow.x, y: lElbow.y },
      re: { x: rElbow.x, y: rElbow.y },
      lw: { x: lWrist.x, y: lWrist.y },
      rw: { x: rWrist.x, y: rWrist.y },
    },
    headZone: zone,
    headZoneChanged,
    guardStatus,
    guardDropAlert,
    framingMode,
    fullBodyDetected,
    justAutoCalibrated,
    motionEnergy,
    lGuardLocked: lArm.guardLocked,
    rGuardLocked: rArm.guardLocked,
    lLastPunchAt: tracks.left.lastPunchAt,
    rLastPunchAt: tracks.right.lastPunchAt,
    punch: firedPunch,
    calibrationStep: calState.step,
    calibrationProgress: calProgress,
    trainedModel: trainedModelOut,
  };
}

self.onmessage = (ev: MessageEvent<WorkerInMessage>) => {
  const msg = ev.data;

  if (msg.type === 'set_tier') {
    void activateTier(msg.tier);
    return;
  }

  if (msg.type === 'reset') {
    resetAllState();
    return;
  }

  if (msg.type === 'calibrate_head') {
    baseline = {
      x: oeHeadX.value || 0.5,
      y: oeHeadY.value || 0.34,
      shoulderSpan: Math.max(0.12, oeSpan.value || 0.28),
    };
    autoCalibFrames = 20;
    lastZone = 'center';
    return;
  }

  if (msg.type === 'set_model') {
    personalModel = msg.model;
    return;
  }

  if (msg.type === 'start_calibration') {
    temporalBuffers = { left: [], right: [] };
    tracks = { left: createArmWorkerTrack(), right: createArmWorkerTrack() };
    calState = {
      step: 'guard',
      stepStartedAt: msg.now,
      guardWindows: [],
      leftWindows: [],
      rightWindows: [],
    };
    return;
  }

  if (msg.type === 'cancel_calibration' || msg.type === 'finish_review') {
    calState.step = 'idle';
    return;
  }

  if (msg.type === 'video_frame') {
    const { bitmap, now, aspect } = msg;
    try {
      let pose: UnifiedPoseFrame | null = null;
      if (resolvedTier === 'movenet' && moveNetRuntime) {
        pose = runMoveNetOnBitmap(bitmap, aspect);
      } else {
        pose = runMediaPipeOnBitmap(bitmap, now, aspect);
      }

      if (!pose) {
        self.postMessage({ type: 'frame_empty', now } satisfies WorkerOutMessage);
        return;
      }

      const result = processUnifiedPose(pose, now, aspect);
      self.postMessage(result);
    } catch {
      self.postMessage({ type: 'frame_empty', now } satisfies WorkerOutMessage);
    } finally {
      bitmap.close();
    }
  }
};
