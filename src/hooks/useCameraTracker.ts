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

type PoseLandmarkerInstance = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => {
    landmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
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

function elbowAngleDeg(
  s: { x: number; y: number },
  e: { x: number; y: number },
  w: { x: number; y: number }
): number {
  const v1x = s.x - e.x;
  const v1y = s.y - e.y;
  const v2x = w.x - e.x;
  const v2y = w.y - e.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 0.001 || m2 < 0.001) return 90;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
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
  const lastLeftPunchRef = useRef<number>(0);
  const lastRightPunchRef = useRef<number>(0);
  const guardLowSinceRef = useRef<number>(0);
  const lastGuardAlertRef = useRef<number>(0);

  const prevPoseRef = useRef<{
    // Shoulder-relative normalized wrist vectors (immune to head shake & torso bob!)
    relLx: number;
    relLy: number;
    relLz: number;
    relRx: number;
    relRy: number;
    relRz: number;
    lExt: number;
    rExt: number;
    lElbowDeg: number;
    rElbowDeg: number;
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
      guardLowSinceRef.current = 0;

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

            // Biomechanical shoulder-relative wrist tracking (ignores head shake & works in tight spaces!)
            const invSpan = 1 / Math.max(0.12, fSpan);
            const curPose = {
              relLx: ((1 - lWrist.x) - (1 - lShoulder.x)) * invSpan,
              relLy: (lWrist.y - lShoulder.y) * invSpan,
              relLz: (lWrist.z - lShoulder.z) * invSpan,
              relRx: ((1 - rWrist.x) - (1 - rShoulder.x)) * invSpan,
              relRy: (rWrist.y - rShoulder.y) * invSpan,
              relRz: (rWrist.z - rShoulder.z) * invSpan,
              lExt: Math.hypot(lWrist.x - lShoulder.x, lWrist.y - lShoulder.y) * invSpan,
              rExt: Math.hypot(rWrist.x - rShoulder.x, rWrist.y - rShoulder.y) * invSpan,
              lElbowDeg: elbowAngleDeg(lShoulder, lElbow, lWrist),
              rElbowDeg: elbowAngleDeg(rShoulder, rElbow, rWrist),
              noseX: fx,
              noseY: fy,
            };

            // In upper-body tight-space mode, wrists near frame bottom/sides have slightly lower visibility (~0.40)
            const wristVisGate = isUpperBodyMode ? 0.38 : 0.52;
            const lVisible =
              (lWrist.visibility ?? 0.8) >= wristVisGate && (lShoulder.visibility ?? 0.8) >= 0.45;
            const rVisible =
              (rWrist.visibility ?? 0.8) >= wristVisGate && (rShoulder.visibility ?? 0.8) >= 0.45;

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

              const lDeltaExt = curPose.lExt - p.lExt;
              const rDeltaExt = curPose.rExt - p.rExt;
              const lElbowOpen = curPose.lElbowDeg - p.lElbowDeg;
              const rElbowOpen = curPose.rElbowDeg - p.rElbowDeg;

              const noseVel = Math.hypot(curPose.noseX - p.noseX, curPose.noseY - p.noseY) * invSpan;

              // Forward Z-thrust is weighted stronger in upper-body close-up mode (punching toward camera!)
              const zWeight = isUpperBodyMode ? 1.15 : 0.9;
              const lRelSpeed = Math.hypot(lRelDx, lRelDy) + Math.max(0, -lRelDz) * zWeight;
              const rRelSpeed = Math.hypot(rRelDx, rRelDy) + Math.max(0, -rRelDz) * zWeight;

              motionEnergy = Math.min(1, (lRelSpeed + rRelSpeed) * 0.55);

              const extGate = isUpperBodyMode ? 0.15 : 0.17;
              const elbowGate = isUpperBodyMode ? 22 : 25;
              const zGate = isUpperBodyMode ? -0.26 : -0.3;
              const minRelSpeed = isUpperBodyMode ? 0.38 : 0.42;
              const minExtReach = isUpperBodyMode ? 0.86 : 0.94;
              const minElbowDeg = isUpperBodyMode ? 126 : 132;

              const lExtending =
                lDeltaExt > extGate ||
                lElbowOpen > elbowGate ||
                lRelDz < zGate ||
                (lRelDy < -0.28 && lDeltaExt > 0.08 && lElbow.y > lWrist.y);
              const rExtending =
                rDeltaExt > extGate ||
                rElbowOpen > elbowGate ||
                rRelDz < zGate ||
                (rRelDy < -0.28 && rDeltaExt > 0.08 && rElbow.y > rWrist.y);

              // Strict head-shake & body-sway rejection
              const lHeadDominated = noseVel > lRelSpeed * 0.72 && lDeltaExt < 0.2;
              const rHeadDominated = noseVel > rRelSpeed * 0.72 && rDeltaExt < 0.2;

              const lQualified =
                lVisible &&
                lExtending &&
                !lHeadDominated &&
                lRelSpeed > minRelSpeed &&
                (curPose.lExt > minExtReach || curPose.lElbowDeg > minElbowDeg || lRelDz < zGate) &&
                now - lastLeftPunchRef.current > 520;

              const rQualified =
                rVisible &&
                rExtending &&
                !rHeadDominated &&
                rRelSpeed > minRelSpeed &&
                (curPose.rExt > minExtReach || curPose.rElbowDeg > minElbowDeg || rRelDz < zGate) &&
                now - lastRightPunchRef.current > 520;

              if (now - lastImpulseRef.current > 380) {
                if (lQualified && (!rQualified || lRelSpeed >= rRelSpeed * 1.1)) {
                  impulseSide = 'left';
                  detectedType = classifyPunch(lRelDx, lRelDy, lRelDz, lWrist.y, lElbow.y);
                  lastImpulseRef.current = now;
                  lastLeftPunchRef.current = now;
                  optionsRef.current.onPunchImpulse?.('left', detectedType, lRelSpeed);
                } else if (rQualified && (!lQualified || rRelSpeed > lRelSpeed * 1.1)) {
                  impulseSide = 'right';
                  detectedType = classifyPunch(rRelDx, rRelDy, rRelDz, rWrist.y, rElbow.y);
                  lastImpulseRef.current = now;
                  lastRightPunchRef.current = now;
                  optionsRef.current.onPunchImpulse?.('right', detectedType, rRelSpeed);
                }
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
              // Isolate head oval so head shaking NEVER leaks into punch zones
              const inHeadOval = y < h * 0.42 && x > w * 0.28 && x < w * 0.72;
              if (inHeadOval) {
                headZoneEnergy += weight;
              } else if (y >= h * 0.32 && y < h * 0.96) {
                // Wider lower-frame arm reach zones for upper-body close framing
                if (x < w * 0.36) leftEnergy += weight;
                else if (x > w * 0.64) rightEnergy += weight;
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

        // Strict outer-arm punch trigger that rejects head shakes, walking, and lighting shifts
        let impulseSide: 'left' | 'right' | null = null;
        if (now - lastImpulseRef.current > 550 && totalEnergy < 260) {
          const leftClean =
            leftEnergy > 68 &&
            leftEnergy > rightEnergy * 1.65 &&
            leftEnergy > headZoneEnergy * 1.6;
          const rightClean =
            rightEnergy > 68 &&
            rightEnergy > leftEnergy * 1.65 &&
            rightEnergy > headZoneEnergy * 1.6;
          if (leftClean) {
            impulseSide = 'left';
            lastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('left', 'straight', leftEnergy / 80);
          } else if (rightClean) {
            impulseSide = 'right';
            lastImpulseRef.current = now;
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
