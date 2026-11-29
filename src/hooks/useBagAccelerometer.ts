import { useCallback, useEffect, useRef, useState } from 'react';

export interface BagSensorState {
  active: boolean;
  supported: boolean;
  error: string | null;
  lastForceG: number;
  peakForceG: number;
  strikes: number;
  strikesPerMin: number;
}

interface UseBagAccelerometerOptions {
  thresholdG?: number;
  onBagImpact?: (forceG: number) => void;
}

/**
 * PunchLab-style Smart Heavy Bag Accelerometer:
 * Attach phone to heavy bag strap or mount — detects impact G-force spikes without a camera!
 */
export function useBagAccelerometer(options: UseBagAccelerometerOptions = {}) {
  const thresholdG = options.thresholdG ?? 1.85;
  const onImpactRef = useRef(options.onBagImpact);
  onImpactRef.current = options.onBagImpact;

  const lastHitTimeRef = useRef<number>(0);
  const hitTimestampsRef = useRef<number[]>([]);
  const baselineMagRef = useRef<number>(9.81);

  const [state, setState] = useState<BagSensorState>({
    active: false,
    supported: typeof window !== 'undefined' && 'DeviceMotionEvent' in window,
    error: null,
    lastForceG: 0,
    peakForceG: 0,
    strikes: 0,
    strikesPerMin: 0,
  });

  const resetSensorStats = useCallback(() => {
    hitTimestampsRef.current = [];
    setState((prev) => ({
      ...prev,
      lastForceG: 0,
      peakForceG: 0,
      strikes: 0,
      strikesPerMin: 0,
    }));
  }, []);

  const stopSensor = useCallback(() => {
    setState((prev) => ({ ...prev, active: false }));
  }, []);

  const startSensor = useCallback(async () => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      setState((prev) => ({
        ...prev,
        active: false,
        supported: false,
        error: 'حساس الاهتزاز غير متاح على هذا الجهاز / Motion sensor unavailable',
      }));
      return;
    }

    try {
      const dm = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof dm.requestPermission === 'function') {
        const res = await dm.requestPermission();
        if (res !== 'granted') {
          setState((prev) => ({
            ...prev,
            active: false,
            error: 'لم يتم منح إذن حساس الحركة / Motion permission denied',
          }));
          return;
        }
      }
      hitTimestampsRef.current = [];
      setState((prev) => ({
        ...prev,
        active: true,
        error: null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        active: false,
        error: 'تعذر تفعيل حساس الحركة / Failed to start motion sensor',
      }));
    }
  }, []);

  useEffect(() => {
    if (!state.active) return;

    const handleMotion = (e: DeviceMotionEvent) => {
      const acc = e.acceleration;
      const accG = e.accelerationIncludingGravity;
      let linearG = 0;

      if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        const mag = Math.hypot(acc.x, acc.y, acc.z);
        linearG = mag / 9.81;
      } else if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
        const mag = Math.hypot(accG.x, accG.y, accG.z);
        // High-pass filter gravity baseline
        baselineMagRef.current = baselineMagRef.current * 0.9 + mag * 0.1;
        linearG = Math.abs(mag - baselineMagRef.current) / 9.81;
      } else {
        return;
      }

      const now = performance.now();
      if (linearG >= thresholdG && now - lastHitTimeRef.current > 210) {
        lastHitTimeRef.current = now;
        const clampedG = Number(Math.min(18, linearG).toFixed(1));

        // Keep rolling 60s window for SPM
        const cutoff = now - 60000;
        hitTimestampsRef.current.push(now);
        hitTimestampsRef.current = hitTimestampsRef.current.filter((t) => t >= cutoff);
        const spm = hitTimestampsRef.current.length;

        setState((prev) => ({
          ...prev,
          lastForceG: clampedG,
          peakForceG: Math.max(prev.peakForceG, clampedG),
          strikes: prev.strikes + 1,
          strikesPerMin: spm,
        }));

        onImpactRef.current?.(clampedG);
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [state.active, thresholdG]);

  return {
    bagSensor: state,
    startBagSensor: startSensor,
    stopBagSensor: stopSensor,
    resetBagSensorStats: resetSensorStats,
  };
}
