import { useCallback, useEffect, useRef, useState } from 'react';

export type MicPunchSensitivity = 'low' | 'balanced' | 'high';

export interface MicPunchCounterState {
  active: boolean;
  supported: boolean;
  calibrating: boolean;
  error: string | null;
  sensitivity: MicPunchSensitivity;
  roundGoal: number;
  strikes: number;
  roundStrikes: number;
  strikesPerMin: number;
  lastPower: number;
  avgPower: number;
  peakPower: number;
  liveLevel: number;
  goalReached: boolean;
}

interface UseMicPunchCounterOptions {
  onMicImpact?: (powerPct: number, goalJustReached: boolean) => void;
}

const SENSITIVITY_STORAGE_KEY = 'ringpulse_mic_sensitivity_v1';
const GOAL_STORAGE_KEY = 'ringpulse_mic_round_goal_v1';

const MIC_PRESETS: Record<
  MicPunchSensitivity,
  {
    minAbsPeak: number;
    noiseMultiplier: number;
    minTransientDelta: number;
    cooldownMs: number;
    maxPowerRef: number;
  }
> = {
  low: {
    minAbsPeak: 0.145,
    noiseMultiplier: 3.1,
    minTransientDelta: 0.055,
    cooldownMs: 185,
    maxPowerRef: 0.62,
  },
  balanced: {
    minAbsPeak: 0.095,
    noiseMultiplier: 2.45,
    minTransientDelta: 0.036,
    cooldownMs: 165,
    maxPowerRef: 0.5,
  },
  high: {
    minAbsPeak: 0.058,
    noiseMultiplier: 1.95,
    minTransientDelta: 0.022,
    cooldownMs: 145,
    maxPowerRef: 0.38,
  },
};

function loadSavedMicSensitivity(): MicPunchSensitivity {
  try {
    const raw = localStorage.getItem(SENSITIVITY_STORAGE_KEY);
    if (raw === 'low' || raw === 'balanced' || raw === 'high') return raw;
  } catch {
    // ignore storage errors
  }
  return 'balanced';
}

function loadSavedRoundGoal(): number {
  try {
    const raw = Number(localStorage.getItem(GOAL_STORAGE_KEY));
    if (raw === 50 || raw === 80 || raw === 120 || raw === 160) return raw;
  } catch {
    // ignore storage errors
  }
  return 80;
}

/**
 * Audio Punch Impact Counter (Heavy Bag Microphone Mode):
 * Listens for percussive low-mid heavy bag thuds (60–320 Hz bandpass + transient rise)
 * to count punches, real-time SPM pace, relative impact power (0–100%), and Round Output Goal
 * without needing a camera or wearable sensors.
 */
export function useMicPunchCounter(options: UseMicPunchCounterOptions = {}) {
  const onImpactRef = useRef(options.onMicImpact);
  onImpactRef.current = options.onMicImpact;

  const initialSensitivity = loadSavedMicSensitivity();
  const initialGoal = loadSavedRoundGoal();

  const sensitivityRef = useRef<MicPunchSensitivity>(initialSensitivity);
  const roundGoalRef = useRef<number>(initialGoal);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const dspRef = useRef({
    noiseFloor: 0.025,
    prevLowRms: 0,
    lastHitAt: 0,
    lastMeterSyncAt: 0,
    calibratingUntil: 0,
    calibSamples: [] as number[],
    hitTimestamps: [] as number[],
    powerSum: 0,
    strikes: 0,
    roundStrikes: 0,
    peakPower: 0,
    goalNotified: false,
    startedAt: 0,
  });

  const [state, setState] = useState<MicPunchCounterState>({
    active: false,
    supported:
      typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    calibrating: false,
    error: null,
    sensitivity: initialSensitivity,
    roundGoal: initialGoal,
    strikes: 0,
    roundStrikes: 0,
    strikesPerMin: 0,
    lastPower: 0,
    avgPower: 0,
    peakPower: 0,
    liveLevel: 0,
    goalReached: false,
  });

  const cleanupAudio = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const stopMicCounter = useCallback(() => {
    cleanupAudio();
    setState((prev) => ({
      ...prev,
      active: false,
      calibrating: false,
      liveLevel: 0,
    }));
  }, [cleanupAudio]);

  const resetMicRound = useCallback(() => {
    const d = dspRef.current;
    d.roundStrikes = 0;
    d.goalNotified = false;
    d.hitTimestamps = [];
    d.startedAt = performance.now();
    setState((prev) => ({
      ...prev,
      roundStrikes: 0,
      strikesPerMin: 0,
      goalReached: false,
    }));
  }, []);

  const resetMicStats = useCallback(() => {
    const d = dspRef.current;
    d.strikes = 0;
    d.roundStrikes = 0;
    d.powerSum = 0;
    d.peakPower = 0;
    d.goalNotified = false;
    d.hitTimestamps = [];
    d.startedAt = performance.now();
    setState((prev) => ({
      ...prev,
      strikes: 0,
      roundStrikes: 0,
      strikesPerMin: 0,
      lastPower: 0,
      avgPower: 0,
      peakPower: 0,
      goalReached: false,
    }));
  }, []);

  const calibrateMicNoise = useCallback(() => {
    const d = dspRef.current;
    d.calibSamples = [];
    d.calibratingUntil = performance.now() + 750;
    setState((prev) => ({ ...prev, calibrating: true }));
  }, []);

  const setMicSensitivity = useCallback((next: MicPunchSensitivity) => {
    sensitivityRef.current = next;
    try {
      localStorage.setItem(SENSITIVITY_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setState((prev) => ({ ...prev, sensitivity: next }));
  }, []);

  const setMicRoundGoal = useCallback((nextGoal: number) => {
    const clamped = Math.max(20, Math.min(300, Math.round(nextGoal)));
    roundGoalRef.current = clamped;
    try {
      localStorage.setItem(GOAL_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    const reached = dspRef.current.roundStrikes >= clamped;
    dspRef.current.goalNotified = reached;
    setState((prev) => ({
      ...prev,
      roundGoal: clamped,
      goalReached: reached,
    }));
  }, []);

  const startMicCounter = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setState((prev) => ({
        ...prev,
        active: false,
        supported: false,
        error: 'الميكروفون غير مدعوم على هذا الجهاز / Microphone unavailable',
      }));
      return;
    }

    cleanupAudio();

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        // Fallback for strict mobile WebViews that reject raw audio constraints
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtxCtor();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);

      // Low-mid bandpass isolates deep percussive bag impacts (60–320 Hz) and attenuates speech/chatter
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 170;
      bandpass.Q.value = 0.72;

      const lowAnalyser = ctx.createAnalyser();
      lowAnalyser.fftSize = 512;
      lowAnalyser.smoothingTimeConstant = 0.12;

      const fullAnalyser = ctx.createAnalyser();
      fullAnalyser.fftSize = 512;
      fullAnalyser.smoothingTimeConstant = 0.15;

      source.connect(bandpass);
      bandpass.connect(lowAnalyser);
      source.connect(fullAnalyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;

      const d = dspRef.current;
      d.noiseFloor = 0.025;
      d.prevLowRms = 0;
      d.lastHitAt = 0;
      d.lastMeterSyncAt = 0;
      d.calibSamples = [];
      d.calibratingUntil = performance.now() + 750;
      d.startedAt = performance.now();

      setState((prev) => ({
        ...prev,
        active: true,
        calibrating: true,
        error: null,
      }));

      const lowTimeData = new Float32Array(lowAnalyser.fftSize);
      const freqData = new Uint8Array(fullAnalyser.frequencyBinCount);

      const sampleRate = ctx.sampleRate || 48000;
      const binHz = sampleRate / fullAnalyser.fftSize;
      const lowEndBin = Math.max(2, Math.min(freqData.length - 1, Math.round(420 / binHz)));
      const voiceStartBin = Math.min(freqData.length - 1, Math.round(900 / binHz));
      const voiceEndBin = Math.min(freqData.length - 1, Math.round(3400 / binHz));

      const loop = () => {
        if (!streamRef.current || !audioCtxRef.current) return;
        rafRef.current = requestAnimationFrame(loop);

        lowAnalyser.getFloatTimeDomainData(lowTimeData);
        fullAnalyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < lowTimeData.length; i++) {
          const v = Math.abs(lowTimeData[i]);
          sumSq += v * v;
          if (v > peak) peak = v;
        }
        const lowRms = Math.sqrt(sumSq / lowTimeData.length);

        const now = performance.now();

        // 0.75s ambient room noise calibration on start / manual recalibrate
        if (d.calibratingUntil > 0) {
          if (now < d.calibratingUntil) {
            d.calibSamples.push(peak);
            return;
          }
          d.calibratingUntil = 0;
          if (d.calibSamples.length > 0) {
            const sorted = [...d.calibSamples].sort((a, b) => a - b);
            const p75 = sorted[Math.floor(sorted.length * 0.75)] ?? 0.025;
            d.noiseFloor = Math.max(0.015, Math.min(0.18, p75 * 1.15));
          }
          d.calibSamples = [];
          setState((prev) => ({ ...prev, calibrating: false }));
        }

        const preset = MIC_PRESETS[sensitivityRef.current];
        const threshold = Math.max(preset.minAbsPeak, d.noiseFloor * preset.noiseMultiplier);
        const transientDelta = lowRms - d.prevLowRms;
        d.prevLowRms = d.prevLowRms * 0.55 + lowRms * 0.45;

        // Slowly adapt ambient noise floor ONLY when quiet (never inflate from punches)
        if (peak < threshold * 0.75) {
          d.noiseFloor = d.noiseFloor * 0.985 + Math.max(0.012, peak) * 0.015;
        }

        // Low-band vs vocal-band ratio rejects bright human voice/speech while passing heavy bag thuds
        let lowBandSum = 0;
        for (let i = 1; i <= lowEndBin; i++) lowBandSum += freqData[i];
        const lowBandAvg = lowBandSum / Math.max(1, lowEndBin);

        let voiceBandSum = 0;
        for (let i = voiceStartBin; i <= voiceEndBin; i++) voiceBandSum += freqData[i];
        const voiceBandAvg = voiceBandSum / Math.max(1, voiceEndBin - voiceStartBin + 1);

        const isPercussiveThud =
          peak >= threshold &&
          transientDelta >= preset.minTransientDelta &&
          lowBandAvg >= voiceBandAvg * 0.75;

        if (isPercussiveThud && now - d.lastHitAt >= preset.cooldownMs) {
          d.lastHitAt = now;

          const normPower = Math.max(
            0,
            Math.min(1, (peak - threshold * 0.55) / Math.max(0.08, preset.maxPowerRef - threshold * 0.55))
          );
          const powerPct = Math.round(35 + normPower * 65);

          d.strikes += 1;
          d.roundStrikes += 1;
          d.powerSum += powerPct;
          if (powerPct > d.peakPower) d.peakPower = powerPct;

          // Rolling 15-second window scaled to punches/min for instant live pace readout
          const windowMs = 15000;
          const cutoff = now - windowMs;
          d.hitTimestamps.push(now);
          d.hitTimestamps = d.hitTimestamps.filter((t) => t >= cutoff);
          const activeWindowSec = Math.max(
            4,
            Math.min(15, (now - Math.min(d.hitTimestamps[0] ?? now, d.startedAt)) / 1000)
          );
          const spm = Math.round((d.hitTimestamps.length / activeWindowSec) * 60);

          const goal = roundGoalRef.current;
          const goalJustReached = !d.goalNotified && d.roundStrikes >= goal;
          if (goalJustReached) d.goalNotified = true;

          const avgPower = Math.round(d.powerSum / d.strikes);

          setState((prev) => ({
            ...prev,
            strikes: d.strikes,
            roundStrikes: d.roundStrikes,
            strikesPerMin: spm,
            lastPower: powerPct,
            avgPower,
            peakPower: d.peakPower,
            liveLevel: Math.min(1, peak / Math.max(0.15, preset.maxPowerRef)),
            goalReached: d.roundStrikes >= goal,
          }));

          onImpactRef.current?.(powerPct, goalJustReached);
          return;
        }

        // Throttled live meter & decaying SPM update (~14fps)
        if (now - d.lastMeterSyncAt >= 70) {
          d.lastMeterSyncAt = now;
          const level = Math.min(1, peak / Math.max(0.14, preset.maxPowerRef));
          const cutoff = now - 15000;
          if (d.hitTimestamps.length > 0 && d.hitTimestamps[0] < cutoff) {
            d.hitTimestamps = d.hitTimestamps.filter((t) => t >= cutoff);
          }
          const spm = d.hitTimestamps.length > 0 ? Math.round((d.hitTimestamps.length / 15) * 60) : 0;
          setState((prev) =>
            Math.abs(prev.liveLevel - level) > 0.03 || prev.strikesPerMin !== spm
              ? { ...prev, liveLevel: level, strikesPerMin: spm }
              : prev
          );
        }
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch {
      cleanupAudio();
      setState((prev) => ({
        ...prev,
        active: false,
        calibrating: false,
        error: 'تعذر الوصول إلى الميكروفون — تأكد من منح إذن الميكروفون.',
      }));
    }
  }, [cleanupAudio]);

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, [cleanupAudio]);

  return {
    micCounter: state,
    startMicCounter,
    stopMicCounter,
    calibrateMicNoise,
    setMicSensitivity,
    setMicRoundGoal,
    resetMicRound,
    resetMicStats,
  };
}
