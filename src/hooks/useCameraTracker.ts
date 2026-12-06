import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraTrackerState, PunchClass } from '../types/boxing';
import {
  clearPersonalMotionModel,
  loadPersonalMotionModel,
  loadPoseModelTier,
  savePersonalMotionModel,
  savePoseModelTier,
  type PersonalMotionModel,
  type PoseModelTier,
} from '../engine/punchMotionModel';
import type {
  WorkerFrameResult,
  WorkerInMessage,
  WorkerOutMessage,
} from '../workers/poseTrackerWorker';

class OpticalKalman1D {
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

type VideoFrameCallbackHandle = number;
type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: DOMHighResTimeStamp) => void) => VideoFrameCallbackHandle;
  cancelVideoFrameCallback?: (handle: VideoFrameCallbackHandle) => void;
};

const WORKER_FRAME_W = 256;
const WORKER_FRAME_H = 192;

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

export function useCameraTracker(options: UseCameraTrackerOptions = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStopTimerRef = useRef<number>(0);

  const workerRef = useRef<Worker | null>(null);
  const workerBusyRef = useRef<boolean>(false);
  const workerBusySinceRef = useRef<number>(0);
  const workerReadyRef = useRef<boolean>(false);
  const workerFailedRef = useRef<boolean>(false);
  const bitmapResizeSupportedRef = useRef<boolean>(true);
  const latestWorkerResRef = useRef<WorkerFrameResult | null>(null);
  const lastCalProgressSyncRef = useRef<number>(0);

  // Offline optical-flow fallback state (only used if both MoveNet & MediaPipe fail in Worker)
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const rvfcHandleRef = useRef<number>(0);
  const opticalKalmanX = useRef(new OpticalKalman1D());
  const opticalKalmanY = useRef(new OpticalKalman1D());
  const opticalBaselineRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.34 });
  const opticalLastZoneRef = useRef<'center' | 'left' | 'right' | 'duck' | 'pull'>('center');
  const opticalLastImpulseRef = useRef<number>(0);
  const loadingPoseRef = useRef<boolean>(false);

  const initialTier = loadPoseModelTier();
  const initialPersonalModel = loadPersonalMotionModel();
  const poseTierRef = useRef<PoseModelTier>(initialTier);
  const personalModelRef = useRef<PersonalMotionModel | null>(initialPersonalModel);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Mirror of last committed React UI fields so we NEVER call setState on unchanged frames
  const uiMirrorRef = useRef<{
    engine: 'mediapipe' | 'optical';
    calibrated: boolean;
    headZone: 'center' | 'left' | 'right' | 'duck' | 'pull';
    guardStatus: 'high' | 'low' | 'unknown';
    fullBodyDetected: boolean;
    framingMode: CameraTrackerState['framingMode'];
    calibrationStep: CameraTrackerState['calibrationStep'];
  }>({
    engine: 'optical',
    calibrated: false,
    headZone: 'center',
    guardStatus: 'unknown',
    fullBodyDetected: false,
    framingMode: 'searching',
    calibrationStep: 'idle',
  });

  const [replayUrl, setReplayUrl] = useState<string | null>(null);

  const [state, setState] = useState<CameraTrackerState>({
    active: false,
    calibrated: false,
    loadingPose: false,
    engine: 'optical',
    poseModelTier: initialTier,
    personalModelActive: Boolean(initialPersonalModel),
    personalModelSeparation: initialPersonalModel?.separationScore ?? 0,
    calibrationStep: 'idle',
    calibrationProgress: 0,
    calibrationDetectedLeft: initialPersonalModel?.leftPunchCount ?? 0,
    calibrationDetectedRight: initialPersonalModel?.rightPunchCount ?? 0,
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

  const drawCompositeFrame = useCallback((vid: HTMLVideoElement | null) => {
    if (!vid || vid.readyState < 2) return;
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
  }, []);

  const drawWorkerOverlay = useCallback((res: WorkerFrameResult) => {
    const ov = overlayCanvasRef.current;
    if (!ov) return;
    const octx = ov.getContext('2d');
    if (!octx) return;

    const { framingMode, guardStatus, headZone: zone, fx, fy, skeleton } = res;
    const bx = res.bx * ov.width;
    const by = res.by * ov.height;

    octx.clearRect(0, 0, ov.width, ov.height);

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

    const ls = pt(skeleton.ls);
    const rs = pt(skeleton.rs);
    const le = pt(skeleton.le);
    const re = pt(skeleton.re);
    const lw = pt(skeleton.lw);
    const rw = pt(skeleton.rw);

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

    octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.5)' : '#10B981';
    octx.lineWidth = 1.5;
    octx.beginPath();
    octx.ellipse(bx, by, 14, 18, 0, 0, Math.PI * 2);
    octx.stroke();

    octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
    octx.beginPath();
    octx.arc(fx * ov.width, fy * ov.height, 4.2, 0, Math.PI * 2);
    octx.fill();

    // Wrist indicator dots: green = punch fired, blue = guard-locked, red = extended
    const lPunchFresh = res.now - res.lLastPunchAt < 240;
    const rPunchFresh = res.now - res.rLastPunchAt < 240;

    octx.fillStyle = lPunchFresh
      ? '#10B981'
      : res.lGuardLocked
      ? '#38BDF8'
      : '#EF4444';
    octx.beginPath();
    octx.arc(lw.x, lw.y, 4.2, 0, Math.PI * 2);
    octx.fill();

    octx.fillStyle = rPunchFresh
      ? '#10B981'
      : res.rGuardLocked
      ? '#38BDF8'
      : '#EF4444';
    octx.beginPath();
    octx.arc(rw.x, rw.y, 4.2, 0, Math.PI * 2);
    octx.fill();
  }, []);

  const postToWorker = useCallback((msg: WorkerInMessage, transfer?: Transferable[]) => {
    const worker = workerRef.current;
    if (!worker) return;
    if (transfer && transfer.length > 0) {
      worker.postMessage(msg, transfer);
    } else {
      worker.postMessage(msg);
    }
  }, []);

  const ensureWorker = useCallback(() => {
    if (workerRef.current || typeof Worker === 'undefined') return workerRef.current;
    try {
      const worker = new Worker(new URL('../workers/poseTrackerWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onerror = () => {
        workerBusyRef.current = false;
        workerReadyRef.current = false;
        workerFailedRef.current = true;
        loadingPoseRef.current = false;
        setState((prev) => ({
          ...prev,
          loadingPose: false,
          engine: 'optical',
        }));
      };

      worker.onmessage = (ev: MessageEvent<WorkerOutMessage>) => {
        const msg = ev.data;
        if (!msg) return;

        if (msg.type === 'model_status') {
          workerReadyRef.current = msg.ready;
          workerFailedRef.current = Boolean(msg.failed);
          loadingPoseRef.current = msg.loading;
          workerBusyRef.current = false;
          if (msg.ready) {
            poseTierRef.current = msg.resolvedTier;
            uiMirrorRef.current.engine = 'mediapipe';
          }
          setState((prev) => ({
            ...prev,
            loadingPose: prev.active ? msg.loading : false,
            poseModelTier: msg.resolvedTier,
            engine: msg.ready ? 'mediapipe' : 'optical',
          }));
          return;
        }

        if (msg.type === 'frame_empty') {
          workerBusyRef.current = false;
          if (uiMirrorRef.current.framingMode !== 'searching') {
            uiMirrorRef.current.framingMode = 'searching';
            setState((prev) => ({ ...prev, engine: 'mediapipe', framingMode: 'searching' }));
          }
          return;
        }

        if (msg.type !== 'frame_result') return;

        const res = msg;
        workerBusyRef.current = false;
        latestWorkerResRef.current = res;

        // Direct zero-React-overhead <canvas> skeleton render synced to this exact worker frame
        drawWorkerOverlay(res);
        drawCompositeFrame(videoRef.current);

        // Instant zero-lag callbacks straight from Web Worker
        if (res.headZoneChanged) {
          optionsRef.current.onHeadZoneChange?.(res.headZone);
        }
        if (res.guardDropAlert) {
          optionsRef.current.onGuardDropAlert?.();
        }
        if (res.punch && !res.punch.forReviewOnly) {
          optionsRef.current.onPunchImpulse?.(
            res.punch.side,
            res.punch.punchType,
            res.punch.velocity
          );
        }

        // Persist newly trained personal model if calibration just finished
        let modelJustTrained = false;
        if (res.trainedModel !== undefined) {
          modelJustTrained = true;
          if (res.trainedModel) {
            savePersonalMotionModel(res.trainedModel);
            personalModelRef.current = res.trainedModel;
          }
        }

        // EVENT-DRIVEN REACT UPDATES ONLY (0 React re-renders per idle frame -> silky 60 FPS 3D)
        const m = uiMirrorRef.current;
        const isCalibrating =
          res.calibrationStep === 'guard' ||
          res.calibrationStep === 'left_punch' ||
          res.calibrationStep === 'right_punch';
        const calProgressTick =
          isCalibrating && res.now - lastCalProgressSyncRef.current >= 95;

        const stateChanged =
          Boolean(res.punch) ||
          modelJustTrained ||
          res.justAutoCalibrated ||
          calProgressTick ||
          m.engine !== 'mediapipe' ||
          m.headZone !== res.headZone ||
          m.guardStatus !== res.guardStatus ||
          m.framingMode !== res.framingMode ||
          m.fullBodyDetected !== res.fullBodyDetected ||
          m.calibrationStep !== res.calibrationStep;

        if (!stateChanged) return;

        if (calProgressTick) {
          lastCalProgressSyncRef.current = res.now;
        }
        m.engine = 'mediapipe';
        if (res.justAutoCalibrated) m.calibrated = true;
        m.headZone = res.headZone;
        m.guardStatus = res.guardStatus;
        m.framingMode = res.framingMode;
        m.fullBodyDetected = res.fullBodyDetected;
        m.calibrationStep = res.calibrationStep;

        setState((prev) => ({
          ...prev,
          engine: 'mediapipe',
          calibrated: prev.calibrated || res.justAutoCalibrated,
          headZone: res.headZone,
          guardStatus: res.guardStatus,
          fullBodyDetected: res.fullBodyDetected,
          framingMode: res.framingMode,
          motionEnergy: res.motionEnergy,
          calibrationStep: res.calibrationStep,
          calibrationProgress: res.calibrationProgress,
          ...(res.punch
            ? {
                lastImpulseSide: res.punch.side,
                lastPunchType: res.punch.punchType,
                lastImpulseTime: res.now,
              }
            : {}),
          ...(res.trainedModel
            ? {
                personalModelActive: true,
                personalModelSeparation: res.trainedModel.separationScore,
                calibrationDetectedLeft: res.trainedModel.leftPunchCount,
                calibrationDetectedRight: res.trainedModel.rightPunchCount,
              }
            : {}),
        }));
      };

      worker.postMessage({
        type: 'set_model',
        model: personalModelRef.current,
      } satisfies WorkerInMessage);
      workerRef.current = worker;
      return worker;
    } catch {
      workerFailedRef.current = true;
      return null;
    }
  }, [drawCompositeFrame, drawWorkerOverlay]);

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
    prevFrameRef.current = null;
    latestWorkerResRef.current = null;
    workerBusyRef.current = false;
    loadingPoseRef.current = false;
    postToWorker({ type: 'reset' });
    uiMirrorRef.current = {
      engine: 'optical',
      calibrated: false,
      headZone: 'center',
      guardStatus: 'unknown',
      fullBodyDetected: false,
      framingMode: 'searching',
      calibrationStep: 'idle',
    };
    setState((prev) => ({
      ...prev,
      active: false,
      calibrated: false,
      loadingPose: false,
      calibrationStep: 'idle',
      calibrationProgress: 0,
      headZone: 'center',
      guardStatus: 'unknown',
      fullBodyDetected: false,
      framingMode: 'searching',
      motionEnergy: 0,
      isRecordingReplay: false,
    }));
  }, [postToWorker, stopReplayRecording]);

  const calibrate = useCallback(() => {
    opticalBaselineRef.current = {
      x: opticalKalmanX.current.value(),
      y: opticalKalmanY.current.value(),
    };
    opticalLastZoneRef.current = 'center';
    postToWorker({ type: 'calibrate_head' });
    uiMirrorRef.current.calibrated = true;
    uiMirrorRef.current.headZone = 'center';
    setState((prev) => ({ ...prev, calibrated: true, headZone: 'center' }));
  }, [postToWorker]);

  const setPoseModelTier = useCallback(
    (tier: PoseModelTier) => {
      poseTierRef.current = tier;
      savePoseModelTier(tier);
      workerFailedRef.current = false;
      workerBusyRef.current = false;
      setState((prev) => ({
        ...prev,
        poseModelTier: tier,
        loadingPose: prev.active,
      }));
      if (workerRef.current) {
        loadingPoseRef.current = true;
        postToWorker({ type: 'set_tier', tier });
      }
    },
    [postToWorker]
  );

  const startPersonalCalibration = useCallback(() => {
    ensureWorker();
    lastCalProgressSyncRef.current = 0;
    postToWorker({ type: 'start_calibration', now: performance.now() });
    uiMirrorRef.current.calibrationStep = 'guard';
    setState((prev) => ({
      ...prev,
      calibrationStep: 'guard',
      calibrationProgress: 0,
    }));
  }, [ensureWorker, postToWorker]);

  const cancelPersonalCalibration = useCallback(() => {
    postToWorker({ type: 'cancel_calibration' });
    uiMirrorRef.current.calibrationStep = 'idle';
    setState((prev) => ({
      ...prev,
      calibrationStep: 'idle',
      calibrationProgress: 0,
    }));
  }, [postToWorker]);

  const finishCalibrationReview = useCallback(() => {
    postToWorker({ type: 'finish_review' });
    uiMirrorRef.current.calibrationStep = 'idle';
    setState((prev) => ({
      ...prev,
      calibrationStep: 'idle',
      calibrationProgress: 0,
    }));
  }, [postToWorker]);

  const clearPersonalModel = useCallback(() => {
    clearPersonalMotionModel();
    personalModelRef.current = null;
    postToWorker({ type: 'set_model', model: null });
    setState((prev) => ({
      ...prev,
      personalModelActive: false,
      personalModelSeparation: 0,
      calibrationDetectedLeft: 0,
      calibrationDetectedRight: 0,
    }));
  }, [postToWorker]);

  const startCamera = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setState((prev) => ({
        ...prev,
        error: 'الكاميرا غير مدعومة في هذا المتصفح / Camera unavailable',
      }));
      return;
    }

    try {
      const activeTier = poseTierRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: activeTier === 'full' ? 420 : 320 },
          height: { ideal: activeTier === 'full' ? 315 : 240 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;

      if (!offscreenRef.current) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 48;
        offscreenRef.current = c;
      }
      if (!captureCanvasRef.current) {
        const c = document.createElement('canvas');
        c.width = WORKER_FRAME_W;
        c.height = WORKER_FRAME_H;
        captureCanvasRef.current = c;
      }

      const worker = ensureWorker();
      workerBusyRef.current = false;
      workerFailedRef.current = !worker;

      if (worker) {
        postToWorker({ type: 'reset' });
        postToWorker({ type: 'set_model', model: personalModelRef.current });
        loadingPoseRef.current = !workerReadyRef.current;
        postToWorker({ type: 'set_tier', tier: activeTier });
      } else {
        loadingPoseRef.current = false;
      }

      opticalKalmanX.current.reset(0.5);
      opticalKalmanY.current.reset(0.34);
      opticalBaselineRef.current = { x: 0.5, y: 0.34 };
      opticalLastZoneRef.current = 'center';
      latestWorkerResRef.current = null;

      uiMirrorRef.current = {
        engine: workerReadyRef.current ? 'mediapipe' : 'optical',
        calibrated: false,
        headZone: 'center',
        guardStatus: 'unknown',
        fullBodyDetected: false,
        framingMode: 'searching',
        calibrationStep: 'idle',
      };

      setState((prev) => ({
        ...prev,
        active: true,
        calibrated: false,
        loadingPose: Boolean(worker && !workerReadyRef.current),
        engine: workerReadyRef.current ? 'mediapipe' : 'optical',
        poseModelTier: activeTier,
        framingMode: 'searching',
        error: null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        active: false,
        loadingPose: false,
        error: 'تعذر الوصول إلى الكاميرا — يمكنك التدريب باللمس أو الأزرار.',
      }));
    }
  }, [ensureWorker, postToWorker]);

  useEffect(() => {
    if (!state.active) return;

    const video = videoRef.current as VideoWithRVFC | null;
    if (video && streamRef.current && video.srcObject !== streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }

    let cancelled = false;
    let frameTick = 0;
    let lastVideoTime = -1;

    const captureZeroCopyBitmap = async (vid: HTMLVideoElement): Promise<ImageBitmap | null> => {
      if (typeof createImageBitmap !== 'function') return null;

      if (bitmapResizeSupportedRef.current) {
        try {
          return await createImageBitmap(vid, {
            resizeWidth: WORKER_FRAME_W,
            resizeHeight: WORKER_FRAME_H,
            resizeQuality: 'low',
          });
        } catch {
          bitmapResizeSupportedRef.current = false;
        }
      }

      const cap = captureCanvasRef.current;
      if (!cap) return null;
      const cctx = cap.getContext('2d');
      if (!cctx) return null;
      cctx.drawImage(vid, 0, 0, WORKER_FRAME_W, WORKER_FRAME_H);
      return await createImageBitmap(cap);
    };

    const runOpticalFallback = (vid: HTMLVideoElement, now: number) => {
      if (frameTick % 2 !== 0) return;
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
              const inHeadAndGuardZone = y < h * 0.64 && x > w * 0.22 && x < w * 0.78;
              if (inHeadAndGuardZone) {
                headZoneEnergy += weight;
              } else if (y >= h * 0.24 && y < h * 0.94) {
                if (x <= w * 0.22) leftEnergy += weight;
                else if (x >= w * 0.78) rightEnergy += weight;
                else upperCenterMotion += weight;
              }
            }
          }
        }

        let fx = opticalBaselineRef.current.x;
        let fy = opticalBaselineRef.current.y;
        if (sumW > 7) {
          fx = opticalKalmanX.current.update(sumX / sumW);
          fy = opticalKalmanY.current.update(sumY / sumW);
        } else {
          fx = opticalKalmanX.current.update(opticalBaselineRef.current.x);
          fy = opticalKalmanY.current.update(opticalBaselineRef.current.y);
        }

        const dx = fx - opticalBaselineRef.current.x;
        const dy = fy - opticalBaselineRef.current.y;

        let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
        if (dy > 0.11) zone = 'duck';
        else if (dy < -0.09) zone = 'pull';
        else if (dx < -0.095) zone = 'left';
        else if (dx > 0.095) zone = 'right';

        if (zone !== opticalLastZoneRef.current) {
          opticalLastZoneRef.current = zone;
          optionsRef.current.onHeadZoneChange?.(zone);
        }

        let impulseSide: 'left' | 'right' | null = null;
        if (
          !loadingPoseRef.current &&
          now - opticalLastImpulseRef.current > 550 &&
          totalEnergy < 240
        ) {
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
            opticalLastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('left', 'straight', leftEnergy / 80);
          } else if (rightClean) {
            impulseSide = 'right';
            opticalLastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('right', 'straight', rightEnergy / 80);
          }
        }

        const ov = overlayCanvasRef.current;
        if (ov) {
          const octx = ov.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, ov.width, ov.height);
            drawFramingBrackets(octx, ov.width, ov.height, 'rgba(16,185,129,0.75)');
            const bx = opticalBaselineRef.current.x * ov.width;
            const by = opticalBaselineRef.current.y * ov.height;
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

        const m = uiMirrorRef.current;
        if (impulseSide || m.headZone !== zone || m.framingMode !== 'upper_body') {
          m.headZone = zone;
          m.framingMode = 'upper_body';
          m.calibrated = true;
          setState((prevState) => ({
            ...prevState,
            calibrated: true,
            framingMode: 'upper_body',
            headZone: zone,
            ...(impulseSide
              ? {
                  lastImpulseSide: impulseSide,
                  lastPunchType: 'straight',
                  lastImpulseTime: now,
                }
              : {}),
          }));
        }
      }

      prevFrameRef.current = new Uint8ClampedArray(img);
    };

    const handleNewFrame = (isFromRVFC: boolean) => {
      if (cancelled) return;
      frameTick++;

      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return;

      const now = performance.now();

      // 1) True Off-Main-Thread Worker Inference (MoveNet Lightning or MediaPipe PoseLandmarker)
      if (workerRef.current && workerReadyRef.current && !workerFailedRef.current) {
        // When using rAF fallback, avoid re-sending duplicate video frames
        if (!isFromRVFC) {
          if (vid.currentTime === lastVideoTime) return;
          lastVideoTime = vid.currentTime;
        }

        // Strict Drop-Frame Backpressure: NEVER queue stale frames behind an active inference!
        if (workerBusyRef.current && now - workerBusySinceRef.current < 800) {
          return;
        }

        workerBusyRef.current = true;
        workerBusySinceRef.current = now;

        const aspect =
          vid.videoHeight > 0 && vid.videoWidth > 0 ? vid.videoHeight / vid.videoWidth : 0.75;

        captureZeroCopyBitmap(vid)
          .then((bitmap) => {
            if (!bitmap) {
              workerBusyRef.current = false;
              return;
            }
            if (cancelled || !workerRef.current) {
              bitmap.close();
              workerBusyRef.current = false;
              return;
            }
            try {
              workerRef.current.postMessage(
                {
                  type: 'video_frame',
                  bitmap,
                  now,
                  aspect,
                } satisfies WorkerInMessage,
                [bitmap]
              );
            } catch {
              bitmap.close();
              workerBusyRef.current = false;
            }
          })
          .catch(() => {
            workerBusyRef.current = false;
          });
        return;
      }

      // 2) Offline Fallback: Optical-Flow + Kalman Tracker (only if worker models failed)
      if (workerFailedRef.current) {
        runOpticalFallback(vid, now);
      }
    };

    // Prefer exact camera-frame sync via requestVideoFrameCallback; fallback to rAF
    const canUseRVFC = Boolean(video && typeof video.requestVideoFrameCallback === 'function');

    if (canUseRVFC && video && video.requestVideoFrameCallback) {
      const onVideoFrame = () => {
        if (cancelled) return;
        handleNewFrame(true);
        if (!cancelled && video.requestVideoFrameCallback) {
          rvfcHandleRef.current = video.requestVideoFrameCallback(onVideoFrame);
        }
      };
      rvfcHandleRef.current = video.requestVideoFrameCallback(onVideoFrame);
    } else {
      const onRaf = () => {
        if (cancelled) return;
        rafRef.current = requestAnimationFrame(onRaf);
        handleNewFrame(false);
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
  }, [state.active, drawCompositeFrame]);

  useEffect(() => {
    return () => {
      clearTimeout(recordStopTimerRef.current);
      cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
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
    setPoseModelTier,
    startPersonalCalibration,
    cancelPersonalCalibration,
    finishCalibrationReview,
    clearPersonalModel,
    startReplayRecording,
    stopReplayRecording,
    clearReplayClip,
  };
}
