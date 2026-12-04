import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraTrackerState, PunchClass } from '../types/boxing';

class Kalman1D {
  private x = 0.5;
  private p = 1;
  private q = 0.045;
  private r = 0.14;

  public reset(val: number) {
    this.x = val;
    this.p = 1;
  }

  public update(z: number): number {
    this.p += this.q;
    const k = this.p / (this.p + this.r);
    this.x += k * (z - this.x);
    this.p *= 1 - k;
    return this.x;
  }

  public value(): number {
    return this.x;
  }
}

interface UseCameraTrackerOptions {
  onPunchImpulse?: (side: 'left' | 'right', punchType: PunchClass, velocity: number) => void;
  onHeadZoneChange?: (zone: 'center' | 'left' | 'right' | 'duck' | 'pull') => void;
  onGuardDropAlert?: () => void;
}

type Landmark3D = { x: number; y: number; z: number; visibility?: number };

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

let sharedPoseLandmarker: PoseLandmarkerInstance | null = null;
let poseInitPromise: Promise<PoseLandmarkerInstance | null> | null = null;

async function getOrLoadPoseLandmarker(): Promise<PoseLandmarkerInstance | null> {
  if (sharedPoseLandmarker) return sharedPoseLandmarker;
  if (poseInitPromise) return poseInitPromise;

  poseInitPromise = (async () => {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      const modelUrl =
        'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
      try {
        sharedPoseLandmarker = (await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        })) as unknown as PoseLandmarkerInstance;
      } catch {
        sharedPoseLandmarker = (await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        })) as unknown as PoseLandmarkerInstance;
      }
      return sharedPoseLandmarker;
    } catch {
      return null;
    }
  })();

  return poseInitPromise;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

interface ArmPunchTrack {
  armed: boolean;
  disarmedAt: number;
  smoothReach: number;
  smoothElbow: number;
  smoothFaceRatio: number;
  minReach: number;
  minElbow: number;
  minFaceRatio: number;
  extStreak: number;
  lastPunchAt: number;
  initialized: boolean;
}

function createArmTrack(): ArmPunchTrack {
  return {
    armed: true,
    disarmedAt: 0,
    smoothReach: 0.52,
    smoothElbow: 70,
    smoothFaceRatio: 0.38,
    minReach: 0.52,
    minElbow: 70,
    minFaceRatio: 0.38,
    extStreak: 0,
    lastPunchAt: 0,
    initialized: false,
  };
}

function dist3D(a: Point3D, b: Point3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function elbowAngle3DDeg(s: Point3D, e: Point3D, w: Point3D): number {
  const v1x = s.x - e.x;
  const v1y = s.y - e.y;
  const v1z = s.z - e.z;
  const v2x = w.x - e.x;
  const v2y = w.y - e.y;
  const v2z = w.z - e.z;
  const m1 = Math.hypot(v1x, v1y, v1z);
  const m2 = Math.hypot(v2x, v2y, v2z);
  if (m1 < 0.001 || m2 < 0.001) return 90;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function armReachMetrics3D(
  nose: Point3D,
  s: Point3D,
  e: Point3D,
  w: Point3D
): { reachRatio: number; elbowDeg: number; wristToFaceRatio: number } {
  const upperArm = dist3D(s, e);
  const forearm = dist3D(e, w);
  const totalArm = upperArm + forearm;
  if (totalArm < 0.01) {
    return { reachRatio: 0.5, elbowDeg: 75, wristToFaceRatio: 0.35 };
  }
  return {
    reachRatio: Math.min(1, dist3D(s, w) / totalArm),
    elbowDeg: elbowAngle3DDeg(s, e, w),
    wristToFaceRatio: dist3D(w, nose) / totalArm,
  };
}

function classifyPunch(
  relDx: number,
  relDy: number,
  relDz: number,
  wristY: number,
  elbowY: number
): PunchClass {
  // Sharp upward surge while elbow sits below wrist -> Uppercut
  if (relDy < -0.18 && elbowY > wristY - 0.03) {
    return 'uppercut';
  }
  // Wide lateral sweep across centerline relative to shoulder -> Hook
  if (
    Math.abs(relDx) > 0.22 &&
    Math.abs(relDx) > Math.abs(relDy) * 1.15 &&
    Math.abs(relDx) > Math.max(0, -relDz) * 0.7
  ) {
    return 'hook';
  }
  return 'straight';
}

export function useCameraTracker(options: UseCameraTrackerOptions = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStopTimerRef = useRef<number>(0);

  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const kalmanX = useRef(new Kalman1D());
  const kalmanY = useRef(new Kalman1D());
  const kalmanSpan = useRef(new Kalman1D());

  const baselineRef = useRef<{ x: number; y: number; shoulderSpan: number }>({
    x: 0.5,
    y: 0.34,
    shoulderSpan: 0.28,
  });
  const autoCalibFramesRef = useRef<number>(0);
  const lastZoneRef = useRef<'center' | 'left' | 'right' | 'duck' | 'pull'>('center');
  const lastImpulseRef = useRef<number>(0);
  const lastImpulseSideRef = useRef<'left' | 'right' | null>(null);
  const guardLowSinceRef = useRef<number>(0);
  const lastGuardAlertRef = useRef<number>(0);
  const loadingPoseRef = useRef<boolean>(false);

  const armTracksRef = useRef<{ left: ArmPunchTrack; right: ArmPunchTrack }>({
    left: createArmTrack(),
    right: createArmTrack(),
  });

  const prevPoseRef = useRef<{
    // Shoulder-relative normalized wrist vectors (immune to head shake & torso bob!)
    relLx: number;
    relLy: number;
    relLz: number;
    relRx: number;
    relRy: number;
    relRz: number;
    lReach: number;
    rReach: number;
    lElbowDeg: number;
    rElbowDeg: number;
    lFaceRatio: number;
    rFaceRatio: number;
    noseX: number;
    noseY: number;
  } | null>(null);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [replayUrl, setReplayUrl] = useState<string | null>(null);

  const [state, setState] = useState<CameraTrackerState>({
    active: false,
    calibrated: false,
    loadingPose: false,
    engine: 'optical',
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
      c.width = 360;
      c.height = 270;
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
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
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

      // Auto-stop after 15 seconds for crisp Slow-Mo form review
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
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    prevFrameRef.current = null;
    prevPoseRef.current = null;
    armTracksRef.current = { left: createArmTrack(), right: createArmTrack() };
    lastImpulseSideRef.current = null;
    loadingPoseRef.current = false;
    guardLowSinceRef.current = 0;
    autoCalibFramesRef.current = 0;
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
  }, [stopReplayRecording]);

  const calibrate = useCallback(() => {
    baselineRef.current = {
      x: kalmanX.current.value(),
      y: kalmanY.current.value(),
      shoulderSpan: Math.max(0.12, kalmanSpan.current.value()),
    };
    autoCalibFramesRef.current = 20;
    lastZoneRef.current = 'center';
    setState((prev) => ({ ...prev, calibrated: true, headZone: 'center' }));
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
        video: { facingMode: 'user', width: { ideal: 360 }, height: { ideal: 270 } },
        audio: false,
      });
      streamRef.current = stream;

      if (!offscreenRef.current) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 48;
        offscreenRef.current = c;
      }

      kalmanX.current.reset(0.5);
      kalmanY.current.reset(0.34);
      kalmanSpan.current.reset(0.28);
      baselineRef.current = { x: 0.5, y: 0.34, shoulderSpan: 0.28 };
      autoCalibFramesRef.current = 0;
      prevPoseRef.current = null;
      armTracksRef.current = { left: createArmTrack(), right: createArmTrack() };
      lastImpulseSideRef.current = null;
      guardLowSinceRef.current = 0;
      loadingPoseRef.current = !sharedPoseLandmarker;

      setState((prev) => ({
        ...prev,
        active: true,
        calibrated: false,
        loadingPose: !sharedPoseLandmarker,
        engine: sharedPoseLandmarker ? 'mediapipe' : 'optical',
        framingMode: 'searching',
        error: null,
      }));

      getOrLoadPoseLandmarker().then((lm) => {
        loadingPoseRef.current = false;
        setState((prev) =>
          prev.active
            ? {
                ...prev,
                loadingPose: false,
                engine: lm ? 'mediapipe' : 'optical',
              }
            : prev
        );
      });
    } catch {
      setState((prev) => ({
        ...prev,
        active: false,
        loadingPose: false,
        error: 'تعذر الوصول إلى الكاميرا — يمكنك التدريب باللمس أو الأزرار.',
      }));
    }
  }, []);

  useEffect(() => {
    if (!state.active) return;

    const video = videoRef.current;
    if (video && streamRef.current && video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }

    let frameTick = 0;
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
      if (ov) {
        cctx.drawImage(ov, 0, 0, comp.width, comp.height);
      }
    };

    const drawFramingBrackets = (
      octx: CanvasRenderingContext2D,
      w: number,
      h: number,
      color: string
    ) => {
      const m = 6;
      const len = 12;
      octx.strokeStyle = color;
      octx.lineWidth = 1.6;
      octx.beginPath();
      // Top-left
      octx.moveTo(m, m + len);
      octx.lineTo(m, m);
      octx.lineTo(m + len, m);
      // Top-right
      octx.moveTo(w - m - len, m);
      octx.lineTo(w - m, m);
      octx.lineTo(w - m, m + len);
      // Bottom-left
      octx.moveTo(m, h - m - len);
      octx.lineTo(m, h - m);
      octx.lineTo(m + len, h - m);
      // Bottom-right
      octx.moveTo(w - m - len, h - m);
      octx.lineTo(w - m, h - m);
      octx.lineTo(w - m, h - m - len);
      octx.stroke();
    };

    const processFrame = () => {
      rafRef.current = requestAnimationFrame(processFrame);
      frameTick++;
      if (frameTick % 2 !== 0) return;

      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return;

      const now = performance.now();

      // 1) MediaPipe PoseLandmarker — Adaptive Upper-Body (Tight-Space) & Full-Body Tracker
      if (sharedPoseLandmarker && vid.currentTime !== lastVideoTime) {
        lastVideoTime = vid.currentTime;
        try {
          const result = sharedPoseLandmarker.detectForVideo(vid, now);
          const lm = result.landmarks?.[0];
          // Only require upper-body landmarks (0..16) so hips/legs can be completely out of frame!
          if (lm && lm.length >= 17) {
            const nose = lm[0];
            const lShoulder = lm[11];
            const rShoulder = lm[12];
            const lElbow = lm[13];
            const rElbow = lm[14];
            const lWrist = lm[15];
            const rWrist = lm[16];
            const lHip = lm[23];
            const rHip = lm[24];

            const shouldersVisible =
              (lShoulder.visibility ?? 0.8) >= 0.35 &&
              (rShoulder.visibility ?? 0.8) >= 0.35 &&
              (nose.visibility ?? 0.8) >= 0.35;

            if (!shouldersVisible) {
              prevPoseRef.current = null;
              armTracksRef.current.left.extStreak = 0;
              armTracksRef.current.right.extStreak = 0;
              setState((prevState) =>
                prevState.framingMode !== 'searching'
                  ? { ...prevState, engine: 'mediapipe', framingMode: 'searching' }
                  : prevState
              );
              return;
            }

            const noseX = 1 - nose.x;
            const noseY = nose.y;
            const shoulderSpan = Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y);

            const fx = kalmanX.current.update(noseX);
            const fy = kalmanY.current.update(noseY);
            const fSpan = kalmanSpan.current.update(Math.max(0.08, shoulderSpan));

            // Smooth automatic calibration on first 14 valid frames so tight rooms auto-lock instantly
            let justAutoCalibrated = false;
            if (autoCalibFramesRef.current < 14) {
              autoCalibFramesRef.current += 1;
              const alpha = autoCalibFramesRef.current === 1 ? 1 : 0.28;
              baselineRef.current = {
                x: baselineRef.current.x + (fx - baselineRef.current.x) * alpha,
                y: baselineRef.current.y + (fy - baselineRef.current.y) * alpha,
                shoulderSpan:
                  baselineRef.current.shoulderSpan +
                  (fSpan - baselineRef.current.shoulderSpan) * alpha,
              };
              if (autoCalibFramesRef.current === 14) {
                justAutoCalibrated = true;
              }
            }

            const hipsVisible =
              Boolean(lHip && rHip) &&
              (lHip.visibility ?? 0) > 0.38 &&
              (rHip.visibility ?? 0) > 0.38 &&
              lHip.y < 0.96 &&
              rHip.y < 0.96;

            const shouldersClipped =
              lShoulder.x < 0.02 ||
              lShoulder.x > 0.98 ||
              rShoulder.x < 0.02 ||
              rShoulder.x > 0.98;

            const framingMode: CameraTrackerState['framingMode'] =
              fSpan > 0.68 || shouldersClipped
                ? 'too_close'
                : hipsVisible && fSpan < 0.36
                ? 'full_body'
                : 'upper_body';

            const isUpperBodyMode = framingMode === 'upper_body' || framingMode === 'too_close';
            const fullBodyDetected = framingMode === 'full_body';

            // Scale head slip & duck thresholds proportionally to shoulder span
            // (closer camera in tight rooms = larger normalized screen delta for the same physical slip!)
            const slipThresh = Math.max(0.068, Math.min(0.135, fSpan * 0.28));
            const duckThresh = Math.max(0.078, Math.min(0.15, fSpan * 0.32));

            const dx = fx - baselineRef.current.x;
            const dy = fy - baselineRef.current.y;
            const spanRatio = fSpan / Math.max(0.1, baselineRef.current.shoulderSpan);

            let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
            if (dy > duckThresh) zone = 'duck';
            else if (spanRatio < 0.83 && dy < 0.045) zone = 'pull';
            else if (dx < -slipThresh) zone = 'left';
            else if (dx > slipThresh) zone = 'right';

            if (zone !== lastZoneRef.current) {
              lastZoneRef.current = zone;
              optionsRef.current.onHeadZoneChange?.(zone);
            }

            // Adaptive guard detection relative to shoulder span (works seamlessly in close-range upper-body view!)
            const shoulderY = (lShoulder.y + rShoulder.y) * 0.5;
            const guardBand = Math.max(0.12, fSpan * (isUpperBodyMode ? 0.52 : 0.44));
            const lWristInFrame = (lWrist.visibility ?? 0.7) >= 0.32;
            const rWristInFrame = (rWrist.visibility ?? 0.7) >= 0.32;
            const wristsUp =
              (lWristInFrame && lWrist.y < shoulderY + guardBand) ||
              (rWristInFrame && rWrist.y < shoulderY + guardBand);
            const guardStatus: 'high' | 'low' | 'unknown' =
              !lWristInFrame && !rWristInFrame ? 'unknown' : wristsUp ? 'high' : 'low';

            if (guardStatus === 'low') {
              if (guardLowSinceRef.current === 0) {
                guardLowSinceRef.current = now;
              } else if (
                now - guardLowSinceRef.current > 1150 &&
                now - lastGuardAlertRef.current > 4500
              ) {
                lastGuardAlertRef.current = now;
                optionsRef.current.onGuardDropAlert?.();
              }
            } else {
              guardLowSinceRef.current = 0;
            }

            // True 3D arm-extension biomechanics: prefer metric worldLandmarks (meters),
            // falling back to aspect-corrected normalized 3D landmarks.
            const wlm = result.worldLandmarks?.[0];
            const aspect = vid.videoHeight > 0 && vid.videoWidth > 0 ? vid.videoHeight / vid.videoWidth : 0.75;
            const to3D = (idx: number): Point3D => {
              if (wlm && wlm.length >= 17) {
                const wp = wlm[idx];
                return { x: wp.x, y: wp.y, z: wp.z };
              }
              const lp = lm[idx];
              return { x: lp.x, y: lp.y * aspect, z: lp.z };
            };

            const nose3D = to3D(0);
            const lShoulder3D = to3D(11);
            const rShoulder3D = to3D(12);
            const lElbow3D = to3D(13);
            const rElbow3D = to3D(14);
            const lWrist3D = to3D(15);
            const rWrist3D = to3D(16);

            const lMetrics = armReachMetrics3D(nose3D, lShoulder3D, lElbow3D, lWrist3D);
            const rMetrics = armReachMetrics3D(nose3D, rShoulder3D, rElbow3D, rWrist3D);

            // Smooth arm extension metrics slightly (alpha 0.65) to kill 1-frame face-occlusion jitter
            const lTrack = armTracksRef.current.left;
            const rTrack = armTracksRef.current.right;
            const smoothAlpha = 0.65;
            if (!lTrack.initialized) {
              lTrack.smoothReach = lMetrics.reachRatio;
              lTrack.smoothElbow = lMetrics.elbowDeg;
              lTrack.smoothFaceRatio = lMetrics.wristToFaceRatio;
              lTrack.minReach = lMetrics.reachRatio;
              lTrack.minElbow = lMetrics.elbowDeg;
              lTrack.minFaceRatio = lMetrics.wristToFaceRatio;
              lTrack.initialized = true;
            } else {
              lTrack.smoothReach += (lMetrics.reachRatio - lTrack.smoothReach) * smoothAlpha;
              lTrack.smoothElbow += (lMetrics.elbowDeg - lTrack.smoothElbow) * smoothAlpha;
              lTrack.smoothFaceRatio += (lMetrics.wristToFaceRatio - lTrack.smoothFaceRatio) * smoothAlpha;
            }

            if (!rTrack.initialized) {
              rTrack.smoothReach = rMetrics.reachRatio;
              rTrack.smoothElbow = rMetrics.elbowDeg;
              rTrack.smoothFaceRatio = rMetrics.wristToFaceRatio;
              rTrack.minReach = rMetrics.reachRatio;
              rTrack.minElbow = rMetrics.elbowDeg;
              rTrack.minFaceRatio = rMetrics.wristToFaceRatio;
              rTrack.initialized = true;
            } else {
              rTrack.smoothReach += (rMetrics.reachRatio - rTrack.smoothReach) * smoothAlpha;
              rTrack.smoothElbow += (rMetrics.elbowDeg - rTrack.smoothElbow) * smoothAlpha;
              rTrack.smoothFaceRatio += (rMetrics.wristToFaceRatio - rTrack.smoothFaceRatio) * smoothAlpha;
            }

            // Shoulder-relative screen vectors (used for punch class: straight / hook / uppercut)
            const invSpan = 1 / Math.max(0.12, fSpan);
            const curPose = {
              relLx: ((1 - lWrist.x) - (1 - lShoulder.x)) * invSpan,
              relLy: (lWrist.y - lShoulder.y) * invSpan,
              relLz: (lWrist.z - lShoulder.z) * invSpan,
              relRx: ((1 - rWrist.x) - (1 - rShoulder.x)) * invSpan,
              relRy: (rWrist.y - rShoulder.y) * invSpan,
              relRz: (rWrist.z - rShoulder.z) * invSpan,
              lReach: lTrack.smoothReach,
              rReach: rTrack.smoothReach,
              lElbowDeg: lTrack.smoothElbow,
              rElbowDeg: rTrack.smoothElbow,
              lFaceRatio: lTrack.smoothFaceRatio,
              rFaceRatio: rTrack.smoothFaceRatio,
              noseX: fx,
              noseY: fy,
            };

            const wristVisGate = isUpperBodyMode ? 0.4 : 0.52;
            const elbowVisGate = 0.35;
            const lVisible =
              (lWrist.visibility ?? 0.8) >= wristVisGate &&
              (lElbow.visibility ?? 0.8) >= elbowVisGate &&
              (lShoulder.visibility ?? 0.8) >= 0.45;
            const rVisible =
              (rWrist.visibility ?? 0.8) >= wristVisGate &&
              (rElbow.visibility ?? 0.8) >= elbowVisGate &&
              (rShoulder.visibility ?? 0.8) >= 0.45;

            let impulseSide: 'left' | 'right' | null = null;
            let detectedType: PunchClass | null = null;
            let motionEnergy = 0.08;

            if (prevPoseRef.current) {
              const p = prevPoseRef.current;
              const lRelDx = curPose.relLx - p.relLx;
              const lRelDy = curPose.relLy - p.relLy;
              const lRelDz = curPose.relLz - p.relLz;

              const rRelDx = curPose.relRx - p.relRx;
              const rRelDy = curPose.relRy - p.relRy;
              const rRelDz = curPose.relRz - p.relRz;

              const noseVel = Math.hypot(curPose.noseX - p.noseX, curPose.noseY - p.noseY) * invSpan;
              const headMovingFast = noseVel > 0.14;

              const zWeight = isUpperBodyMode ? 1.05 : 0.85;
              const lRelSpeed = Math.hypot(lRelDx, lRelDy) + Math.max(0, -lRelDz) * zWeight;
              const rRelSpeed = Math.hypot(rRelDx, rRelDy) + Math.max(0, -rRelDz) * zWeight;
              motionEnergy = Math.min(1, (lRelSpeed + rRelSpeed) * 0.5);

              const evaluateArmPunch = (
                track: ArmPunchTrack,
                visible: boolean,
                curReach: number,
                prevReach: number,
                curElbow: number,
                prevElbow: number,
                curFaceRatio: number,
                prevFaceRatio: number,
                relDx: number,
                relDy: number,
                relSpeed: number,
                curRelLy: number
              ): boolean => {
                if (!visible) {
                  track.extStreak = 0;
                  return false;
                }

                const deltaReach = curReach - prevReach;
                const deltaElbow = curElbow - prevElbow;
                const deltaFaceRatio = curFaceRatio - prevFaceRatio;

                // Re-arm once the hand retracts back toward guard/chamber
                if (curReach < 0.72 || curElbow < 114 || curFaceRatio < 0.54) {
                  track.armed = true;
                  // Keep chamber baseline fresh so gradual posture drift doesn't create fake gains
                  track.minReach = Math.min(curReach, track.minReach + 0.01);
                  track.minElbow = Math.min(curElbow, track.minElbow + 0.8);
                  track.minFaceRatio = Math.min(curFaceRatio, track.minFaceRatio + 0.01);
                } else if (!track.armed && now - track.disarmedAt > 1200 && curReach < 0.78) {
                  track.armed = true;
                  track.minReach = curReach;
                  track.minElbow = curElbow;
                  track.minFaceRatio = curFaceRatio;
                }

                // Update consecutive outward-extension streak (blocks 1-frame occlusion glitches!)
                const activelyExtending =
                  (deltaReach > 0.025 || deltaElbow > 6) &&
                  deltaFaceRatio > 0.018 &&
                  curReach >= 0.70 &&
                  curElbow >= 106;
                if (activelyExtending) {
                  track.extStreak = Math.min(6, track.extStreak + 1);
                } else if (deltaReach < -0.015 || curReach < 0.68 || curFaceRatio < 0.52) {
                  track.extStreak = 0;
                }

                // HARD GUARD-POCKET REJECTION:
                // Never count a punch if the hand is still folded or near the face (High Guard!)
                const minRequiredReach = headMovingFast ? 0.84 : 0.78;
                const minRequiredElbow = headMovingFast ? 132 : 120;
                const minRequiredFaceRatio = headMovingFast ? 0.68 : 0.60;

                // Allow slightly bent elbow (~112°) ONLY for genuine wide hooks/uppercuts clearly away from face
                const isWideHookOrUppercut =
                  !headMovingFast &&
                  curReach >= 0.75 &&
                  curElbow >= 112 &&
                  curFaceRatio >= 0.63 &&
                  (Math.abs(relDx) > 0.24 || relDy < -0.22);

                const armTrulyExtended =
                  (curReach >= minRequiredReach &&
                    curElbow >= minRequiredElbow &&
                    curFaceRatio >= minRequiredFaceRatio) ||
                  isWideHookOrUppercut;

                if (!armTrulyExtended) return false;

                // Reject relaxed arms simply dropping downward to the waist
                const droppingToWaist = curRelLy > 0.56 && relDy > 0.06 && Math.abs(relDx) < 0.16;
                if (droppingToWaist) return false;

                // Must start from a chambered/guard posture and travel a real extension stroke
                const reachGain = curReach - track.minReach;
                const elbowGain = curElbow - track.minElbow;
                const faceGain = curFaceRatio - track.minFaceRatio;

                const realStrokeFromChamber =
                  track.armed &&
                  reachGain >= (headMovingFast ? 0.18 : 0.14) &&
                  elbowGain >= (headMovingFast ? 28 : 22) &&
                  faceGain >= (headMovingFast ? 0.18 : 0.14);

                if (!realStrokeFromChamber) return false;

                // Must be actively moving outward & separating from face (NOT moving with the face!)
                const outwardSnap =
                  (deltaReach > 0.032 || deltaElbow > 9) &&
                  deltaFaceRatio > (headMovingFast ? 0.048 : 0.028) &&
                  relSpeed > (headMovingFast ? 0.44 : 0.34);

                if (!outwardSnap) return false;

                // Require 2-frame extension confirmation, or unmistakable full-extension straight snap
                // when head is steady (handles fast punches on lower-FPS phones)
                const fullSnapSingleFrame =
                  !headMovingFast &&
                  curReach >= 0.87 &&
                  curElbow >= 142 &&
                  curFaceRatio >= 0.72 &&
                  reachGain >= 0.20 &&
                  elbowGain >= 32 &&
                  faceGain >= 0.20;

                if (track.extStreak < 2 && !fullSnapSingleFrame) return false;

                return now - track.lastPunchAt > 440;
              };

              const lQualified = evaluateArmPunch(
                lTrack,
                lVisible,
                curPose.lReach,
                p.lReach,
                curPose.lElbowDeg,
                p.lElbowDeg,
                curPose.lFaceRatio,
                p.lFaceRatio,
                lRelDx,
                lRelDy,
                lRelSpeed,
                curPose.relLy
              );

              const rQualified = evaluateArmPunch(
                rTrack,
                rVisible,
                curPose.rReach,
                p.rReach,
                curPose.rElbowDeg,
                p.rElbowDeg,
                curPose.rFaceRatio,
                p.rFaceRatio,
                rRelDx,
                rRelDy,
                rRelSpeed,
                curPose.relRy
              );

              // Snappy alternating 1-2 combos (240ms across opposite hands), stricter same-hand gate
              const minGlobalGap = (side: 'left' | 'right') =>
                lastImpulseSideRef.current === side ? 440 : 240;

              if (
                lQualified &&
                now - lastImpulseRef.current > minGlobalGap('left') &&
                (!rQualified || lRelSpeed >= rRelSpeed * 1.08)
              ) {
                impulseSide = 'left';
                detectedType = classifyPunch(lRelDx, lRelDy, lRelDz, lWrist.y, lElbow.y);
                lastImpulseRef.current = now;
                lastImpulseSideRef.current = 'left';
                lTrack.lastPunchAt = now;
                lTrack.armed = false;
                lTrack.disarmedAt = now;
                lTrack.extStreak = 0;
                optionsRef.current.onPunchImpulse?.('left', detectedType, lRelSpeed);
              } else if (
                rQualified &&
                now - lastImpulseRef.current > minGlobalGap('right') &&
                (!lQualified || rRelSpeed > lRelSpeed * 1.08)
              ) {
                impulseSide = 'right';
                detectedType = classifyPunch(rRelDx, rRelDy, rRelDz, rWrist.y, rElbow.y);
                lastImpulseRef.current = now;
                lastImpulseSideRef.current = 'right';
                rTrack.lastPunchAt = now;
                rTrack.armed = false;
                rTrack.disarmedAt = now;
                rTrack.extStreak = 0;
                optionsRef.current.onPunchImpulse?.('right', detectedType, rRelSpeed);
              }
            }
            prevPoseRef.current = curPose;

            const ov = overlayCanvasRef.current;
            if (ov) {
              const octx = ov.getContext('2d');
              if (octx) {
                octx.clearRect(0, 0, ov.width, ov.height);

                // Adaptive framing brackets: green for clean upper-body, sky for full-body, amber if too close
                const bracketColor =
                  framingMode === 'too_close'
                    ? 'rgba(245,158,11,0.85)'
                    : framingMode === 'full_body'
                    ? 'rgba(56,189,248,0.75)'
                    : 'rgba(16,185,129,0.8)';
                drawFramingBrackets(octx, ov.width, ov.height, bracketColor);

                const pt = (p: { x: number; y: number }) => ({
                  x: (1 - p.x) * ov.width,
                  y: p.y * ov.height,
                });

                const ls = pt(lShoulder);
                const rs = pt(rShoulder);
                const le = pt(lElbow);
                const re = pt(rElbow);
                const lw = pt(lWrist);
                const rw = pt(rWrist);

                octx.strokeStyle = guardStatus === 'low' ? '#EF4444' : '#38BDF8';
                octx.lineWidth = 2.2;
                octx.beginPath();
                octx.moveTo(ls.x, ls.y);
                octx.lineTo(rs.x, rs.y);
                octx.moveTo(ls.x, ls.y);
                octx.lineTo(le.x, le.y);
                octx.lineTo(lw.x, lw.y);
                octx.moveTo(rs.x, rs.y);
                octx.lineTo(re.x, re.y);
                octx.lineTo(rw.x, rw.y);
                octx.stroke();

                const bx = baselineRef.current.x * ov.width;
                const by = baselineRef.current.y * ov.height;
                octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.5)' : '#10B981';
                octx.lineWidth = 1.5;
                octx.beginPath();
                octx.ellipse(bx, by, 14, 18, 0, 0, Math.PI * 2);
                octx.stroke();

                octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
                octx.beginPath();
                octx.arc(fx * ov.width, fy * ov.height, 4.2, 0, Math.PI * 2);
                octx.fill();

                octx.fillStyle = '#EF4444';
                octx.beginPath();
                octx.arc(lw.x, lw.y, 3.8, 0, Math.PI * 2);
                octx.arc(rw.x, rw.y, 3.8, 0, Math.PI * 2);
                octx.fill();
              }
            }

            drawCompositeFrame(vid);

            setState((prevState) => ({
              ...prevState,
              engine: 'mediapipe',
              calibrated: prevState.calibrated || justAutoCalibrated,
              headZone: zone,
              guardStatus,
              fullBodyDetected,
              framingMode,
              motionEnergy,
              lastImpulseSide: impulseSide ?? prevState.lastImpulseSide,
              lastPunchType: detectedType ?? prevState.lastPunchType,
              lastImpulseTime: impulseSide ? now : prevState.lastImpulseTime,
            }));
            return;
          } else {
            setState((prevState) =>
              prevState.framingMode !== 'searching'
                ? { ...prevState, engine: 'mediapipe', framingMode: 'searching' }
                : prevState
            );
            return;
          }
        } catch {
          // Fall through cleanly to optical Kalman tracker
        }
      }

      // 2) Offline Fallback: Optical-Flow + Kalman Tracker (Tuned for Upper-Body Tight Rooms!)
      const off = offscreenRef.current;
      if (!off) return;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const w = off.width;
      const h = off.height;
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(vid, -w, 0, w, h);
      ctx.restore();

      const img = ctx.getImageData(0, 0, w, h).data;
      const prev = prevFrameRef.current;

      if (prev) {
        let sumX = 0;
        let sumY = 0;
        let sumW = 0;
        let leftEnergy = 0;
        let rightEnergy = 0;
        let headZoneEnergy = 0;
        let upperCenterMotion = 0;
        let totalEnergy = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const diff =
              Math.abs(img[idx] - prev[idx]) +
              Math.abs(img[idx + 1] - prev[idx + 1]) +
              Math.abs(img[idx + 2] - prev[idx + 2]);

            if (diff > 60) {
              const weight = diff / 255;
              totalEnergy += weight;
              if (y < h * 0.56) {
                sumX += (x / w) * weight;
                sumY += (y / h) * weight;
                sumW += weight;
              }
              // Wide head + high-guard exclusion zone so face/guard movement NEVER counts as a punch
              const inHeadAndGuardZone = y < h * 0.64 && x > w * 0.22 && x < w * 0.78;
              if (inHeadAndGuardZone) {
                headZoneEnergy += weight;
              } else if (y >= h * 0.24 && y < h * 0.94) {
                // Only far outer extended-arm lanes can trigger punches in offline optical fallback
                if (x <= w * 0.22) leftEnergy += weight;
                else if (x >= w * 0.78) rightEnergy += weight;
                else upperCenterMotion += weight;
              }
            }
          }
        }

        const normEnergy = Math.min(1, totalEnergy / 180);

        let fx = baselineRef.current.x;
        let fy = baselineRef.current.y;
        if (sumW > 7) {
          fx = kalmanX.current.update(sumX / sumW);
          fy = kalmanY.current.update(sumY / sumW);
        } else {
          fx = kalmanX.current.update(baselineRef.current.x);
          fy = kalmanY.current.update(baselineRef.current.y);
        }

        const dx = fx - baselineRef.current.x;
        const dy = fy - baselineRef.current.y;

        let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
        if (dy > 0.11) zone = 'duck';
        else if (dy < -0.09) zone = 'pull';
        else if (dx < -0.095) zone = 'left';
        else if (dx > 0.095) zone = 'right';

        if (zone !== lastZoneRef.current) {
          lastZoneRef.current = zone;
          optionsRef.current.onHeadZoneChange?.(zone);
        }

        // Strict outer-arm punch trigger: disabled while MediaPipe pose is still loading,
        // and strictly rejects head/guard movement inside the central box.
        let impulseSide: 'left' | 'right' | null = null;
        if (!loadingPoseRef.current && now - lastImpulseRef.current > 550 && totalEnergy < 240) {
          const leftClean =
            leftEnergy > 58 &&
            headZoneEnergy < 24 &&
            leftEnergy > rightEnergy * 1.9 &&
            leftEnergy > headZoneEnergy * 2.4 &&
            leftEnergy > upperCenterMotion * 2.0;
          const rightClean =
            rightEnergy > 58 &&
            headZoneEnergy < 24 &&
            rightEnergy > leftEnergy * 1.9 &&
            rightEnergy > headZoneEnergy * 2.4 &&
            rightEnergy > upperCenterMotion * 2.0;
          if (leftClean) {
            impulseSide = 'left';
            lastImpulseRef.current = now;
            lastImpulseSideRef.current = 'left';
            optionsRef.current.onPunchImpulse?.('left', 'straight', leftEnergy / 80);
          } else if (rightClean) {
            impulseSide = 'right';
            lastImpulseRef.current = now;
            lastImpulseSideRef.current = 'right';
            optionsRef.current.onPunchImpulse?.('right', 'straight', rightEnergy / 80);
          }
        }

        const guardStatus: 'high' | 'low' | 'unknown' =
          upperCenterMotion > 4 || normEnergy > 0.08 ? 'high' : 'unknown';

        const ov = overlayCanvasRef.current;
        if (ov) {
          const octx = ov.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, ov.width, ov.height);
            drawFramingBrackets(octx, ov.width, ov.height, 'rgba(16,185,129,0.75)');
            const bx = baselineRef.current.x * ov.width;
            const by = baselineRef.current.y * ov.height;
            octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.55)' : '#10B981';
            octx.lineWidth = 1.8;
            octx.beginPath();
            octx.ellipse(bx, by, 15, 20, 0, 0, Math.PI * 2);
            octx.stroke();

            octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
            octx.beginPath();
            octx.arc(fx * ov.width, fy * ov.height, 4.2, 0, Math.PI * 2);
            octx.fill();
          }
        }

        drawCompositeFrame(vid);

        setState((prevState) => ({
          ...prevState,
          calibrated: true,
          framingMode: 'upper_body',
          headZone: zone,
          guardStatus,
          motionEnergy: normEnergy,
          lastImpulseSide: impulseSide ?? prevState.lastImpulseSide,
          lastPunchType: impulseSide ? 'straight' : prevState.lastPunchType,
          lastImpulseTime: impulseSide ? now : prevState.lastImpulseTime,
        }));
      }

      prevFrameRef.current = new Uint8ClampedArray(img);
    };

    rafRef.current = requestAnimationFrame(processFrame);
    return () => cancelAnimationFrame(rafRef.current);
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
    startReplayRecording,
    stopReplayRecording,
    clearReplayClip,
  };
}
