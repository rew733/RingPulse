import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraTrackerState } from '../types/boxing';

class Kalman1D {
  private x = 0.5;
  private p = 1;
  private q = 0.04;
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
}

interface UseCameraTrackerOptions {
  onPunchImpulse?: (side: 'left' | 'right') => void;
  onHeadZoneChange?: (zone: 'center' | 'left' | 'right' | 'duck') => void;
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
  const baselineRef = useRef<{ x: number; y: number; luma: number }>({ x: 0.5, y: 0.32, luma: 0 });
  const lastZoneRef = useRef<'center' | 'left' | 'right' | 'duck'>('center');
  const lastImpulseRef = useRef<number>(0);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [state, setState] = useState<CameraTrackerState>({
    active: false,
    calibrated: false,
    error: null,
    headZone: 'center',
    guardStatus: 'unknown',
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
    setState((prev) => ({
      ...prev,
      active: false,
      calibrated: false,
      headZone: 'center',
      guardStatus: 'unknown',
      motionEnergy: 0,
    }));
  }, []);

  const calibrate = useCallback(() => {
    const curX = kalmanX.current.update(baselineRef.current.x);
    const curY = kalmanY.current.update(baselineRef.current.y);
    baselineRef.current = { x: curX, y: curY, luma: baselineRef.current.luma };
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
        video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      streamRef.current = stream;

      if (!offscreenRef.current) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 48;
        offscreenRef.current = c;
      }

      setState((prev) => ({ ...prev, active: true, error: null, calibrated: true }));
      kalmanX.current.reset(0.5);
      kalmanY.current.reset(0.32);
      baselineRef.current = { x: 0.5, y: 0.32, luma: 0 };
    } catch {
      setState((prev) => ({
        ...prev,
        active: false,
        error: 'تعذر الوصول إلى الكاميرا — يمكنك التدريب بلوحة المفاتيح أو اللمس.',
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

    const processFrame = () => {
      rafRef.current = requestAnimationFrame(processFrame);
      frameTick++;
      if (frameTick % 2 !== 0) return; // Process ~30Hz for low CPU

      const vid = videoRef.current;
      const off = offscreenRef.current;
      if (!vid || !off || vid.readyState < 2) return;

      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const w = off.width;
      const h = off.height;
      // Draw mirrored so user's real left = screen left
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

              // Upper 60% tracks head/torso movement
              if (y < h * 0.62) {
                sumX += (x / w) * weight;
                sumY += (y / h) * weight;
                sumW += weight;
              }
              // Mid-frame punch zones (left vs right)
              if (y > h * 0.25 && y < h * 0.85) {
                if (x < w * 0.45) leftEnergy += weight;
                else if (x > w * 0.55) rightEnergy += weight;
                else upperCenterMotion += weight;
              }
            }
          }
        }

        const normEnergy = Math.min(1, totalEnergy / 180);

        // Update Kalman head centroid if meaningful upper motion
        let fx = baselineRef.current.x;
        let fy = baselineRef.current.y;
        if (sumW > 8) {
          fx = kalmanX.current.update(sumX / sumW);
          fy = kalmanY.current.update(sumY / sumW);
        } else {
          // Gently decay back toward center when still
          fx = kalmanX.current.update(baselineRef.current.x);
          fy = kalmanY.current.update(baselineRef.current.y);
        }

        const dx = fx - baselineRef.current.x;
        const dy = fy - baselineRef.current.y;

        let zone: 'center' | 'left' | 'right' | 'duck' = 'center';
        if (dy > 0.11) zone = 'duck';
        else if (dx < -0.1) zone = 'left';
        else if (dx > 0.1) zone = 'right';

        if (zone !== lastZoneRef.current) {
          lastZoneRef.current = zone;
          optionsRef.current.onHeadZoneChange?.(zone);
        }

        // Detect rapid punch impulse with 360ms debounce
        const now = performance.now();
        let impulseSide: 'left' | 'right' | null = null;
        if (now - lastImpulseRef.current > 360) {
          if (leftEnergy > 28 && leftEnergy > rightEnergy * 1.25) {
            impulseSide = 'left';
            lastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('left');
          } else if (rightEnergy > 28 && rightEnergy > leftEnergy * 1.25) {
            impulseSide = 'right';
            lastImpulseRef.current = now;
            optionsRef.current.onPunchImpulse?.('right');
          }
        }

        const guardStatus: 'high' | 'low' | 'unknown' =
          upperCenterMotion > 4 || normEnergy > 0.08 ? 'high' : 'unknown';

        // Draw crisp tracking overlay on PiP canvas
        const ov = overlayCanvasRef.current;
        if (ov) {
          const octx = ov.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, ov.width, ov.height);
            // Reference head oval
            const bx = baselineRef.current.x * ov.width;
            const by = baselineRef.current.y * ov.height;
            octx.strokeStyle = zone === 'center' ? 'rgba(248,250,252,0.55)' : '#10B981';
            octx.lineWidth = 2;
            octx.beginPath();
            octx.ellipse(bx, by, 18, 24, 0, 0, Math.PI * 2);
            octx.stroke();

            // Live tracked head reticle
            const tx = fx * ov.width;
            const ty = fy * ov.height;
            octx.fillStyle = zone === 'center' ? '#F59E0B' : '#10B981';
            octx.beginPath();
            octx.arc(tx, ty, 5, 0, Math.PI * 2);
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
