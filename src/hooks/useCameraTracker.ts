import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CameraFramingMode,
  CameraSensitivity,
  CameraTrackerState,
  PunchClass,
} from '../types/boxing';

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

export const SENSITIVITY_SPEED_ANCHORS: Record<CameraSensitivity, number> = {
  low: 20,
  balanced: 48,
  high: 68,
  very_high: 84,
  ultra: 96,
};

function speedToSensitivity(speed: number): CameraSensitivity {
  if (speed <= 32) return 'low';
  if (speed <= 58) return 'balanced';
  if (speed <= 76) return 'high';
  if (speed <= 90) return 'very_high';
  return 'ultra';
}

function clampCaptureSpeed(val: number): number {
  if (!Number.isFinite(val)) return SENSITIVITY_SPEED_ANCHORS.balanced;
  return Math.max(1, Math.min(100, Math.round(val)));
}

/**
 * Continuous 1..100 capture-speed tuning curve.
 * Higher values capture shorter/faster combinations and lower cooldown,
 * while strictly preserving the anti-static noise floor (0 phantom punches while still).
 */
function computeCaptureThresholds(captureSpeed: number) {
  const clamped = clampCaptureSpeed(captureSpeed);
  const t = (clamped - 1) / 99; // 0 = strictest (1), 1 = fastest (100)
  const lerp = (a: number, b: number) => a + (b - a) * t;

  return {
    minReach3D: lerp(0.75, 0.56),
    minElbow3D: lerp(120, 92),
    minReachGain: lerp(0.14, 0.062),
    minFwdZGain: lerp(0.145, 0.055),
    // Outward velocity floors (Fix 1 — prevents static jitter or retraction from ever firing)
    minReachVel: lerp(0.72, 0.28),
    minFwdZVel: lerp(0.82, 0.34),
    minSpeed3D: lerp(2.05, 0.94),
    minSnapSpeed: lerp(2.55, 1.28),
    minTwoFrameDisp: lerp(0.135, 0.062),
    // Real retraction required before same hand re-arms (Fix 4)
    retractDrop: lerp(0.082, 0.042),
    cooldownMs: Math.round(lerp(215, 92)),
    altGapMs: Math.round(lerp(105, 50)),
    explosiveMult: lerp(2.1, 1.72),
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
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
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
  smoothReach: number;
  smoothRelX: number;
  smoothRelY: number;
  smoothFwdZ: number;
  prevFaceDist: number;
  prevReach: number;
  prevRelX: number;
  prevRelY: number;
  prevFwdZ: number;
  prev2RelX: number;
  prev2RelY: number;
  prev2FwdZ: number;
  outwardStreak: number;
  stillFrames: number;
  punchPeakReach: number;
  punchPeakFwdZ: number;
  hasPrev: boolean;
  hasPrev2: boolean;
  lastPunchAt: number;
}

function createArmTrack(): ArmTrack {
  return {
    ready: true,
    restReach: 0.48,
    restFwdZ: 0.06,
    smoothReach: 0.48,
    smoothRelX: 0,
    smoothRelY: 0,
    smoothFwdZ: 0.06,
    prevFaceDist: 0,
    prevReach: 0.48,
    prevRelX: 0,
    prevRelY: 0,
    prevFwdZ: 0.06,
    prev2RelX: 0,
    prev2RelY: 0,
    prev2FwdZ: 0.06,
    outwardStreak: 0,
    stillFrames: 0,
    punchPeakReach: 0.48,
    punchPeakFwdZ: 0.06,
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
  const sensitivityRef = useRef<CameraSensitivity>(speedToSensitivity(initialCaptureSpeed));
  const captureSpeedRef = useRef<number>(initialCaptureSpeed);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Clean lightweight tracking state (zero worker complexity, zero React overhead)
  const trackerRef = useRef({
    smoothX: 0.5,
    smoothY: 0.36,
    smoothSpan: 0.28,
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
    trackerRef.current = {
      smoothX: 0.5,
      smoothY: 0.36,
      smoothSpan: 0.28,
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
    tr.left = createArmTrack();
    tr.right = createArmTrack();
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

      const lm = result.landmarks?.[0];
      if (!lm || lm.length < 17) {
        if (uiMirrorRef.current.framingMode !== 'searching') {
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
        if (uiMirrorRef.current.framingMode !== 'searching') {
          uiMirrorRef.current.framingMode = 'searching';
          setState((prev) => ({ ...prev, framingMode: 'searching' }));
        }
        const ov = overlayCanvasRef.current;
        if (ov) ov.getContext('2d')?.clearRect(0, 0, ov.width, ov.height);
        return;
      }

      const tr = trackerRef.current;
      const dt = tr.prevTs > 0 ? Math.max(0.014, Math.min(0.12, (now - tr.prevTs) / 1000)) : 0.033;
      const aspect =
        vid.videoHeight > 0 && vid.videoWidth > 0 ? vid.videoHeight / vid.videoWidth : 0.75;

      // Anatomical check: verify real shoulders are actually visible BELOW and WIDER than the face.
      // Without this, BlazePose hallucinates miniature shoulders & arms right over the eyes/nose when zoomed in on a face!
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

      // 1. Head tracking (fast light EMA, zero lag)
      const rawX = 1 - nose.x;
      const rawY = nose.y;
      const rawSpan = shouldersReal
        ? Math.max(0.1, rawShoulderSpan)
        : Math.max(0.16, eyeSpan * 3.4);

      if (tr.prevTs === 0) {
        tr.smoothX = rawX;
        tr.smoothY = rawY;
        tr.smoothSpan = rawSpan;
      } else {
        tr.smoothX += (rawX - tr.smoothX) * 0.45;
        tr.smoothY += (rawY - tr.smoothY) * 0.45;
        tr.smoothSpan += (rawSpan - tr.smoothSpan) * 0.25;
      }

      const headVel =
        tr.prevTs > 0
          ? Math.hypot(tr.smoothX - tr.prevNoseX, (tr.smoothY - tr.prevNoseY) * aspect) /
            (tr.smoothSpan * dt)
          : 0;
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
        !shouldersReal || tr.smoothSpan > 0.76
          ? 'too_close'
          : hipsVisible && tr.smoothSpan < 0.36
          ? 'full_body'
          : 'upper_body';

      const dxHead = tr.smoothX - tr.baseX;
      const dyHead = tr.smoothY - tr.baseY;
      const spanRatio = shouldersReal ? tr.smoothSpan / Math.max(0.1, tr.baseSpan) : 1;
      const slipThresh = Math.max(0.06, Math.min(0.13, tr.smoothSpan * 0.26));
      const duckThresh = Math.max(0.07, Math.min(0.145, tr.smoothSpan * 0.30));

      let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
      if (dyHead > duckThresh) zone = 'duck';
      else if (shouldersReal && spanRatio < 0.83 && dyHead < 0.045) zone = 'pull';
      else if (dxHead < -slipThresh) zone = 'left';
      else if (dxHead > slipThresh) zone = 'right';

      if (zone !== tr.lastZone) {
        tr.lastZone = zone;
        if (zone !== 'center') {
          tr.lastHeadZoneChangeAt = now;
        }
        optionsRef.current.onHeadZoneChange?.(zone);
      }

      // 2. Per-arm real presence & visibility check (eliminates ghost wrists when arms are off-screen!)
      const isRealArmVisible = (e: Landmark3D, w: Landmark3D): boolean => {
        if (!shouldersReal) return false;
        const wristInView = w.x >= 0.01 && w.x <= 0.99 && w.y >= 0.01 && w.y <= 0.97;
        if (!wristInView) return false;
        const wVis = w.visibility ?? 0;
        const wPres = w.presence ?? 1;
        const eVis = e.visibility ?? 0;
        const ePres = e.presence ?? 1;
        return wVis >= 0.42 && wPres >= 0.55 && eVis >= 0.35 && ePres >= 0.5;
      };

      const guardBand = Math.max(0.13, tr.smoothSpan * 0.5);
      const lVis = isRealArmVisible(lElbow, lWrist);
      const rVis = isRealArmVisible(rElbow, rWrist);
      const wristsUp =
        (lVis && lWrist.y < shoulderY + guardBand) ||
        (rVis && rWrist.y < shoulderY + guardBand);
      const guardStatus: 'high' | 'low' | 'unknown' =
        !shouldersReal || (!lVis && !rVis) ? 'unknown' : wristsUp ? 'high' : 'low';

      if (guardStatus === 'low') {
        if (tr.guardLowSince === 0) tr.guardLowSince = now;
        else if (now - tr.guardLowSince > 1200 && now - tr.lastGuardAlert > 4500) {
          tr.lastGuardAlert = now;
          optionsRef.current.onGuardDropAlert?.();
        }
      } else {
        tr.guardLowSince = 0;
      }

      // 3. Anti-Static 3D Outward Punch Detection (Fixes 1-4 + 1..100 Capture Speed)
      //    - Fix 1: Strictly requires active outward motion (zero static/guard/retraction triggers)
      //    - Fix 2: Light wrist smoothing + 2-frame motion continuity kills single-frame MediaPipe jitter
      //    - Fix 3: Includes 3D forward Z-velocity so straight jabs/crosses register snappily at all speeds
      //    - Fix 4: Requires genuine arm retraction (or stationary baseline re-lock) before re-arming
      const thresh = computeCaptureThresholds(captureSpeedRef.current);
      const wlm = result.worldLandmarks?.[0];
      const hasWorld = Boolean(wlm && wlm.length >= 17);
      const p3 = (idx: number): Landmark3D =>
        hasWorld ? wlm![idx] : { x: lm[idx].x, y: lm[idx].y * aspect, z: lm[idx].z };

      const invSpan = 1 / Math.max(0.12, tr.smoothSpan);
      const headMovingFast = headVel > 1.5;

      const evaluateArm = (
        track: ArmTrack,
        visible: boolean,
        s2: Landmark3D,
        e2: Landmark3D,
        w2: Landmark3D,
        s3: Landmark3D,
        e3: Landmark3D,
        w3: Landmark3D
      ) => {
        if (!visible) {
          track.hasPrev = false;
          track.hasPrev2 = false;
          track.outwardStreak = 0;
          track.stillFrames = 0;
          return { fired: false, punchType: 'straight' as PunchClass, speed: 0 };
        }

        const { reach, elbowDeg, fwdZ } = armMetrics3D(s3, e3, w3);
        const fnX = (w2.x - nose.x) * invSpan;
        const fnY = ((w2.y - nose.y) * aspect) * invSpan;
        const wristFromNose2D = Math.hypot(fnX, fnY);
        const rawRelX = ((1 - w2.x) - (1 - s2.x)) * invSpan;
        const rawRelY = ((w2.y - s2.y) * aspect) * invSpan;

        // First visible frame initializes smoothed state AND resting baseline to current pose
        // so entering the frame in guard NEVER starts with a fake reachGain!
        if (!track.hasPrev) {
          track.smoothReach = reach;
          track.smoothRelX = rawRelX;
          track.smoothRelY = rawRelY;
          track.smoothFwdZ = fwdZ;
          track.restReach = reach;
          track.restFwdZ = fwdZ;
          track.prevFaceDist = wristFromNose2D;
          track.prevReach = reach;
          track.prevRelX = rawRelX;
          track.prevRelY = rawRelY;
          track.prevFwdZ = fwdZ;
          track.prev2RelX = rawRelX;
          track.prev2RelY = rawRelY;
          track.prev2FwdZ = fwdZ;
          track.hasPrev = true;
          track.hasPrev2 = false;
          track.outwardStreak = 0;
          track.stillFrames = 0;
          return { fired: false, punchType: 'straight' as PunchClass, speed: 0 };
        }

        // Light EMA smoothing (alpha = 0.62) suppresses single-frame BlazePose jitter with <12ms lag
        const alpha = 0.62;
        const sReach = track.smoothReach + (reach - track.smoothReach) * alpha;
        const sRelX = track.smoothRelX + (rawRelX - track.smoothRelX) * alpha;
        const sRelY = track.smoothRelY + (rawRelY - track.smoothRelY) * alpha;
        const sFwdZ = track.smoothFwdZ + (fwdZ - track.smoothFwdZ) * alpha;

        const dx = sRelX - track.prevRelX;
        const dy = sRelY - track.prevRelY;
        const dz = sFwdZ - track.prevFwdZ;
        const dReach = sReach - track.prevReach;
        const dFaceDist = wristFromNose2D - track.prevFaceDist;

        // Fix 3: True 3D hand launch speed combining XY sweep + forward Z thrust toward camera lens
        const xyVel = Math.hypot(dx, dy) / dt;
        const fwdZVel = dz / dt;
        const reachVel = dReach / dt;
        const speed3D = Math.hypot(dx, dy, Math.max(0, dz) * 2.2) / dt;

        // Cumulative 2-frame displacement (real punches travel continuously; jitter cancels out)
        const disp2F = track.hasPrev2
          ? Math.hypot(
              sRelX - track.prev2RelX,
              sRelY - track.prev2RelY,
              Math.max(0, sFwdZ - track.prev2FwdZ) * 2.0
            )
          : Math.hypot(dx, dy, Math.max(0, dz) * 2.0);

        // Advance history buffers
        track.prev2RelX = track.prevRelX;
        track.prev2RelY = track.prevRelY;
        track.prev2FwdZ = track.prevFwdZ;
        track.hasPrev2 = true;

        track.smoothReach = sReach;
        track.smoothRelX = sRelX;
        track.smoothRelY = sRelY;
        track.smoothFwdZ = sFwdZ;
        track.prevFaceDist = wristFromNose2D;
        track.prevReach = sReach;
        track.prevRelX = sRelX;
        track.prevRelY = sRelY;
        track.prevFwdZ = sFwdZ;

        // Anti-static adaptive resting baseline:
        // Whenever the hand is calm/stationary (even in a long guard!), smoothly adapt baseline to actual pose
        // so standing still ALWAYS drives reachGain -> 0 and fwdZGain -> 0.
        const isCalm = speed3D < 0.72 && Math.abs(reachVel) < 0.32 && Math.abs(fwdZVel) < 0.32;
        if (isCalm) {
          track.stillFrames = Math.min(20, track.stillFrames + 1);
          track.restReach = track.restReach * 0.86 + sReach * 0.14;
          track.restFwdZ = track.restFwdZ * 0.86 + sFwdZ * 0.14;
        } else {
          track.stillFrames = 0;
          // Also keep lower-bound baseline fresh while tucked in guard
          if (sReach < thresh.minReach3D - 0.06 && elbowDeg < thresh.minElbow3D - 8) {
            track.restReach = track.restReach * 0.88 + sReach * 0.12;
            track.restFwdZ = track.restFwdZ * 0.88 + sFwdZ * 0.12;
          }
        }

        // Fix 1 & 2: Track consecutive frames of genuine outward strike motion
        const activelyExtending =
          reachVel >= thresh.minReachVel || fwdZVel >= thresh.minFwdZVel;
        const activelySnapping =
          xyVel >= thresh.minSnapSpeed * 0.72 &&
          !(dFaceDist < -0.025 && reachVel < -0.15) &&
          reachVel > -0.35;
        const isOutwardFrame = activelyExtending || activelySnapping;

        if (isOutwardFrame) {
          track.outwardStreak = Math.min(6, track.outwardStreak + 1);
        } else {
          track.outwardStreak = 0;
        }

        // Fix 4: Real retraction required to re-arm (eliminates double-counting & stationary re-firing!)
        if (!track.ready) {
          track.punchPeakReach = Math.max(track.punchPeakReach, sReach);
          track.punchPeakFwdZ = Math.max(track.punchPeakFwdZ, sFwdZ);

          const retractedByReach = track.punchPeakReach - sReach >= thresh.retractDrop;
          const retractedByZ = track.punchPeakFwdZ - sFwdZ >= thresh.minFwdZGain * 0.65;
          const tuckedInGuard =
            sReach < thresh.minReach3D - 0.07 && elbowDeg < thresh.minElbow3D - 10;
          const safeStationaryRearm =
            now - track.lastPunchAt > Math.max(520, thresh.cooldownMs * 3) &&
            track.stillFrames >= 3;

          if (retractedByReach || retractedByZ || tuckedInGuard) {
            track.ready = true;
            track.outwardStreak = 0;
            // Anchor baseline to the retracted position so fast double-jabs fire cleanly on next thrust
            track.restReach = Math.min(track.restReach, sReach);
            track.restFwdZ = Math.min(track.restFwdZ, sFwdZ);
          } else if (safeStationaryRearm) {
            track.ready = true;
            track.outwardStreak = 0;
            // Lock baseline to current stationary pose so it CANNOT re-fire until a brand-new punch launches
            track.restReach = sReach;
            track.restFwdZ = sFwdZ;
          }
          return { fired: false, punchType: 'straight' as PunchClass, speed: speed3D };
        }

        // Clean Head-Slip Protection:
        // If head is slipping fast and hand isn't clearly launching faster than the head, treat as head slip only.
        if (headMovingFast && speed3D < headVel * 1.15 && sReach < thresh.minReach3D + 0.04) {
          return { fired: false, punchType: 'straight' as PunchClass, speed: speed3D };
        }

        // Ignore arm dropping straight down to waist
        const droppingDown =
          sRelY > 0.56 && dy > 0.035 && Math.abs(dx) < 0.16 && fwdZVel < thresh.minFwdZVel;
        if (droppingDown) {
          return { fired: false, punchType: 'straight' as PunchClass, speed: speed3D };
        }

        const reachGain = sReach - track.restReach;
        const fwdZGain = sFwdZ - track.restFwdZ;
        const cooledDown = now - track.lastPunchAt > thresh.cooldownMs;

        // Require 2 consecutive outward frames (or an unmistakable explosive 1-frame launch with big gain)
        const sustainedMotion =
          track.outwardStreak >= 2 && disp2F >= thresh.minTwoFrameDisp;
        const explosiveSingleFrame =
          isOutwardFrame &&
          speed3D >= thresh.minSpeed3D * thresh.explosiveMult &&
          (reachGain >= thresh.minReachGain * 1.4 || fwdZGain >= thresh.minFwdZGain * 1.45);

        if (!cooledDown || (!sustainedMotion && !explosiveSingleFrame)) {
          return { fired: false, punchType: 'straight' as PunchClass, speed: speed3D };
        }

        // Signal A: Straight / Depth Extension toward camera (Jab / Cross)
        const straightPunch =
          activelyExtending &&
          (sReach >= thresh.minReach3D || elbowDeg >= thresh.minElbow3D) &&
          (reachGain >= thresh.minReachGain || fwdZGain >= thresh.minFwdZGain) &&
          speed3D >= thresh.minSpeed3D;

        // Signal B: Fast Hook / Uppercut / Short Power Snap
        const snapPunch =
          activelySnapping &&
          xyVel >= thresh.minSnapSpeed &&
          (elbowDeg >= thresh.minElbow3D - 16 || sReach >= thresh.minReach3D - 0.06) &&
          (wristFromNose2D >= 0.44 || fwdZGain >= thresh.minFwdZGain * 0.8);

        if (straightPunch || snapPunch) {
          track.ready = false;
          track.lastPunchAt = now;
          track.punchPeakReach = sReach;
          track.punchPeakFwdZ = sFwdZ;
          track.outwardStreak = 0;
          const punchType = classifyPunch(dx * 2.2, dy * 2.2, dz * 2.4, w2.y, e2.y);
          return { fired: true, punchType, speed: Math.min(2.5, Math.max(0.7, speed3D * 0.16)) };
        }

        return { fired: false, punchType: 'straight' as PunchClass, speed: speed3D };
      };

      const lRes = evaluateArm(tr.left, lVis, lShoulder, lElbow, lWrist, p3(11), p3(13), p3(15));
      const rRes = evaluateArm(tr.right, rVis, rShoulder, rElbow, rWrist, p3(12), p3(14), p3(16));

      let firedSide: 'left' | 'right' | null = null;
      let firedType: PunchClass | null = null;

      const gapFor = (side: 'left' | 'right') =>
        tr.lastGlobalPunchSide === side ? thresh.cooldownMs : thresh.altGapMs;

      if (lRes.fired && now - tr.lastGlobalPunchAt > gapFor('left') && (!rRes.fired || lRes.speed >= rRes.speed)) {
        firedSide = 'left';
        firedType = lRes.punchType;
        tr.lastGlobalPunchAt = now;
        tr.lastGlobalPunchSide = 'left';
        optionsRef.current.onPunchImpulse?.('left', lRes.punchType, lRes.speed);
      } else if (rRes.fired && now - tr.lastGlobalPunchAt > gapFor('right')) {
        firedSide = 'right';
        firedType = rRes.punchType;
        tr.lastGlobalPunchAt = now;
        tr.lastGlobalPunchSide = 'right';
        optionsRef.current.onPunchImpulse?.('right', rRes.punchType, rRes.speed);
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
          motionEnergy: Math.min(1, (lRes.speed + rRes.speed) * 0.2),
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
    startReplayRecording,
    stopReplayRecording,
    clearReplayClip,
  };
}
