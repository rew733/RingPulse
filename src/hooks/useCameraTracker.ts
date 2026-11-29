import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraTrackerState } from '../types/boxing';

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
  onPunchImpulse?: (side: 'left' | 'right') => void;
  onHeadZoneChange?: (zone: 'center' | 'left' | 'right' | 'duck' | 'pull') => void;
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

export function useCameraTracker(options: UseCameraTrackerOptions = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const kalmanX = useRef(new Kalman1D());
  const kalmanY = useRef(new Kalman1D());
  const kalmanSpan = useRef(new Kalman1D());

  const baselineRef = useRef<{ x: number; y: number; shoulderSpan: number }>({
    x: 0.5,
    y: 0.34,
    shoulderSpan: 0.24,
  });
  const lastZoneRef = useRef<'center' | 'left' | 'right' | 'duck' | 'pull'>('center');
  const lastImpulseRef = useRef<number>(0);
  const prevWristsRef = useRef<{ lx: number; ly: number; lz: number; rx: number; ry: number; rz: number } | null>(
    null
  );
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [state, setState] = useState<CameraTrackerState>({
    active: false,
    calibrated: false,
    loadingPose: false,
    engine: 'optical',
    error: null,
    headZone: 'center',
    guardStatus: 'unknown',
    fullBodyDetected: false,
    lastImpulseSide: null,
    lastImpulseTime: 0,
    motionEnergy: 0,
  });

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    prevFrameRef.current = null;
    prevWristsRef.current = null;
    setState((prev) => ({
      ...prev,
      active: false,
      calibrated: false,
      loadingPose: false,
      headZone: 'center',
      guardStatus: 'unknown',
      fullBodyDetected: false,
      motionEnergy: 0,
    }));
  }, []);

  const calibrate = useCallback(() => {
    baselineRef.current = {
      x: kalmanX.current.value(),
      y: kalmanY.current.value(),
      shoulderSpan: Math.max(0.12, kalmanSpan.current.value()),
    };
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
      kalmanSpan.current.reset(0.24);
      baselineRef.current = { x: 0.5, y: 0.34, shoulderSpan: 0.24 };
      prevWristsRef.current = null;

      setState((prev) => ({
        ...prev,
        active: true,
        calibrated: true,
        loadingPose: !sharedPoseLandmarker,
        engine: sharedPoseLandmarker ? 'mediapipe' : 'optical',
        error: null,
      }));

      // Load MediaPipe Pose asynchronously without blocking camera start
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

    const processFrame = () => {
      rafRef.current = requestAnimationFrame(processFrame);
      frameTick++;
      if (frameTick % 2 !== 0) return; // ~30Hz for battery & smooth UI

      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return;

      const now = performance.now();

      // 1) Preferred path: MediaPipe PoseLandmarker + 1D Kalman filters
      if (sharedPoseLandmarker && vid.currentTime !== lastVideoTime) {
        lastVideoTime = vid.currentTime;
        try {
          const result = sharedPoseLandmarker.detectForVideo(vid, now);
          const lm = result.landmarks?.[0];
          if (lm && lm.length >= 25) {
            const nose = lm[0];
            const lShoulder = lm[11];
            const rShoulder = lm[12];
            const lElbow = lm[13];
            const rElbow = lm[14];
            const lWrist = lm[15];
            const rWrist = lm[16];
            const lHip = lm[23];
            const rHip = lm[24];

            // Mirror X so user's real left = left on screen
            const noseX = 1 - nose.x;
            const noseY = nose.y;
            const shoulderSpan = Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y);

            const fx = kalmanX.current.update(noseX);
            const fy = kalmanY.current.update(noseY);
            const fSpan = kalmanSpan.current.update(Math.max(0.08, shoulderSpan));

            const dx = fx - baselineRef.current.x;
            const dy = fy - baselineRef.current.y;
            const spanRatio = fSpan / Math.max(0.1, baselineRef.current.shoulderSpan);

            let zone: 'center' | 'left' | 'right' | 'duck' | 'pull' = 'center';
            if (dy > 0.085) zone = 'duck';
            else if (spanRatio < 0.84 && dy < 0.04) zone = 'pull';
            else if (dx < -0.075) zone = 'left';
            else if (dx > 0.075) zone = 'right';

            if (zone !== lastZoneRef.current) {
              lastZoneRef.current = zone;
              optionsRef.current.onHeadZoneChange?.(zone);
            }

            // Guard detection: hands near chin/shoulders vs dropped
            const shoulderY = (lShoulder.y + rShoulder.y) * 0.5;
            const wristsUp = lWrist.y < shoulderY + 0.14 || rWrist.y < shoulderY + 0.14;
            const guardStatus: 'high' | 'low' | 'unknown' = wristsUp ? 'high' : 'low';

            // Full body / upper-lower visibility check
            const fullBodyDetected =
              (lHip.visibility ?? 0.5) > 0.35 && (rHip.visibility ?? 0.5) > 0.35;

            // Punch impulse detection via wrist forward Z-thrust & speed (mirrored left/right)
            const curW = {
              lx: 1 - lWrist.x,
              ly: lWrist.y,
              lz: lWrist.z,
              rx: 1 - rWrist.x,
              ry: rWrist.y,
              rz: rWrist.z,
            };

            let impulseSide: 'left' | 'right' | null = null;
            let motionEnergy = 0.12;

            if (prevWristsRef.current) {
              const p = prevWristsRef.current;
              const lSpeed = Math.hypot(curW.lx - p.lx, curW.ly - p.ly) + Math.max(0, p.lz - curW.lz) * 1.4;
              const rSpeed = Math.hypot(curW.rx - p.rx, curW.ry - p.ry) + Math.max(0, p.rz - curW.rz) * 1.4;
              motionEnergy = Math.min(1, (lSpeed + rSpeed) * 2.2);

              // Also check extension ratio (wrist far from shoulder)
              const lExt = Math.hypot(lWrist.x - lShoulder.x, lWrist.y - lShoulder.y) / Math.max(0.1, fSpan);
              const rExt = Math.hypot(rWrist.x - rShoulder.x, rWrist.y - rShoulder.y) / Math.max(0.1, fSpan);

              if (now - lastImpulseRef.current > 330) {
                const leftPunchScore = lSpeed + (lExt > 1.05 ? 0.08 : 0);
                const rightPunchScore = rSpeed + (rExt > 1.05 ? 0.08 : 0);
                if (leftPunchScore > 0.15 && leftPunchScore >= rightPunchScore * 1.15) {
                  // Remember mirrored: user's anatomical right wrist is on screen-left? Wait:
                  // MediaPipe lWrist is user's LEFT arm; on mirrored feed user's left arm moves on left side!
                  impulseSide = 'left';
                  lastImpulseRef.current = now;
                  optionsRef.current.onPunchImpulse?.('left');
                } else if (rightPunchScore > 0.15 && rightPunchScore > leftPunchScore * 1.15) {
                  impulseSide = 'right';
                  lastImpulseRef.current = now;
                  optionsRef.current.onPunchImpulse?.('right');
                }
              }
            }
            prevWristsRef.current = curW;

            // Draw clean skeleton + head reticle on PiP canvas
            const ov = overlayCanvasRef.current;
            if (ov) {
              const octx = ov.getContext('2d');
              if (octx) {
                octx.clearRect(0, 0, ov.width, ov.height);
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

                octx.strokeStyle = guardStatus === 'high' ? '#38BDF8' : '#F59E0B';
                octx.lineWidth = 2;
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

                // Baseline reference oval
                const bx = baselineRef.current.x * ov.width;
                const by = baselineRef.current.y * ov.height;
                octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.55)' : '#10B981';
                octx.lineWidth = 1.6;
                octx.beginPath();
                octx.ellipse(bx, by, 15, 20, 0, 0, Math.PI * 2);
                octx.stroke();

                // Live nose reticle
                octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
                octx.beginPath();
                octx.arc(fx * ov.width, fy * ov.height, 4.5, 0, Math.PI * 2);
                octx.fill();

                // Glowing wrist dots
                octx.fillStyle = '#EF4444';
                octx.beginPath();
                octx.arc(lw.x, lw.y, 4, 0, Math.PI * 2);
                octx.arc(rw.x, rw.y, 4, 0, Math.PI * 2);
                octx.fill();
              }
            }

            setState((prevState) => ({
              ...prevState,
              engine: 'mediapipe',
              headZone: zone,
              guardStatus,
              fullBodyDetected,
              motionEnergy,
              lastImpulseSide: impulseSide ?? prevState.lastImpulseSide,
              lastImpulseTime: impulseSide ? now : prevState.lastImpulseTime,
            }));
            return;
          }
        } catch {
          // Fall through cleanly to optical Kalman tracker
        }
      }

      // 2) Offline Fallback: Optical-Flow + Kalman Tracker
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
        let upperCenterMotion = 0;
        let totalEnergy = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const diff =
              Math.abs(img[idx] - prev[idx]) +
              Math.abs(img[idx + 1] - prev[idx + 1]) +
              Math.abs(img[idx + 2] - prev[idx + 2]);

            if (diff > 54) {
              const weight = diff / 255;
              totalEnergy += weight;
              if (y < h * 0.62) {
                sumX += (x / w) * weight;
                sumY += (y / h) * weight;
                sumW += weight;
              }
              if (y > h * 0.24 && y < h * 0.86) {
                if (x < w * 0.45) leftEnergy += weight;
                else if (x > w * 0.55) rightEnergy += weight;
                else upperCenterMotion += weight;
              }
            }
          }
        }

        const normEnergy = Math.min(1, totalEnergy / 170);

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

        let impulseSide: 'left' | 'right' | null = null;
        if (now - lastImpulseRef.current > 350) {
          if (leftEnergy > 26 && leftEnergy > rightEnergy * 1.2) {
            impulseSide = 'left';
            lastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('left');
          } else if (rightEnergy > 26 && rightEnergy > leftEnergy * 1.2) {
            impulseSide = 'right';
            lastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('right');
          }
        }

        const guardStatus: 'high' | 'low' | 'unknown' =
          upperCenterMotion > 4 || normEnergy > 0.08 ? 'high' : 'unknown';

        const ov = overlayCanvasRef.current;
        if (ov) {
          const octx = ov.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, ov.width, ov.height);
            const bx = baselineRef.current.x * ov.width;
            const by = baselineRef.current.y * ov.height;
            octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.55)' : '#10B981';
            octx.lineWidth = 2;
            octx.beginPath();
            octx.ellipse(bx, by, 16, 22, 0, 0, Math.PI * 2);
            octx.stroke();

            octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
            octx.beginPath();
            octx.arc(fx * ov.width, fy * ov.height, 4.5, 0, Math.PI * 2);
            octx.fill();
          }
        }

        setState((prevState) => ({
          ...prevState,
          headZone: zone,
          guardStatus,
          motionEnergy: normEnergy,
          lastImpulseSide: impulseSide ?? prevState.lastImpulseSide,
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
    startCamera,
    stopCamera,
    calibrate,
  };
}
