import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CameraFramingMode,
  CameraPunchEngine,
  CameraSensitivity,
  CameraTrackerState,
  PunchClass,
} from '../types/boxing';
import { PunchDetectorV2 } from '../engine/punchDetectorV2';
import { SharedFrontGuardGate } from '../engine/frontGuardGate';

interface UseCameraTrackerOptions {
  onPunchImpulse?: (side: 'left' | 'right', punchType: PunchClass, velocity: number) => void;
  onHeadZoneChange?: (zone: 'center' | 'left' | 'right' | 'duck' | 'pull') => void;
  onGuardDropAlert?: () => void;
}

type Landmark3D = { x: number; y: number; z: number; visibility?: number; presence?: number };

type PoseLandmarkerInstance = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    landmarks?: Array<Array<Landmark3D>>;
    worldLandmarks?: Array<Array<Landmark3D>>;
  };
  close?: () => void;
};

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: DOMHighResTimeStamp) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

const SENSITIVITY_STORAGE_KEY = 'ringpulse_cam_sensitivity_v1';
const CAPTURE_SPEED_STORAGE_KEY = 'ringpulse_cam_capture_speed_v1';
const PUNCH_ENGINE_STORAGE_KEY = 'ringpulse_cam_punch_engine_v1';

const MP_CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const MP_CDN_WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';

function getLocalMediaPipePaths() {
  const origin =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '';
  return {
    wasmRoot: `${origin}/mediapipe/wasm`,
    modelUrl: `${origin}/mediapipe/pose_landmarker_lite.task`,
  };
}

function isAndroidWebViewEnv(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const win = window as unknown as { Capacitor?: unknown; AndroidTTS?: unknown };
  return Boolean(
    win.Capacitor || win.AndroidTTS || /\bwv\b|Capacitor/i.test(navigator.userAgent)
  );
}

export const MAX_CAPTURE_SPEED = 150;

export const SENSITIVITY_SPEED_ANCHORS: Record<CameraSensitivity, number> = {
  low: 20,
  balanced: 55,
  high: 80,
  very_high: 110,
  ultra: 135,
};

function speedToSensitivity(speed: number): CameraSensitivity {
  if (speed <= 35) return 'low';
  if (speed <= 67) return 'balanced';
  if (speed <= 95) return 'high';
  if (speed <= 122) return 'very_high';
  return 'ultra';
}

function clampCaptureSpeed(val: number): number {
  if (!Number.isFinite(val)) return SENSITIVITY_SPEED_ANCHORS.balanced;
  return Math.max(1, Math.min(MAX_CAPTURE_SPEED, Math.round(val)));
}

/**
 * Continuous 1..150 capture-speed tuning curve (101..150 = doubled high-speed capture cadence).
 * Higher values capture lightning-fast jabs, short combos, and centerline punches immediately,
 * while strictly preserving the anti-static noise floor (0 phantom punches while still).
 */
function computeCaptureThresholds(captureSpeed: number) {
  const clamped = clampCaptureSpeed(captureSpeed);
  const t = (clamped - 1) / (MAX_CAPTURE_SPEED - 1); // 0 = strictest (1), 1 = fastest (150)
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    smoothAlpha: lerp(0.6, 0.86),
    minReach3D: lerp(0.74, 0.52),
    minElbow3D: lerp(118, 86),
    minReachGain: lerp(0.135, 0.048),
    minFwdZGain: lerp(0.135, 0.042),
    minImgFwdZGain: lerp(0.18, 0.055),
    // Outward velocity floors (Fix 1 — prevents static jitter or retraction from ever firing)
    minReachVel: lerp(0.68, 0.22),
    minFwdZVel: lerp(0.74, 0.24),
    minImgFwdZVel: lerp(1.05, 0.34),
    minSpeed3D: lerp(1.95, 0.72),
    minSnapSpeed: lerp(2.45, 1.05),
    minTwoFrameDisp: lerp(0.13, 0.045),
    // Optical face-loom burst threshold when fist covers face/lens on a textbook straight jab
    loomDiffThresh: lerp(26, 15),
    // Real retraction required before same hand re-arms (Fix 4)
    retractDrop: lerp(0.08, 0.032),
    cooldownMs: Math.round(lerp(210, 52)),
    altGapMs: Math.round(lerp(105, 30)),
    explosiveMult: lerp(1.95, 1.38),
  };
}

function loadSavedSensitivity(): CameraSensitivity {
  try {
    const raw = localStorage.getItem(SENSITIVITY_STORAGE_KEY);
    if (
      raw === 'low' ||
      raw === 'balanced' ||
      raw === 'high' ||
      raw === 'very_high' ||
      raw === 'ultra'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'balanced';
}

function loadSavedCaptureSpeed(fallbackSensitivity: CameraSensitivity): number {
  try {
    const raw = localStorage.getItem(CAPTURE_SPEED_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= MAX_CAPTURE_SPEED) {
        return Math.round(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return SENSITIVITY_SPEED_ANCHORS[fallbackSensitivity];
}

function saveSensitivity(s: CameraSensitivity) {
  try {
    localStorage.setItem(SENSITIVITY_STORAGE_KEY, s);
  } catch {
    // ignore storage errors
  }
}

function saveCaptureSpeed(speed: number) {
  try {
    localStorage.setItem(CAPTURE_SPEED_STORAGE_KEY, String(clampCaptureSpeed(speed)));
  } catch {
    // ignore storage errors
  }
}

function loadSavedPunchEngine(): CameraPunchEngine {
  try {
    const raw = localStorage.getItem(PUNCH_ENGINE_STORAGE_KEY);
    if (raw === 'v1' || raw === 'v2') return raw;
  } catch {
    // ignore storage errors
  }
  return 'v1';
}

function savePunchEngine(engine: CameraPunchEngine) {
  try {
    localStorage.setItem(PUNCH_ENGINE_STORAGE_KEY, engine);
  } catch {
    // ignore storage errors
  }
}

let sharedLandmarker: PoseLandmarkerInstance | null = null;
let landmarkerPromise: Promise<PoseLandmarkerInstance | null> | null = null;

async function getMediaPipeLite(): Promise<PoseLandmarkerInstance | null> {
  if (sharedLandmarker) return sharedLandmarker;
  if (landmarkerPromise) return landmarkerPromise;

  landmarkerPromise = (async () => {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const local = getLocalMediaPipePaths();
      // Load local bundled offline assets first (instant in APK + web), fallback to CDN if unavailable
      const sources = [
        { wasmRoot: local.wasmRoot, modelUrl: local.modelUrl },
        { wasmRoot: MP_CDN_WASM_ROOT, modelUrl: MP_CDN_MODEL_URL },
      ];
      // Android WebView GPU delegate often stalls or conflicts with Three.js WebGL; prefer XNNPACK CPU first
      const delegates: Array<'CPU' | 'GPU'> = isAndroidWebViewEnv()
        ? ['CPU', 'GPU']
        : ['GPU', 'CPU'];

      let inst: PoseLandmarkerInstance | null = null;
      for (const src of sources) {
        try {
          const fileset = await vision.FilesetResolver.forVisionTasks(src.wasmRoot);
          for (const delegate of delegates) {
            try {
              inst = (await vision.PoseLandmarker.createFromOptions(fileset, {
                baseOptions: { modelAssetPath: src.modelUrl, delegate },
                runningMode: 'VIDEO',
                numPoses: 1,
                minPoseDetectionConfidence: 0.42,
                minPosePresenceConfidence: 0.42,
                minTrackingConfidence: 0.42,
              })) as unknown as PoseLandmarkerInstance;
              break;
            } catch {
              inst = null;
            }
          }
          if (inst) break;
        } catch {
          inst = null;
        }
      }

      sharedLandmarker = inst;
      if (!inst) landmarkerPromise = null;
      return inst;
    } catch {
      landmarkerPromise = null;
      return null;
    }
  })();

  return landmarkerPromise;
}

function dist3D(a: Landmark3D, b: Landmark3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function armMetrics3D(s: Landmark3D, e: Landmark3D, w: Landmark3D) {
  const upper = dist3D(s, e);
  const fore = dist3D(e, w);
  const total = Math.max(0.08, upper + fore);
  const reach = Math.min(1, dist3D(s, w) / total);

  const v1x = s.x - e.x;
  const v1y = s.y - e.y;
  const v1z = s.z - e.z;
  const v2x = w.x - e.x;
  const v2y = w.y - e.y;
  const v2z = w.z - e.z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  let elbowDeg = 85;
  if (m1 > 0.001 && m2 > 0.001) {
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2)));
    elbowDeg = (Math.acos(cos) * 180) / Math.PI;
  }

  // In MediaPipe worldLandmarks, -Z points toward the camera lens
  const fwdZ = s.z - w.z;
  return { reach, elbowDeg, fwdZ };
}

function classifyPunch(
  dx: number,
  dy: number,
  dz: number,
  wristY: number,
  elbowY: number
): PunchClass {
  if (dy < -0.16 && elbowY > wristY - 0.03) return 'uppercut';
  if (Math.abs(dx) > 0.20 && Math.abs(dx) > Math.abs(dy) * 1.1 && Math.abs(dx) > Math.max(0, dz) * 0.7) {
    return 'hook';
  }
  return 'straight';
}

function drawFramingBrackets(
  octx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string
) {
  const m = 6;
  const len = 12;
  octx.strokeStyle = color;
  octx.lineWidth = 1.6;
  octx.beginPath();
  octx.moveTo(m, m + len);
  octx.lineTo(m, m);
  octx.lineTo(m + len, m);
  octx.moveTo(w - m - len, m);
  octx.lineTo(w - m, m);
  octx.lineTo(w - m, m + len);
  octx.moveTo(m, h - m - len);
  octx.lineTo(m, h - m);
  octx.lineTo(m + len, h - m);
  octx.moveTo(w - m - len, h - m);
  octx.lineTo(w - m, h - m);
  octx.lineTo(w - m, h - m - len);
  octx.stroke();
}

interface ArmTrack {
  ready: boolean;
  restReach: number;
  restFwdZ: number;
  restImgFwdZ: number;
  restWristToHead3D: number;
  restElbowDeg: number;
  smoothReach: number;
  smoothRelX: number;
  smoothRelY: number;
  smoothFwdZ: number;
  smoothImgFwdZ: number;
  smoothWristToHead3D: number;
  smoothElbowDeg: number;
  prevImgFwdZ: number;
  prevFaceDist: number;
  prevWristToHead3D: number;
  prevElbowDeg: number;
  prevReach: number;
  prevRelX: number;
  prevRelY: number;
  prevFwdZ: number;
  prev2RelX: number;
  prev2RelY: number;
  prev2FwdZ: number;
  prevRawWristX: number;
  prevRawWristY: number;
  outwardStreak: number;
  stillFrames: number;
  punchPeakReach: number;
  punchPeakFwdZ: number;
  punchPeakImgFwdZ: number;
  highGuardSince: number;
  lastExplosiveZAt: number;
  lastVisibleAt: number;
  lastForwardAt: number;
  lastForwardScore: number;
  hasPrev: boolean;
  hasPrev2: boolean;
  lastPunchAt: number;
}

function createArmTrack(): ArmTrack {
  return {
    ready: true,
    restReach: 0.48,
    restFwdZ: 0.06,
    restImgFwdZ: 0.08,
    restWristToHead3D: 0.28,
    restElbowDeg: 78,
    smoothReach: 0.48,
    smoothRelX: 0,
    smoothRelY: 0,
    smoothFwdZ: 0.06,
    smoothImgFwdZ: 0.08,
    smoothWristToHead3D: 0.28,
    smoothElbowDeg: 78,
    prevImgFwdZ: 0.08,
    prevFaceDist: 0,
    prevWristToHead3D: 0.28,
    prevElbowDeg: 78,
    prevReach: 0.48,
    prevRelX: 0,
    prevRelY: 0,
    prevFwdZ: 0.06,
    prev2RelX: 0,
    prev2RelY: 0,
    prev2FwdZ: 0.06,
    prevRawWristX: 0.5,
    prevRawWristY: 0.5,
    outwardStreak: 0,
    stillFrames: 0,
    punchPeakReach: 0.48,
    punchPeakFwdZ: 0.06,
    punchPeakImgFwdZ: 0.08,
    highGuardSince: 0,
    lastExplosiveZAt: 0,
    lastVisibleAt: 0,
    lastForwardAt: 0,
    lastForwardScore: 0,
    hasPrev: false,
    hasPrev2: false,
    lastPunchAt: 0,
  };
}

export function useCameraTracker(options: UseCameraTrackerOptions = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStopTimerRef = useRef<number>(0);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const rvfcHandleRef = useRef<number>(0);
  const lastMpTsRef = useRef<number>(0);

  const initialSensitivity = loadSavedSensitivity();
  const initialCaptureSpeed = loadSavedCaptureSpeed(initialSensitivity);
  const initialPunchEngine = loadSavedPunchEngine();
  const sensitivityRef = useRef<CameraSensitivity>(speedToSensitivity(initialCaptureSpeed));
  const captureSpeedRef = useRef<number>(initialCaptureSpeed);
  const punchEngineRef = useRef<CameraPunchEngine>(initialPunchEngine);
  const v2DetectorRef = useRef<PunchDetectorV2>(new PunchDetectorV2());
  const frontGuardGateRef = useRef<SharedFrontGuardGate>(new SharedFrontGuardGate());
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Clean lightweight tracking state (zero worker complexity, zero React overhead)
  const loomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevLumaRef = useRef<Uint8Array | null>(null);

  const trackerRef = useRef({
    smoothX: 0.5,
    smoothY: 0.36,
    smoothSpan: 0.28,
    smoothTorsoX: 0.5,
    smoothTorsoY: 0.54,
    prevShoulderDepthDiff: 0,
    hasTorsoPrev: false,
    slipRollUntil: 0,
    prevNoseX: 0.5,
    prevNoseY: 0.36,
    prevTs: 0,
    baseX: 0.5,
    baseY: 0.36,
    baseSpan: 0.28,
    calibFrames: 0,
    lastZone: 'center' as 'center' | 'left' | 'right' | 'duck' | 'pull',
    lastHeadZoneChangeAt: 0,
    guardLowSince: 0,
    lastGuardAlert: 0,
    lastGlobalPunchAt: 0,
    lastGlobalPunchSide: null as 'left' | 'right' | null,
    lastValidBodyAt: 0,
    faceVisibleFrames: 0,
    occlusionCooldownUntil: 0,
    prevFaceLoomDiff: 0,
    prevLoomCoverage: 0,
    faceOccludedSince: 0,
    sustainedDefenseLock: false,
    faceClearSince: 0,
    pendingOpticalPulse: null as {
      startedAt: number;
      peakNetLoom: number;
      side: 'left' | 'right';
    } | null,
    highGuardActive: false,
    left: createArmTrack(),
    right: createArmTrack(),
  });

  // Only trigger React setState when a visible UI field actually changes
  const uiMirrorRef = useRef<{
    engine: 'mediapipe' | 'optical';
    calibrated: boolean;
    headZone: 'center' | 'left' | 'right' | 'duck' | 'pull';
    guardStatus: 'high' | 'low' | 'unknown';
    fullBodyDetected: boolean;
    framingMode: CameraFramingMode;
  }>({
    engine: 'mediapipe',
    calibrated: false,
    headZone: 'center',
    guardStatus: 'unknown',
    fullBodyDetected: false,
    framingMode: 'searching',
  });

  const [replayUrl, setReplayUrl] = useState<string | null>(null);

  const [state, setState] = useState<CameraTrackerState>({
    active: false,
    calibrated: false,
    loadingPose: false,
    engine: 'mediapipe',
    punchEngine: initialPunchEngine,
    sensitivity: speedToSensitivity(initialCaptureSpeed),
    captureSpeed: initialCaptureSpeed,
    error: null,
    headZone: 'center',
    guardStatus: 'unknown',
    fullBodyDetected: false,
    framingMode: 'searching',
    lastImpulseSide: null,
    lastPunchType: null,
    lastImpulseTime: 0,
    motionEnergy: 0,
    isRecordingReplay: false,
    hasReplayClip: false,
  });

  const resetTrackerMath = useCallback(() => {
    prevLumaRef.current = null;
    v2DetectorRef.current.reset();
    frontGuardGateRef.current.reset();
    trackerRef.current = {
      smoothX: 0.5,
      smoothY: 0.36,
      smoothSpan: 0.28,
      smoothTorsoX: 0.5,
      smoothTorsoY: 0.54,
      prevShoulderDepthDiff: 0,
      hasTorsoPrev: false,
      slipRollUntil: 0,
      prevNoseX: 0.5,
      prevNoseY: 0.36,
      prevTs: 0,
      baseX: 0.5,
      baseY: 0.36,
      baseSpan: 0.28,
      calibFrames: 0,
      lastZone: 'center',
      lastHeadZoneChangeAt: 0,
      guardLowSince: 0,
      lastGuardAlert: 0,
      lastGlobalPunchAt: 0,
      lastGlobalPunchSide: null,
      lastValidBodyAt: 0,
      faceVisibleFrames: 0,
      occlusionCooldownUntil: 0,
      prevFaceLoomDiff: 0,
      prevLoomCoverage: 0,
      faceOccludedSince: 0,
      sustainedDefenseLock: false,
      faceClearSince: 0,
      pendingOpticalPulse: null,
      highGuardActive: false,
      left: createArmTrack(),
      right: createArmTrack(),
    };
  }, []);

  const stopReplayRecording = useCallback(() => {
    clearTimeout(recordStopTimerRef.current);
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    setState((prev) => ({ ...prev, isRecordingReplay: false }));
  }, []);

  const clearReplayClip = useCallback(() => {
    setReplayUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setState((prev) => ({ ...prev, hasReplayClip: false }));
  }, []);

  const startReplayRecording = useCallback(() => {
    if (!state.active || typeof MediaRecorder === 'undefined') return;
    if (!compositeCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 240;
      compositeCanvasRef.current = c;
    }

    try {
      stopReplayRecording();
      recordedChunksRef.current = [];
      const stream = compositeCanvasRef.current.captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        const chunks = recordedChunksRef.current;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          setReplayUrl((old) => {
            if (old) URL.revokeObjectURL(old);
            return url;
          });
          setState((prev) => ({ ...prev, isRecordingReplay: false, hasReplayClip: true }));
        } else {
          setState((prev) => ({ ...prev, isRecordingReplay: false }));
        }
      };

      mediaRecorderRef.current = rec;
      rec.start(400);
      setState((prev) => ({ ...prev, isRecordingReplay: true }));

      recordStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // ignore
          }
        }
      }, 15000);
    } catch {
      setState((prev) => ({ ...prev, isRecordingReplay: false }));
    }
  }, [state.active, stopReplayRecording]);

  const stopCamera = useCallback(() => {
    stopReplayRecording();
    cancelAnimationFrame(rafRef.current);
    const vid = videoRef.current as VideoWithRVFC | null;
    if (vid?.cancelVideoFrameCallback && rvfcHandleRef.current) {
      try {
        vid.cancelVideoFrameCallback(rvfcHandleRef.current);
      } catch {
        // ignore
      }
      rvfcHandleRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    resetTrackerMath();
    uiMirrorRef.current = {
      engine: 'mediapipe',
      calibrated: false,
      headZone: 'center',
      guardStatus: 'unknown',
      fullBodyDetected: false,
      framingMode: 'searching',
    };
    setState((prev) => ({
      ...prev,
      active: false,
      calibrated: false,
      loadingPose: false,
      headZone: 'center',
      guardStatus: 'unknown',
      fullBodyDetected: false,
      framingMode: 'searching',
      motionEnergy: 0,
      isRecordingReplay: false,
    }));
  }, [resetTrackerMath, stopReplayRecording]);

  const calibrate = useCallback(() => {
    const tr = trackerRef.current;
    tr.baseX = tr.smoothX;
    tr.baseY = tr.smoothY;
    tr.baseSpan = Math.max(0.12, tr.smoothSpan);
    tr.calibFrames = 10;
    tr.lastZone = 'center';
    tr.hasTorsoPrev = false;
    tr.slipRollUntil = 0;
    tr.left = createArmTrack();
    tr.right = createArmTrack();
    v2DetectorRef.current.reset();
    frontGuardGateRef.current.reset();
    uiMirrorRef.current.calibrated = true;
    uiMirrorRef.current.headZone = 'center';
    setState((prev) => ({ ...prev, calibrated: true, headZone: 'center' }));
  }, []);

  const setSensitivity = useCallback((next: CameraSensitivity) => {
    const mappedSpeed = SENSITIVITY_SPEED_ANCHORS[next];
    sensitivityRef.current = next;
    captureSpeedRef.current = mappedSpeed;
    saveSensitivity(next);
    saveCaptureSpeed(mappedSpeed);
    setState((prev) => ({ ...prev, sensitivity: next, captureSpeed: mappedSpeed }));
  }, []);

  const setCaptureSpeed = useCallback((nextSpeed: number) => {
    const clamped = clampCaptureSpeed(nextSpeed);
    const derived = speedToSensitivity(clamped);
    captureSpeedRef.current = clamped;
    sensitivityRef.current = derived;
    saveCaptureSpeed(clamped);
    saveSensitivity(derived);
    setState((prev) => ({ ...prev, captureSpeed: clamped, sensitivity: derived }));
  }, []);

  const setPunchEngine = useCallback((next: CameraPunchEngine) => {
    punchEngineRef.current = next;
    savePunchEngine(next);
    v2DetectorRef.current.reset();
    frontGuardGateRef.current.reset();
    const tr = trackerRef.current;
    tr.left = createArmTrack();
    tr.right = createArmTrack();
    tr.pendingOpticalPulse = null;
    tr.faceOccludedSince = 0;
    tr.sustainedDefenseLock = false;
    setState((prev) => ({ ...prev, punchEngine: next }));
  }, []);

  const startCamera = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setState((prev) => ({
        ...prev,
        error: 'الكاميرا غير مدعومة في هذا المتصفح / Camera unavailable',
      }));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      resetTrackerMath();

      const alreadyLoaded = Boolean(sharedLandmarker);
      uiMirrorRef.current = {
        engine: 'mediapipe',
        calibrated: false,
        headZone: 'center',
        guardStatus: 'unknown',
        fullBodyDetected: false,
        framingMode: 'searching',
      };

      setState((prev) => ({
        ...prev,
        active: true,
        calibrated: false,
        loadingPose: !alreadyLoaded,
        engine: 'mediapipe',
        framingMode: 'searching',
        error: null,
      }));

      if (!alreadyLoaded) {
        const inst = await getMediaPipeLite();
        setState((prev) =>
          prev.active
            ? {
                ...prev,
                loadingPose: false,
                engine: 'mediapipe',
                error: inst ? null : 'تعذر تحميل نموذج الكاميرا — تأكد من الاتصال بالإنترنت.',
              }
            : prev
        );
      }
    } catch {
      setState((prev) => ({
        ...prev,
        active: false,
        loadingPose: false,
        error: 'تعذر الوصول إلى الكاميرا — تأكد من منح إذن الكاميرا للمتصفح.',
      }));
    }
  }, [resetTrackerMath]);

  useEffect(() => {
    if (!state.active) return;

    const video = videoRef.current as VideoWithRVFC | null;
    if (video && streamRef.current && video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }

    let cancelled = false;
    let lastVideoTime = -1;

    const drawCompositeFrame = (vid: HTMLVideoElement) => {
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
      const comp = compositeCanvasRef.current;
      if (!comp) return;
      const cctx = comp.getContext('2d');
      if (!cctx) return;
      cctx.save();
      cctx.scale(-1, 1);
      cctx.drawImage(vid, -comp.width, 0, comp.width, comp.height);
      cctx.restore();
      const ov = overlayCanvasRef.current;
      if (ov) cctx.drawImage(ov, 0, 0, comp.width, comp.height);
    };

    const processFrame = (fromRVFC: boolean) => {
      if (cancelled) return;
      const vid = videoRef.current;
      if (!vid) return;
      if (streamRef.current && vid.srcObject !== streamRef.current) {
        vid.srcObject = streamRef.current;
        vid.play().catch(() => {});
      }
      if (vid.readyState < 2) return;

      const landmarker = sharedLandmarker;
      if (!landmarker) return;

      if (!fromRVFC) {
        if (vid.currentTime === lastVideoTime) return;
        lastVideoTime = vid.currentTime;
      }

      const now = performance.now();
      const ts = Math.max(lastMpTsRef.current + 1, Math.round(now));
      lastMpTsRef.current = ts;

      let result;
      try {
        result = landmarker.detectForVideo(vid, ts);
      } catch {
        return;
      }

      // Lightweight 24x18 optical loom sensor with background/body isolation (<0.18ms/frame):
      // Compares Face Core vs Outer Body Ring + changed-pixel expansion area so:
      // - Head slips / body sway (high outerBodyDiff) produce near-zero netLoomDiff!
      // - Real fist rapidly approaching the camera lens produces high netLoomDiff + high faceFocusRatio + expanding loomCoverage!
      const tr = trackerRef.current;
      const activePunchEngine = punchEngineRef.current;
      const thresh = computeCaptureThresholds(captureSpeedRef.current);

      let faceLoomDiff = 0;
      let outerBodyDiff = 0;
      let loomCoverage = 0;
      if (activePunchEngine === 'v1') {
        if (!loomCanvasRef.current) {
          const lc = document.createElement('canvas');
          lc.width = 24;
          lc.height = 18;
          loomCanvasRef.current = lc;
        }
        const lc = loomCanvasRef.current;
        const lctx = lc.getContext('2d', { willReadFrequently: true });
        if (lctx) {
          lctx.drawImage(vid, 0, 0, 24, 18);
          const data = lctx.getImageData(0, 0, 24, 18).data;
          const prevLuma = prevLumaRef.current;
          const nextLuma = new Uint8Array(24 * 18);
          const cx = Math.max(4, Math.min(19, Math.round((1 - tr.baseX) * 23)));
          const cy = Math.max(3, Math.min(14, Math.round(tr.baseY * 17)));
          let faceSum = 0;
          let faceCount = 0;
          let faceHot = 0;
          let outerSum = 0;
          let outerCount = 0;
          for (let y = 0; y < 18; y++) {
            for (let x = 0; x < 24; x++) {
              const i = y * 24 + x;
              const p = i * 4;
              const luma = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
              nextLuma[i] = luma;
              if (prevLuma) {
                const diff = Math.abs(luma - prevLuma[i]);
                if (Math.abs(x - cx) <= 5 && Math.abs(y - cy) <= 4) {
                  faceSum += diff;
                  faceCount += 1;
                  if (diff > 22) faceHot += 1;
                } else {
                  outerSum += diff;
                  outerCount += 1;
                }
              }
            }
          }
          prevLumaRef.current = nextLuma;
          if (faceCount > 0) {
            faceLoomDiff = faceSum / faceCount;
            loomCoverage = faceHot / faceCount;
          }
          if (outerCount > 0) outerBodyDiff = outerSum / outerCount;
        }
      }

      // Rule 2 & 3: Isolate true fist approach in face core from whole-head/body lateral motion (V1 only)
      const netLoomDiff = Math.max(0, faceLoomDiff - outerBodyDiff * 0.92);
      const faceFocusRatio = faceLoomDiff / Math.max(4, outerBodyDiff);
      const loomAreaExpanding =
        loomCoverage >= 0.34 && loomCoverage - tr.prevLoomCoverage >= 0.14;
      const isGenuineOpticalLoom =
        activePunchEngine === 'v1' &&
        netLoomDiff >= thresh.loomDiffThresh * 0.68 &&
        faceFocusRatio >= 1.45 &&
        loomAreaExpanding;

      const fireOpticalCenterlineJab = (side: 'left' | 'right', strength: number) => {
        if (!frontGuardGateRef.current.verifyOccludedPunch(side, now)) {
          return false;
        }
        const chosenTrack = side === 'left' ? tr.left : tr.right;
        if (
          now - chosenTrack.lastPunchAt <= thresh.cooldownMs ||
          now - tr.lastGlobalPunchAt <= thresh.altGapMs
        ) {
          return false;
        }
        chosenTrack.ready = false;
        chosenTrack.lastPunchAt = now;
        chosenTrack.outwardStreak = 0;
        tr.lastGlobalPunchAt = now;
        tr.lastGlobalPunchSide = side;
        tr.occlusionCooldownUntil = now + Math.max(260, thresh.cooldownMs * 2);
        tr.faceVisibleFrames = 0;
        tr.pendingOpticalPulse = null;
        const speed = Math.min(2.4, Math.max(1.0, strength / 18));
        optionsRef.current.onPunchImpulse?.(side, 'straight', speed);
        setState((prev) => ({
          ...prev,
          lastImpulseSide: side,
          lastPunchType: 'straight',
          lastImpulseTime: now,
          motionEnergy: Math.min(1, strength / 32),
        }));
        return true;
      };

      const pickLaunchingSide = (): { side: 'left' | 'right'; hadExplosiveZ: boolean } => {
        const lExp = now - tr.left.lastExplosiveZAt < 175;
        const rExp = now - tr.right.lastExplosiveZAt < 175;
        const lRecent = now - tr.left.lastForwardAt < 220 ? tr.left.lastForwardScore : 0;
        const rRecent = now - tr.right.lastForwardAt < 220 ? tr.right.lastForwardScore : 0;
        if (lExp && (!rExp || lRecent >= rRecent)) return { side: 'left', hadExplosiveZ: true };
        if (rExp) return { side: 'right', hadExplosiveZ: true };
        const side: 'left' | 'right' =
          rRecent > lRecent && tr.right.ready
            ? 'right'
            : tr.left.ready
            ? 'left'
            : tr.right.ready
            ? 'right'
            : rRecent > lRecent
            ? 'right'
            : 'left';
        return { side, hadExplosiveZ: false };
      };

      // Rule 1 (Temporal <400ms Impulse vs Sustained Defense) + Rule 4 (High Guard Lock):
      // Called ONLY when the face is occluded by the fist during a frame.
      const handleFaceOcclusionFrame = () => {
        if (activePunchEngine !== 'v1') return;
        if (tr.faceOccludedSince === 0) tr.faceOccludedSince = now;
        tr.faceClearSince = 0;
        const occludedMs = now - tr.faceOccludedSince;

        // Sustained occlusion > 380ms = Defensive High Guard cover (NOT a jab!) -> cancel & lock
        if (occludedMs > 380) {
          tr.sustainedDefenseLock = true;
          tr.pendingOpticalPulse = null;
          return;
        }
        if (tr.sustainedDefenseLock || now < tr.occlusionCooldownUntil) return;
        if (now - tr.lastValidBodyAt >= 280 || tr.faceVisibleFrames < 2) return;

        const { side, hadExplosiveZ } = pickLaunchingSide();

        // Rule 4 + Slip/Roll Brake: If user is in High Guard OR actively slipping/rolling,
        // optical sensor CANNOT trigger unless an unmistakable explosive Z-thrust launched immediately before!
        const opticalBlockedByDefense = tr.highGuardActive || now < tr.slipRollUntil;
        if (opticalBlockedByDefense && !hadExplosiveZ) {
          return;
        }

        if (hadExplosiveZ && isGenuineOpticalLoom) {
          // Explosive Z-launch + sharp face-core loom -> instant 0ms centerline jab!
          fireOpticalCenterlineJab(side, netLoomDiff);
        } else if (!opticalBlockedByDefense && isGenuineOpticalLoom && !tr.pendingOpticalPulse) {
          // Ambiguous occlusion (no prior Z-launch): hold as pending impulse and confirm ONLY
          // if the occlusion clears/recoils cleanly in < 380ms!
          tr.pendingOpticalPulse = {
            startedAt: now,
            peakNetLoom: netLoomDiff,
            side,
          };
        } else if (tr.pendingOpticalPulse) {
          tr.pendingOpticalPulse.peakNetLoom = Math.max(
            tr.pendingOpticalPulse.peakNetLoom,
            netLoomDiff
          );
        }
      };

      const lm = result.landmarks?.[0];
      if (!lm || lm.length < 17) {
        frontGuardGateRef.current.noteFaceOccluded(now);
        handleFaceOcclusionFrame();
        tr.prevFaceLoomDiff = faceLoomDiff;
        tr.prevLoomCoverage = loomCoverage;
        if (now - tr.lastValidBodyAt > 360 && uiMirrorRef.current.framingMode !== 'searching') {
          uiMirrorRef.current.framingMode = 'searching';
          setState((prev) => ({ ...prev, framingMode: 'searching' }));
        }
        return;
      }

      const nose = lm[0];
      const lEye = lm[2];
      const rEye = lm[5];
      const lShoulder = lm[11];
      const rShoulder = lm[12];
      const lElbow = lm[13];
      const rElbow = lm[14];
      const lWrist = lm[15];
      const rWrist = lm[16];
      const lHip = lm[23];
      const rHip = lm[24];

      const faceVisible =
        (nose.visibility ?? 0.8) >= 0.35 &&
        (nose.presence ?? 1) >= 0.5 &&
        nose.x >= 0.02 &&
        nose.x <= 0.98 &&
        nose.y >= 0.02 &&
        nose.y <= 0.98;

      if (!faceVisible) {
        frontGuardGateRef.current.noteFaceOccluded(now);
        if (
          activePunchEngine === 'v2' &&
          now - tr.lastValidBodyAt < 350 &&
          result.worldLandmarks?.[0]
        ) {
          const v2Res = v2DetectorRef.current.update(
            result.worldLandmarks[0],
            (lWrist.visibility ?? 0) >= 0.32 && (lShoulder.visibility ?? 0) >= 0.35,
            (rWrist.visibility ?? 0) >= 0.32 && (rShoulder.visibility ?? 0) >= 0.35,
            now,
            captureSpeedRef.current,
            (lElbow.visibility ?? 0) >= 0.42 && (lElbow.presence ?? 1) >= 0.5,
            (rElbow.visibility ?? 0) >= 0.42 && (rElbow.presence ?? 1) >= 0.5,
            (side) => frontGuardGateRef.current.verifyOccludedPunch(side, now)
          );
          tr.left.lastPunchAt = v2Res.leftPunchAt;
          tr.right.lastPunchAt = v2Res.rightPunchAt;
          if (v2Res.firedSide && v2Res.punchType) {
            tr.lastGlobalPunchAt = now;
            tr.lastGlobalPunchSide = v2Res.firedSide;
            optionsRef.current.onPunchImpulse?.(v2Res.firedSide, v2Res.punchType, v2Res.speed);
            setState((prev) => ({
              ...prev,
              lastImpulseSide: v2Res.firedSide,
              lastPunchType: v2Res.punchType,
              lastImpulseTime: now,
              motionEnergy: Math.min(1, (v2Res.leftSpeed + v2Res.rightSpeed) * 0.2),
            }));
          }
        } else {
          handleFaceOcclusionFrame();
        }
        tr.prevFaceLoomDiff = faceLoomDiff;
        tr.prevLoomCoverage = loomCoverage;
        if (now - tr.lastValidBodyAt > 360) {
          if (uiMirrorRef.current.framingMode !== 'searching') {
            uiMirrorRef.current.framingMode = 'searching';
            setState((prev) => ({ ...prev, framingMode: 'searching' }));
          }
          const ov = overlayCanvasRef.current;
          if (ov) ov.getContext('2d')?.clearRect(0, 0, ov.width, ov.height);
        }
        return;
      }

      const dt = tr.prevTs > 0 ? Math.max(0.014, Math.min(0.12, (now - tr.prevTs) / 1000)) : 0.033;
      const aspect =
        vid.videoHeight > 0 && vid.videoWidth > 0 ? vid.videoHeight / vid.videoWidth : 0.75;

      // Anatomical check: verify real shoulders are actually visible BELOW and WIDER than the face.
      const eyeSpan = Math.max(
        0.02,
        Math.hypot(lEye.x - rEye.x, (lEye.y - rEye.y) * aspect)
      );
      const rawShoulderSpan = Math.hypot(
        lShoulder.x - rShoulder.x,
        (lShoulder.y - rShoulder.y) * aspect
      );
      const shoulderY = (lShoulder.y + rShoulder.y) * 0.5;
      const shouldersConfident =
        (lShoulder.visibility ?? 0) >= 0.5 &&
        (rShoulder.visibility ?? 0) >= 0.5 &&
        (lShoulder.presence ?? 1) >= 0.55 &&
        (rShoulder.presence ?? 1) >= 0.55 &&
        lShoulder.y <= 0.98 &&
        rShoulder.y <= 0.98;
      const shouldersAnatomical =
        shoulderY > nose.y + eyeSpan * 0.65 &&
        rawShoulderSpan > eyeSpan * 1.95 &&
        eyeSpan < 0.22;
      const shouldersReal = shouldersConfident && shouldersAnatomical;

      // Brief grace window when fist temporarily distorts eyeSpan while crossing right in front of the face
      const bodyConfirmed =
        shouldersReal || (shouldersConfident && now - tr.lastValidBodyAt < 240);

      if (shouldersReal) {
        tr.lastValidBodyAt = now;
        // Face is clearly visible again!
        // Rule 1: If a short (<380ms) optical impulse pulse just cleared/recoiled, confirm it now!
        if (activePunchEngine === 'v1' && tr.pendingOpticalPulse) {
          const pulseDur = now - tr.pendingOpticalPulse.startedAt;
          if (
            pulseDur <= 380 &&
            !tr.sustainedDefenseLock &&
            !tr.highGuardActive &&
            now >= tr.slipRollUntil
          ) {
            fireOpticalCenterlineJab(
              tr.pendingOpticalPulse.side,
              tr.pendingOpticalPulse.peakNetLoom
            );
          } else {
            tr.pendingOpticalPulse = null;
          }
        }
        tr.faceOccludedSince = 0;
        if (tr.faceClearSince === 0) tr.faceClearSince = now;
        if (tr.sustainedDefenseLock && now - tr.faceClearSince >= 260) {
          tr.sustainedDefenseLock = false;
        }
        if (netLoomDiff < thresh.loomDiffThresh * 0.55) {
          tr.faceVisibleFrames = Math.min(10, tr.faceVisibleFrames + 1);
        }
      } else if (!bodyConfirmed) {
        handleFaceOcclusionFrame();
      }

      // 1. Head tracking (Rule 3: NEVER zero headVel from raw faceLoomDiff — always measure real head movement!)
      const rawX = 1 - nose.x;
      const rawY = nose.y;
      const rawSpan = shouldersReal
        ? Math.max(0.1, rawShoulderSpan)
        : Math.max(0.16, eyeSpan * 3.4);

      const postPunchFreeze = now - tr.lastGlobalPunchAt < 180;
      const prevSmoothX = tr.smoothX;
      const prevSmoothY = tr.smoothY;

      if (tr.prevTs === 0) {
        tr.smoothX = rawX;
        tr.smoothY = rawY;
        tr.smoothSpan = rawSpan;
      } else {
        tr.smoothX += (rawX - tr.smoothX) * 0.45;
        tr.smoothY += (rawY - tr.smoothY) * 0.45;
        tr.smoothSpan += (rawSpan - tr.smoothSpan) * 0.25;
      }

      const invSpan = 1 / Math.max(0.12, tr.smoothSpan);
      const rawHeadVelX = tr.prevTs > 0 ? ((tr.smoothX - prevSmoothX) * invSpan) / dt : 0;
      const rawHeadVelY = tr.prevTs > 0 ? (((tr.smoothY - prevSmoothY) * aspect) * invSpan) / dt : 0;
      const headVel = Math.hypot(rawHeadVelX, rawHeadVelY);
      tr.prevNoseX = tr.smoothX;
      tr.prevNoseY = tr.smoothY;
      tr.prevTs = now;

      let justCalibrated = false;
      if (tr.calibFrames < 8) {
        tr.calibFrames += 1;
        const a = tr.calibFrames === 1 ? 1 : 0.35;
        tr.baseX += (tr.smoothX - tr.baseX) * a;
        tr.baseY += (tr.smoothY - tr.baseY) * a;
        tr.baseSpan += (tr.smoothSpan - tr.baseSpan) * a;
        if (tr.calibFrames === 8) justCalibrated = true;
      }

      const hipsVisible =
        shouldersReal &&
        Boolean(lHip && rHip) &&
        (lHip.visibility ?? 0) > 0.45 &&
        (rHip.visibility ?? 0) > 0.45 &&
        (lHip.presence ?? 1) > 0.5 &&
        (rHip.presence ?? 1) > 0.5 &&
        lHip.y < 0.96 &&
        rHip.y < 0.96;

      const framingMode: CameraFramingMode =
        !bodyConfirmed || tr.smoothSpan > 0.76
          ? 'too_close'
          : hipsVisible && tr.smoothSpan < 0.36
          ? 'full_body'
          : 'upper_body';

      const dxHead = tr.smoothX - tr.baseX;
      const dyHead = tr.smoothY - tr.baseY;
      const spanRatio = shouldersReal ? tr.smoothSpan / Math.max(0.1, tr.baseSpan) : 1;
      const slipThresh = Math.max(0.06, Math.min(0.13, tr.smoothSpan * 0.26));
      const duckThresh = Math.max(0.07, Math.min(0.145, tr.smoothSpan * 0.30));

      // Freeze headZone flip briefly ONLY right after a confirmed punch (never during real slips!)
      let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = postPunchFreeze
        ? tr.lastZone
        : 'center';
      if (!postPunchFreeze) {
        if (dyHead > duckThresh) zone = 'duck';
        else if (shouldersReal && spanRatio < 0.83 && dyHead < 0.045) zone = 'pull';
        else if (dxHead < -slipThresh) zone = 'left';
        else if (dxHead > slipThresh) zone = 'right';
      }

      if (zone !== tr.lastZone) {
        tr.lastZone = zone;
        if (zone !== 'center') {
          tr.lastHeadZoneChangeAt = now;
        }
        optionsRef.current.onHeadZoneChange?.(zone);
      }

      // 2. Per-arm real presence & visibility check (eliminates ghost wrists when off-screen,
      //    while tolerating brief elbow occlusion directly behind the fist on a textbook straight jab!)
      const isRealArmVisible = (e: Landmark3D, w: Landmark3D, track: ArmTrack): boolean => {
        if (!bodyConfirmed) return false;
        const wristInView = w.x >= 0.01 && w.x <= 0.99 && w.y >= 0.01 && w.y <= 0.97;
        if (!wristInView) return false;
        const wVis = w.visibility ?? 0;
        const wPres = w.presence ?? 1;
        const eVis = e.visibility ?? 0;
        const ePres = e.presence ?? 1;
        if (wVis >= 0.42 && wPres >= 0.55 && eVis >= 0.35 && ePres >= 0.5) {
          track.lastVisibleAt = now;
          return true;
        }
        if (
          wVis >= 0.44 &&
          wPres >= 0.56 &&
          track.hasPrev &&
          now - track.lastVisibleAt < 260
        ) {
          return true;
        }
        return false;
      };

      const guardBand = Math.max(0.13, tr.smoothSpan * 0.5);
      const lVis = isRealArmVisible(lElbow, lWrist, tr.left);
      const rVis = isRealArmVisible(rElbow, rWrist, tr.right);
      const wristsUp =
        (lVis && lWrist.y < shoulderY + guardBand) ||
        (rVis && rWrist.y < shoulderY + guardBand);
      const guardStatus: 'high' | 'low' | 'unknown' =
        !bodyConfirmed || (!lVis && !rVis) ? 'unknown' : wristsUp ? 'high' : 'low';

      if (guardStatus === 'low') {
        if (tr.guardLowSince === 0) tr.guardLowSince = now;
        else if (now - tr.guardLowSince > 1200 && now - tr.lastGuardAlert > 4500) {
          tr.lastGuardAlert = now;
          optionsRef.current.onGuardDropAlert?.();
        }
      } else {
        tr.guardLowSince = 0;
      }

      // 3. Shared Front-Guard Gate (protects BOTH V1 and V2 from Front-Guard / occlusion phantom JABs!)
      const sharedWorldLm = result.worldLandmarks?.[0];
      const gateLm3: Landmark3D[] =
        sharedWorldLm && sharedWorldLm.length >= 17
          ? sharedWorldLm
          : lm.map((p) => ({
              x: p.x,
              y: p.y * aspect,
              z: p.z,
              visibility: p.visibility,
              presence: p.presence,
            }));
      const isGateArmVisible = (s: Landmark3D, w: Landmark3D) =>
        bodyConfirmed &&
        w.x >= 0.01 &&
        w.x <= 0.99 &&
        w.y >= 0.01 &&
        w.y <= 0.98 &&
        (w.visibility ?? 0) >= 0.32 &&
        (w.presence ?? 1) >= 0.45 &&
        (s.visibility ?? 0) >= 0.35;

      frontGuardGateRef.current.updateFrame(
        lm,
        gateLm3,
        lVis || isGateArmVisible(lShoulder, lWrist),
        rVis || isGateArmVisible(rShoulder, rWrist),
        shoulderY,
        guardBand,
        invSpan,
        aspect,
        now
      );

      // Punch Detection Engine Router:
      //    - V2 (3D FSM): Isolated pure poseWorldLandmarks (meters) + One-Euro Filter + 4-stage FSM
      //    - V1 (Current): Current V1 engine
      let firedSide: 'left' | 'right' | null = null;
      let firedType: PunchClass | null = null;
      let motionEnergySum = 0;

      if (activePunchEngine === 'v2') {
        // V2 Smart Visibility: track arm whenever shoulder & wrist are visible (even if elbow dips out of frame!)
        const isV2ElbowReliable = (e: Landmark3D) =>
          e.x >= 0.01 &&
          e.x <= 0.99 &&
          e.y >= 0.01 &&
          e.y <= 0.97 &&
          (e.visibility ?? 0) >= 0.42 &&
          (e.presence ?? 1) >= 0.5;

        const v2Res = v2DetectorRef.current.update(
          result.worldLandmarks?.[0],
          lVis || isGateArmVisible(lShoulder, lWrist),
          rVis || isGateArmVisible(rShoulder, rWrist),
          now,
          captureSpeedRef.current,
          isV2ElbowReliable(lElbow),
          isV2ElbowReliable(rElbow),
          (side, punchType) =>
            frontGuardGateRef.current.verifyPunch(side, punchType, now, captureSpeedRef.current)
        );
        tr.left.lastPunchAt = v2Res.leftPunchAt;
        tr.right.lastPunchAt = v2Res.rightPunchAt;
        motionEnergySum = v2Res.leftSpeed + v2Res.rightSpeed;
        if (v2Res.firedSide && v2Res.punchType) {
          firedSide = v2Res.firedSide;
          firedType = v2Res.punchType;
          tr.lastGlobalPunchAt = now;
          tr.lastGlobalPunchSide = v2Res.firedSide;
          optionsRef.current.onPunchImpulse?.(v2Res.firedSide, v2Res.punchType, v2Res.speed);
        }
      } else {
      // --- V1 ENGINE ---
      const wlm = result.worldLandmarks?.[0];
      const hasWorld = Boolean(wlm && wlm.length >= 17);
      const p3 = (idx: number): Landmark3D =>
        hasWorld ? wlm![idx] : { x: lm[idx].x, y: lm[idx].y * aspect, z: lm[idx].z };

      const nose3 = p3(0);
      const lShoulder3 = p3(11);
      const rShoulder3 = p3(12);

      // Rule 1: Torso / Shoulder-Midpoint Reference Frame (eliminates absolute screen-space & shoulder-yaw bias!)
      const rawTorsoX = 1 - (lShoulder.x + rShoulder.x) * 0.5;
      const rawTorsoY = (lShoulder.y + rShoulder.y) * 0.5;
      const torsoMidZ2 = (lShoulder.z + rShoulder.z) * 0.5;
      const torsoMidZ3 = (lShoulder3.z + rShoulder3.z) * 0.5;
      const shoulderDepthDiff = lShoulder3.z - rShoulder3.z;

      const hadTorsoPrev = tr.hasTorsoPrev;
      const prevSmoothTorsoX = tr.smoothTorsoX;
      const prevSmoothTorsoY = tr.smoothTorsoY;
      if (!hadTorsoPrev) {
        tr.smoothTorsoX = rawTorsoX;
        tr.smoothTorsoY = rawTorsoY;
        tr.prevShoulderDepthDiff = shoulderDepthDiff;
        tr.hasTorsoPrev = true;
      } else {
        tr.smoothTorsoX += (rawTorsoX - tr.smoothTorsoX) * 0.48;
        tr.smoothTorsoY += (rawTorsoY - tr.smoothTorsoY) * 0.48;
      }

      const torsoVelX = hadTorsoPrev ? ((tr.smoothTorsoX - prevSmoothTorsoX) * invSpan) / dt : 0;
      const torsoVelY = hadTorsoPrev
        ? (((tr.smoothTorsoY - prevSmoothTorsoY) * aspect) * invSpan) / dt
        : 0;
      const torsoSpeed = Math.hypot(torsoVelX, torsoVelY);
      const shoulderYawVel = hadTorsoPrev
        ? Math.abs(shoulderDepthDiff - tr.prevShoulderDepthDiff) / dt
        : 0;
      tr.prevShoulderDepthDiff = shoulderDepthDiff;

      const bodyRefVelX = (rawHeadVelX + torsoVelX) * 0.5;
      const bodyRefVelY = (rawHeadVelY + torsoVelY) * 0.5;
      const bodyRefSpeed = Math.hypot(bodyRefVelX, bodyRefVelY);

      // Rule 3: Slip & Roll Defensive Motion Brake
      // Detects co-moving Head + Shoulders on X (Slip), Y/Arc (Roll), or torso pivot/bobbing
      const slippingX =
        Math.abs(rawHeadVelX) > 0.48 &&
        Math.abs(torsoVelX) > 0.28 &&
        rawHeadVelX * torsoVelX > 0;
      const rollingY =
        Math.abs(rawHeadVelY) > 0.45 &&
        Math.abs(torsoVelY) > 0.26 &&
        rawHeadVelY * torsoVelY > 0;
      const torsoEvading =
        torsoSpeed > 0.55 ||
        (headVel > 0.68 && (torsoSpeed > 0.34 || shoulderYawVel > 0.38)) ||
        (zone !== 'center' && (headVel > 0.42 || torsoSpeed > 0.32));

      if (slippingX || rollingY || torsoEvading) {
        tr.slipRollUntil = Math.max(tr.slipRollUntil, now + 220);
      }
      const defensiveMoveActive = slippingX || rollingY || torsoEvading || now < tr.slipRollUntil;
      const headMoving = headVel > 0.58 || torsoSpeed > 0.42;

      const evaluateArm = (
        side: 'left' | 'right',
        track: ArmTrack,
        visible: boolean,
        _s2: Landmark3D,
        e2: Landmark3D,
        w2: Landmark3D,
        s3: Landmark3D,
        e3: Landmark3D,
        w3: Landmark3D
      ) => {
        if (!visible) {
          if (now - track.lastVisibleAt > 260) {
            track.hasPrev = false;
            track.hasPrev2 = false;
            track.outwardStreak = 0;
            track.stillFrames = 0;
            track.highGuardSince = 0;
          }
          return { fired: false, punchType: 'straight' as PunchClass, speed: 0, inHighGuard: false };
        }

        const { reach, elbowDeg } = armMetrics3D(s3, e3, w3);
        // Rule 1: Anchor ALL forward depth & XY coordinates to the Torso/Shoulder Midpoint!
        // Rotating one shoulder back during a Slip/Roll no longer creates fake fwdZ or XY motion!
        const fwdZ = torsoMidZ3 - w3.z;
        const imgFwdZ = torsoMidZ2 - w2.z;
        const wristToHead3D = dist3D(w3, nose3);

        const fnX = (w2.x - nose.x) * invSpan;
        const fnY = ((w2.y - nose.y) * aspect) * invSpan;
        const wristFromNose2D = Math.hypot(fnX, fnY);

        const rawWristX = 1 - w2.x;
        const rawWristY = w2.y;
        const rawRelX = (rawWristX - tr.smoothTorsoX) * invSpan;
        const rawRelY = ((rawWristY - tr.smoothTorsoY) * aspect) * invSpan;

        if (!track.hasPrev) {
          track.smoothReach = reach;
          track.smoothRelX = rawRelX;
          track.smoothRelY = rawRelY;
          track.smoothFwdZ = fwdZ;
          track.smoothImgFwdZ = imgFwdZ;
          track.smoothWristToHead3D = wristToHead3D;
          track.smoothElbowDeg = elbowDeg;
          track.restReach = reach;
          track.restFwdZ = fwdZ;
          track.restImgFwdZ = imgFwdZ;
          track.restWristToHead3D = wristToHead3D;
          track.restElbowDeg = elbowDeg;
          track.prevFaceDist = wristFromNose2D;
          track.prevWristToHead3D = wristToHead3D;
          track.prevElbowDeg = elbowDeg;
          track.prevReach = reach;
          track.prevRelX = rawRelX;
          track.prevRelY = rawRelY;
          track.prevFwdZ = fwdZ;
          track.prevImgFwdZ = imgFwdZ;
          track.prev2RelX = rawRelX;
          track.prev2RelY = rawRelY;
          track.prev2FwdZ = fwdZ;
          track.prevRawWristX = rawWristX;
          track.prevRawWristY = rawWristY;
          track.hasPrev = true;
          track.hasPrev2 = false;
          track.outwardStreak = 0;
          track.stillFrames = 0;
          return { fired: false, punchType: 'straight' as PunchClass, speed: 0, inHighGuard: false };
        }

        const alpha = thresh.smoothAlpha;
        const sReach = track.smoothReach + (reach - track.smoothReach) * alpha;
        const sRelX = track.smoothRelX + (rawRelX - track.smoothRelX) * alpha;
        const sRelY = track.smoothRelY + (rawRelY - track.smoothRelY) * alpha;
        const sFwdZ = track.smoothFwdZ + (fwdZ - track.smoothFwdZ) * alpha;
        const sImgFwdZ = track.smoothImgFwdZ + (imgFwdZ - track.smoothImgFwdZ) * alpha;
        const sWristToHead3D =
          track.smoothWristToHead3D + (wristToHead3D - track.smoothWristToHead3D) * alpha;
        const sElbowDeg = track.smoothElbowDeg + (elbowDeg - track.smoothElbowDeg) * alpha;

        // Body-relative displacements (relative to Torso Center, NOT screen space!)
        const dx = sRelX - track.prevRelX;
        const dy = sRelY - track.prevRelY;
        const dz = sFwdZ - track.prevFwdZ;
        const dImgZ = sImgFwdZ - track.prevImgFwdZ;
        const dReach = sReach - track.prevReach;
        const dFaceDist = wristFromNose2D - track.prevFaceDist;
        const dWristToHead3D = sWristToHead3D - track.prevWristToHead3D;
        const dElbowDeg = sElbowDeg - track.prevElbowDeg;

        // Rule 1: True relative wrist velocities vs Head, Torso Center, and Rigid Body
        const rawWristVelX = ((rawWristX - track.prevRawWristX) * invSpan) / dt;
        const rawWristVelY = (((rawWristY - track.prevRawWristY) * aspect) * invSpan) / dt;
        const relToHeadSpeed = Math.hypot(
          rawWristVelX - rawHeadVelX,
          rawWristVelY - rawHeadVelY
        );
        const relToTorsoSpeed = Math.hypot(
          rawWristVelX - torsoVelX,
          rawWristVelY - torsoVelY
        );
        const relToBodySpeed = Math.hypot(
          rawWristVelX - bodyRefVelX,
          rawWristVelY - bodyRefVelY
        );
        const headHandDot = rawWristVelX * rawHeadVelX + rawWristVelY * rawHeadVelY;

        // 3D body-relative launch speed (Torso-relative XY + Torso-relative world Z & image Z)
        const xyVel = Math.hypot(dx, dy) / dt;
        const fwdZVel = dz / dt;
        const imgFwdZVel = dImgZ / dt;
        const reachVel = dReach / dt;
        const wristToHead3DVel = dWristToHead3D / dt;
        const elbowVel = dElbowDeg / dt;
        const zThrust = Math.max(Math.max(0, dz) * 2.4, Math.max(0, dImgZ) * 1.9);
        const speed3D = Math.hypot(dx, dy, zThrust) / dt;

        const disp2F = track.hasPrev2
          ? Math.hypot(
              sRelX - track.prev2RelX,
              sRelY - track.prev2RelY,
              Math.max(0, sFwdZ - track.prev2FwdZ) * 2.2
            )
          : Math.hypot(dx, dy, zThrust);

        // Advance history buffers
        track.prev2RelX = track.prevRelX;
        track.prev2RelY = track.prevRelY;
        track.prev2FwdZ = track.prevFwdZ;
        track.hasPrev2 = true;

        track.smoothReach = sReach;
        track.smoothRelX = sRelX;
        track.smoothRelY = sRelY;
        track.smoothFwdZ = sFwdZ;
        track.smoothImgFwdZ = sImgFwdZ;
        track.smoothWristToHead3D = sWristToHead3D;
        track.smoothElbowDeg = sElbowDeg;
        track.prevFaceDist = wristFromNose2D;
        track.prevWristToHead3D = sWristToHead3D;
        track.prevElbowDeg = sElbowDeg;
        track.prevReach = sReach;
        track.prevRelX = sRelX;
        track.prevRelY = sRelY;
        track.prevFwdZ = sFwdZ;
        track.prevImgFwdZ = sImgFwdZ;
        track.prevRawWristX = rawWristX;
        track.prevRawWristY = rawWristY;

        // High Guard posture detection near face/chin
        const nearFaceZone =
          wristFromNose2D < 0.78 && w2.y < shoulderY + guardBand * 0.55;
        if (nearFaceZone) {
          if (track.highGuardSince === 0) track.highGuardSince = now;
        } else if (wristFromNose2D > 0.92 || w2.y > shoulderY + guardBand * 0.8) {
          track.highGuardSince = 0;
        }
        const guardHoldMs = track.highGuardSince > 0 ? now - track.highGuardSince : 0;
        const guardLocked = guardHoldMs >= 220;

        // Track forward launch score for optical centerline-jab hand attribution
        const forwardScore =
          Math.max(0, fwdZVel) * 1.2 + Math.max(0, imgFwdZVel) * 0.9 + Math.max(0, reachVel);
        if (forwardScore > 0.55) {
          track.lastForwardAt = now;
          track.lastForwardScore = forwardScore;
        }

        const reachGainNow = sReach - track.restReach;
        const fwdZGainNow = sFwdZ - track.restFwdZ;
        const imgFwdZGainNow = sImgFwdZ - track.restImgFwdZ;
        const wristToHead3DGainNow = sWristToHead3D - track.restWristToHead3D;
        const elbowGainNow = sElbowDeg - track.restElbowDeg;

        // Reject lifting hands UP into High Guard (upward Y dominates over forward Z thrust)
        const raisingToGuard =
          dy < -0.022 &&
          Math.abs(dy) > Math.max(0, dz) * 1.5 &&
          Math.abs(dy) > Math.max(0, dImgZ) * 1.15 &&
          sRelY < 0.3 &&
          fwdZVel < thresh.minFwdZVel * 1.55;

        // Rule 2: True Anatomical Wrist-to-Shoulder / Face Separation Proof!
        // Mere shoulder rotation/dipping while hands remain tucked at the chin NEVER satisfies this.
        const armReachSeparating =
          reachGainNow >= thresh.minReachGain * 0.82 &&
          reachVel >= thresh.minReachVel * 0.72;
        const elbowOpeningOut =
          elbowGainNow >= 13 &&
          elbowVel >= 70 &&
          sElbowDeg >= thresh.minElbow3D - 10;
        const forwardFaceSeparating =
          fwdZVel >= thresh.minFwdZVel * 0.95 &&
          fwdZGainNow >= thresh.minFwdZGain * 0.78 &&
          (wristToHead3DVel >= 0.28 ||
            wristToHead3DGainNow >= 0.055 ||
            (imgFwdZVel >= thresh.minImgFwdZVel * 0.95 &&
              imgFwdZGainNow >= thresh.minImgFwdZGain * 0.8));
        const lateralSnapSeparating =
          xyVel >= thresh.minSnapSpeed * 0.88 &&
          relToTorsoSpeed >= thresh.minSnapSpeed * 0.82 &&
          relToHeadSpeed >= thresh.minSnapSpeed * 0.8 &&
          (wristFromNose2D >= 0.45 || wristToHead3DGainNow >= 0.06) &&
          (dFaceDist >= 0.014 || wristToHead3DVel >= 0.24 || reachVel >= thresh.minReachVel * 0.55);

        const hasTrueSeparation =
          armReachSeparating ||
          elbowOpeningOut ||
          forwardFaceSeparating ||
          lateralSnapSeparating;

        // Explosive forward Z launch (from High Guard OR during Slip/Roll Counter):
        // Uses torso-centered fwdZ + real 3D wrist-from-face separation (immune to shoulder rotation!)
        const explosiveZLaunch =
          !raisingToGuard &&
          fwdZVel >= thresh.minFwdZVel * 1.4 &&
          fwdZGainNow >= thresh.minFwdZGain * 0.85 &&
          (imgFwdZVel >= thresh.minImgFwdZVel * 1.2 ||
            reachVel >= thresh.minReachVel * 1.25 ||
            elbowOpeningOut) &&
          (wristToHead3DVel >= 0.34 ||
            wristToHead3DGainNow >= 0.065 ||
            imgFwdZGainNow >= thresh.minImgFwdZGain * 0.9);

        if (explosiveZLaunch) {
          track.lastExplosiveZAt = now;
        }

        // Rule 3: Counter-Punch Qualifier while actively Slipping or Rolling!
        // Allows immediate real Counter Straight/Hook/Uppercut out of a Slip/Roll while blocking 100% of passive guard motion.
        const counterStraightOut =
          explosiveZLaunch &&
          (wristToHead3DVel >= 0.38 ||
            wristToHead3DGainNow >= 0.075 ||
            (reachVel >= thresh.minReachVel * 1.15 && reachGainNow >= thresh.minReachGain * 0.9));
        const counterHookUpperOut =
          !raisingToGuard &&
          relToTorsoSpeed >= Math.max(thresh.minSnapSpeed * 1.1, torsoSpeed * 1.55) &&
          relToHeadSpeed >= Math.max(thresh.minSnapSpeed * 1.05, headVel * 1.4) &&
          (wristFromNose2D >= 0.48 || wristToHead3DGainNow >= 0.075) &&
          (reachVel >= thresh.minReachVel * 0.75 ||
            elbowVel >= 68 ||
            fwdZVel >= thresh.minFwdZVel * 0.95);
        const counterPunchQualified = counterStraightOut || counterHookUpperOut;

        // Rule 1: Rigid-Body Motion Filter (Head + Shoulders + Wrists moving together as one defensive unit)
        const rigidBodyMotion =
          (headMoving || defensiveMoveActive) &&
          !counterPunchQualified &&
          ((relToTorsoSpeed < Math.max(thresh.minSpeed3D * 0.95, torsoSpeed * 1.15) &&
            relToHeadSpeed < Math.max(thresh.minSpeed3D * 0.95, headVel * 1.15) &&
            relToBodySpeed < Math.max(thresh.minSpeed3D * 0.95, bodyRefSpeed * 1.15)) ||
            (headHandDot > 0 && relToHeadSpeed < thresh.minSpeed3D * 0.95) ||
            !hasTrueSeparation);

        // Adaptive resting baseline: tracks stationary guard, High Guard, AND Slip/Roll rigid-body posture
        // so exiting a Slip/Roll never leaves residual fake reach/Z gains!
        const isCalm =
          (speed3D < 0.72 &&
            Math.abs(reachVel) < 0.32 &&
            Math.abs(fwdZVel) < 0.32 &&
            Math.abs(imgFwdZVel) < 0.45) ||
          rigidBodyMotion ||
          raisingToGuard;
        if (isCalm) {
          track.stillFrames = Math.min(20, track.stillFrames + 1);
          const adapt = guardLocked || raisingToGuard || defensiveMoveActive ? 0.24 : 0.14;
          track.restReach = track.restReach * (1 - adapt) + sReach * adapt;
          track.restFwdZ = track.restFwdZ * (1 - adapt) + sFwdZ * adapt;
          track.restImgFwdZ = track.restImgFwdZ * (1 - adapt) + sImgFwdZ * adapt;
          track.restWristToHead3D =
            track.restWristToHead3D * (1 - adapt) + sWristToHead3D * adapt;
          track.restElbowDeg = track.restElbowDeg * (1 - adapt) + sElbowDeg * adapt;
        } else {
          track.stillFrames = 0;
          if (sReach < thresh.minReach3D - 0.06 && sElbowDeg < thresh.minElbow3D - 8) {
            track.restReach = track.restReach * 0.88 + sReach * 0.12;
            track.restFwdZ = track.restFwdZ * 0.88 + sFwdZ * 0.12;
            track.restImgFwdZ = track.restImgFwdZ * 0.88 + sImgFwdZ * 0.12;
            track.restWristToHead3D = track.restWristToHead3D * 0.88 + sWristToHead3D * 0.12;
            track.restElbowDeg = track.restElbowDeg * 0.88 + sElbowDeg * 0.12;
          }
        }

        // Outward strike frame checks (strictly requires body-relative separation)
        const activelyThrustingZ =
          !raisingToGuard &&
          (fwdZVel >= thresh.minFwdZVel || imgFwdZVel >= thresh.minImgFwdZVel);
        const activelyExtending =
          !raisingToGuard && (reachVel >= thresh.minReachVel || activelyThrustingZ);
        const activelySnapping =
          !raisingToGuard &&
          xyVel >= thresh.minSnapSpeed * 0.72 &&
          relToTorsoSpeed >= thresh.minSnapSpeed * 0.68 &&
          !(dFaceDist < -0.025 && reachVel < -0.15) &&
          reachVel > -0.35;
        const isOutwardFrame = (activelyExtending || activelySnapping) && hasTrueSeparation;

        if (isOutwardFrame && !rigidBodyMotion) {
          track.outwardStreak = Math.min(6, track.outwardStreak + 1);
        } else {
          track.outwardStreak = 0;
        }

        // Fix 4: Real retraction required to re-arm (eliminates double-counting & stationary re-firing!)
        if (!track.ready) {
          track.punchPeakReach = Math.max(track.punchPeakReach, sReach);
          track.punchPeakFwdZ = Math.max(track.punchPeakFwdZ, sFwdZ);
          track.punchPeakImgFwdZ = Math.max(track.punchPeakImgFwdZ, sImgFwdZ);

          const retractedByReach = track.punchPeakReach - sReach >= thresh.retractDrop;
          const retractedByZ = track.punchPeakFwdZ - sFwdZ >= thresh.minFwdZGain * 0.62;
          const retractedByImgZ =
            track.punchPeakImgFwdZ - sImgFwdZ >= thresh.minImgFwdZGain * 0.65;
          const tuckedInGuard =
            sReach < thresh.minReach3D - 0.07 && sElbowDeg < thresh.minElbow3D - 10;
          const safeStationaryRearm =
            now - track.lastPunchAt > Math.max(460, thresh.cooldownMs * 3) &&
            track.stillFrames >= 3;

          if (retractedByReach || retractedByZ || retractedByImgZ || tuckedInGuard) {
            track.ready = true;
            track.outwardStreak = 0;
            track.restReach = Math.min(track.restReach, sReach);
            track.restFwdZ = Math.min(track.restFwdZ, sFwdZ);
            track.restImgFwdZ = Math.min(track.restImgFwdZ, sImgFwdZ);
            track.restWristToHead3D = Math.min(track.restWristToHead3D, sWristToHead3D);
            track.restElbowDeg = Math.min(track.restElbowDeg, sElbowDeg);
          } else if (safeStationaryRearm) {
            track.ready = true;
            track.outwardStreak = 0;
            track.restReach = sReach;
            track.restFwdZ = sFwdZ;
            track.restImgFwdZ = sImgFwdZ;
            track.restWristToHead3D = sWristToHead3D;
            track.restElbowDeg = sElbowDeg;
          }
          return {
            fired: false,
            punchType: 'straight' as PunchClass,
            speed: speed3D,
            inHighGuard: guardLocked,
          };
        }

        // Block High-Guard raise, Rigid-Body Slip/Roll motion, and any frame lacking real wrist separation!
        if (raisingToGuard || rigidBodyMotion || !hasTrueSeparation) {
          return {
            fired: false,
            punchType: 'straight' as PunchClass,
            speed: speed3D,
            inHighGuard: guardLocked,
          };
        }

        // Rule 3: During active Slip / Roll, ONLY allow unmistakable Counter Punches breaking out of guard!
        if (defensiveMoveActive && !counterPunchQualified) {
          return {
            fired: false,
            punchType: 'straight' as PunchClass,
            speed: speed3D,
            inHighGuard: guardLocked,
          };
        }

        const droppingDown =
          sRelY > 0.56 && dy > 0.035 && Math.abs(dx) < 0.16 && !activelyThrustingZ;
        if (droppingDown) {
          return {
            fired: false,
            punchType: 'straight' as PunchClass,
            speed: speed3D,
            inHighGuard: guardLocked,
          };
        }

        const reachGain = sReach - track.restReach;
        const fwdZGain = sFwdZ - track.restFwdZ;
        const imgFwdZGain = sImgFwdZ - track.restImgFwdZ;
        const cooledDown = now - track.lastPunchAt > thresh.cooldownMs;

        // Signal C: Textbook Centerline Jab / Cross straight over the face toward the lens!
        // Uses torso-centered dual depth surge + 3D wrist-from-face separation (0 shoulder-slip false positives!)
        const dualDepthSurge =
          fwdZVel >= thresh.minFwdZVel * (guardLocked ? 1.35 : 1.05) &&
          imgFwdZVel >= thresh.minImgFwdZVel * (guardLocked ? 1.25 : 1.05) &&
          fwdZGain >= thresh.minFwdZGain * (guardLocked ? 0.95 : 0.78) &&
          imgFwdZGain >= thresh.minImgFwdZGain * (guardLocked ? 0.95 : 0.78) &&
          (wristToHead3DVel >= 0.28 || wristToHead3DGainNow >= 0.055 || armReachSeparating);

        const loomAssistedCenterlineJab =
          isGenuineOpticalLoom &&
          !tr.sustainedDefenseLock &&
          !defensiveMoveActive &&
          (!guardLocked || explosiveZLaunch) &&
          fwdZVel >= thresh.minFwdZVel * 1.1 &&
          wristFromNose2D <= 0.78 &&
          (fwdZGain >= thresh.minFwdZGain * 0.75 ||
            imgFwdZGain >= thresh.minImgFwdZGain * 0.8);

        const centerlineJab =
          wristFromNose2D <= 0.82 && (dualDepthSurge || loomAssistedCenterlineJab);

        // Require 2 consecutive outward frames, OR an explosive 1-frame launch, OR dual-confirmed centerline jab
        const sustainedMotion =
          track.outwardStreak >= 2 &&
          (disp2F >= thresh.minTwoFrameDisp || imgFwdZGain >= thresh.minImgFwdZGain);
        const explosiveSingleFrame =
          isOutwardFrame &&
          speed3D >= thresh.minSpeed3D * thresh.explosiveMult &&
          (reachGain >= thresh.minReachGain * 1.3 ||
            fwdZGain >= thresh.minFwdZGain * 1.3 ||
            imgFwdZGain >= thresh.minImgFwdZGain * 1.35);

        if (
          !cooledDown ||
          (!sustainedMotion && !explosiveSingleFrame && !centerlineJab && !counterPunchQualified)
        ) {
          return {
            fired: false,
            punchType: 'straight' as PunchClass,
            speed: speed3D,
            inHighGuard: guardLocked,
          };
        }

        // Signal A: Straight / Depth Extension toward camera (Jab / Cross)
        const straightPunch =
          activelyExtending &&
          (!guardLocked || explosiveZLaunch || reachGain >= thresh.minReachGain * 1.25) &&
          (sReach >= thresh.minReach3D || sElbowDeg >= thresh.minElbow3D) &&
          (reachGain >= thresh.minReachGain ||
            fwdZGain >= thresh.minFwdZGain ||
            imgFwdZGain >= thresh.minImgFwdZGain) &&
          speed3D >= thresh.minSpeed3D;

        // Signal B: Fast Hook / Uppercut / Short Power Snap (body-relative & separated from face)
        const snapPunch =
          activelySnapping &&
          xyVel >= thresh.minSnapSpeed &&
          relToTorsoSpeed >= thresh.minSnapSpeed * 0.85 &&
          relToHeadSpeed >= thresh.minSnapSpeed * 0.82 &&
          (sElbowDeg >= thresh.minElbow3D - 16 || sReach >= thresh.minReach3D - 0.06) &&
          (wristFromNose2D >= 0.45 || fwdZGain >= thresh.minFwdZGain * 0.85);

        if (centerlineJab || straightPunch || snapPunch || counterPunchQualified) {
          const punchType: PunchClass =
            centerlineJab || counterStraightOut
              ? 'straight'
              : classifyPunch(dx * 2.2, dy * 2.2, Math.max(dz, dImgZ) * 2.4, w2.y, e2.y);

          // Shared Front-Guard Gate verification BEFORE firing V1 punch!
          if (
            !frontGuardGateRef.current.verifyPunch(side, punchType, now, captureSpeedRef.current)
          ) {
            return {
              fired: false,
              punchType,
              speed: speed3D,
              inHighGuard: guardLocked,
            };
          }

          track.ready = false;
          track.lastPunchAt = now;
          track.punchPeakReach = sReach;
          track.punchPeakFwdZ = sFwdZ;
          track.punchPeakImgFwdZ = sImgFwdZ;
          track.outwardStreak = 0;
          return {
            fired: true,
            punchType,
            speed: Math.min(2.5, Math.max(0.85, speed3D * 0.17)),
            inHighGuard: guardLocked,
          };
        }

        return {
          fired: false,
          punchType: 'straight' as PunchClass,
          speed: speed3D,
          inHighGuard: guardLocked,
        };
      };

      const lRes = evaluateArm('left', tr.left, lVis, lShoulder, lElbow, lWrist, lShoulder3, p3(13), p3(15));
      const rRes = evaluateArm('right', tr.right, rVis, rShoulder, rElbow, rWrist, rShoulder3, p3(14), p3(16));
      tr.highGuardActive = lRes.inHighGuard || rRes.inHighGuard;
      motionEnergySum = lRes.speed + rRes.speed;

      const gapFor = (side: 'left' | 'right') =>
        tr.lastGlobalPunchSide === side ? thresh.cooldownMs : thresh.altGapMs;

      if (lRes.fired && now - tr.lastGlobalPunchAt > gapFor('left') && (!rRes.fired || lRes.speed >= rRes.speed)) {
        firedSide = 'left';
        firedType = lRes.punchType;
        tr.lastGlobalPunchAt = now;
        tr.lastGlobalPunchSide = 'left';
        tr.pendingOpticalPulse = null;
        optionsRef.current.onPunchImpulse?.('left', lRes.punchType, lRes.speed);
      } else if (rRes.fired && now - tr.lastGlobalPunchAt > gapFor('right')) {
        firedSide = 'right';
        firedType = rRes.punchType;
        tr.lastGlobalPunchAt = now;
        tr.lastGlobalPunchSide = 'right';
        tr.pendingOpticalPulse = null;
        optionsRef.current.onPunchImpulse?.('right', rRes.punchType, rRes.speed);
      } else if (isGenuineOpticalLoom && !lVis && !rVis) {
        // Only when BOTH wrists vanished mid-punch due to full-lens close-up occlusion
        handleFaceOcclusionFrame();
      }

      tr.prevFaceLoomDiff = faceLoomDiff;
      tr.prevLoomCoverage = loomCoverage;
      }

      // 4. Direct <canvas> skeleton drawing (aligned with object-cover video; only draws truly visible arms!)
      const ov = overlayCanvasRef.current;
      if (ov) {
        const octx = ov.getContext('2d');
        if (octx) {
          octx.clearRect(0, 0, ov.width, ov.height);
          const bracketColor =
            framingMode === 'too_close'
              ? 'rgba(245,158,11,0.85)'
              : framingMode === 'full_body'
              ? 'rgba(56,189,248,0.75)'
              : 'rgba(16,185,129,0.8)';
          drawFramingBrackets(octx, ov.width, ov.height, bracketColor);

          // Exact object-cover projection matching <video className="object-cover scale-x-[-1]" />
          const vw = vid.videoWidth || ov.width;
          const vh = vid.videoHeight || ov.height;
          const coverScale = Math.max(ov.width / vw, ov.height / vh);
          const drawW = vw * coverScale;
          const drawH = vh * coverScale;
          const offX = (ov.width - drawW) * 0.5;
          const offY = (ov.height - drawH) * 0.5;

          const ptMirrored = (mx: number, y: number) => ({
            x: offX + mx * drawW,
            y: offY + y * drawH,
          });
          const pt = (p: { x: number; y: number }) => ptMirrored(1 - p.x, p.y);

          if (shouldersReal) {
            const ls = pt(lShoulder);
            const rs = pt(rShoulder);
            octx.strokeStyle = guardStatus === 'low' ? '#EF4444' : '#38BDF8';
            octx.lineWidth = 2.2;
            octx.beginPath();
            octx.moveTo(ls.x, ls.y);
            octx.lineTo(rs.x, rs.y);
            if (lVis) {
              const le = pt(lElbow);
              const lw = pt(lWrist);
              octx.moveTo(ls.x, ls.y);
              octx.lineTo(le.x, le.y);
              octx.lineTo(lw.x, lw.y);
            }
            if (rVis) {
              const re = pt(rElbow);
              const rw = pt(rWrist);
              octx.moveTo(rs.x, rs.y);
              octx.lineTo(re.x, re.y);
              octx.lineTo(rw.x, rw.y);
            }
            octx.stroke();

            const lFlash = now - tr.left.lastPunchAt < 220;
            const rFlash = now - tr.right.lastPunchAt < 220;
            if (lVis) {
              const lw = pt(lWrist);
              octx.fillStyle = lFlash ? '#10B981' : '#38BDF8';
              octx.beginPath();
              octx.arc(lw.x, lw.y, lFlash ? 5.5 : 4, 0, Math.PI * 2);
              octx.fill();
            }
            if (rVis) {
              const rw = pt(rWrist);
              octx.fillStyle = rFlash ? '#10B981' : '#38BDF8';
              octx.beginPath();
              octx.arc(rw.x, rw.y, rFlash ? 5.5 : 4, 0, Math.PI * 2);
              octx.fill();
            }
          }

          const headBase = ptMirrored(tr.baseX, tr.baseY);
          const headCur = ptMirrored(tr.smoothX, tr.smoothY);
          octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.5)' : '#10B981';
          octx.lineWidth = 1.5;
          octx.beginPath();
          octx.ellipse(headBase.x, headBase.y, 14, 18, 0, 0, Math.PI * 2);
          octx.stroke();

          octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
          octx.beginPath();
          octx.arc(headCur.x, headCur.y, 4.2, 0, Math.PI * 2);
          octx.fill();
        }
      }

      drawCompositeFrame(vid);

      // 5. Event-driven React state sync (only when UI-visible state changes)
      const m = uiMirrorRef.current;
      const fullBody = framingMode === 'full_body';
      if (
        firedSide ||
        justCalibrated ||
        m.headZone !== zone ||
        m.guardStatus !== guardStatus ||
        m.framingMode !== framingMode ||
        m.fullBodyDetected !== fullBody
      ) {
        if (justCalibrated) m.calibrated = true;
        m.headZone = zone;
        m.guardStatus = guardStatus;
        m.framingMode = framingMode;
        m.fullBodyDetected = fullBody;

        setState((prev) => ({
          ...prev,
          calibrated: prev.calibrated || justCalibrated,
          headZone: zone,
          guardStatus,
          fullBodyDetected: fullBody,
          framingMode,
          motionEnergy: Math.min(1, motionEnergySum * 0.2),
          ...(firedSide && firedType
            ? {
                lastImpulseSide: firedSide,
                lastPunchType: firedType,
                lastImpulseTime: now,
              }
            : {}),
        }));
      }
    };

    const canUseRVFC = Boolean(video && typeof video.requestVideoFrameCallback === 'function');
    if (canUseRVFC && video && video.requestVideoFrameCallback) {
      const onVideoFrame = () => {
        if (cancelled) return;
        processFrame(true);
        if (!cancelled && video.requestVideoFrameCallback) {
          rvfcHandleRef.current = video.requestVideoFrameCallback(onVideoFrame);
        }
      };
      rvfcHandleRef.current = video.requestVideoFrameCallback(onVideoFrame);
    } else {
      const onRaf = () => {
        if (cancelled) return;
        rafRef.current = requestAnimationFrame(onRaf);
        processFrame(false);
      };
      rafRef.current = requestAnimationFrame(onRaf);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      if (video?.cancelVideoFrameCallback && rvfcHandleRef.current) {
        try {
          video.cancelVideoFrameCallback(rvfcHandleRef.current);
        } catch {
          // ignore
        }
        rvfcHandleRef.current = 0;
      }
    };
  }, [state.active]);

  useEffect(() => {
    return () => {
      clearTimeout(recordStopTimerRef.current);
      cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  return {
    videoRef,
    overlayCanvasRef,
    cameraState: state,
    replayUrl,
    startCamera,
    stopCamera,
    calibrate,
    setSensitivity,
    setCaptureSpeed,
    setPunchEngine,
    startReplayRecording,
    stopReplayRecording,
    clearReplayClip,
  };
}
