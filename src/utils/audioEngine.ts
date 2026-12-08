import type { Lang, MoveId, VoiceCalloutFormat, VoiceCoachLang } from '../types/boxing';

interface QueuedUtterance {
  text: string;
  lang: string;
}

interface CapacitorTTSPlugin {
  speak: (options: {
    text: string;
    lang?: string;
    rate?: number;
    pitch?: number;
    volume?: number;
    category?: string;
  }) => Promise<void>;
  stop?: () => Promise<void>;
}

declare global {
  interface Window {
    Capacitor?: {
      Plugins?: {
        TextToSpeech?: CapacitorTTSPlugin;
      };
    };
    AndroidTTS?: {
      speak: (text: string) => void;
      speakWithLang?: (text: string, langCode: string) => void;
      speakWithFallback?: (text: string, langCode: string, fallbackEn: string) => void;
      setRate?: (rate: number) => void;
      stop?: () => void;
    };
  }
}

const MOVE_SPEECH_PHRASES: Record<Exclude<MoveId, 'idle'>, { ar: string; en: string }> = {
  jab: { ar: 'جاب', en: 'Jab' },
  cross: { ar: 'كروس', en: 'Cross' },
  lead_hook: { ar: 'هوك أمامي', en: 'Left Hook' },
  rear_hook: { ar: 'هوك خلفي', en: 'Right Hook' },
  lead_uppercut: { ar: 'أبركت أمامي', en: 'Left Uppercut' },
  rear_uppercut: { ar: 'أبركت خلفي', en: 'Right Uppercut' },
  body_left: { ar: 'جسم يسار', en: 'Body Hook' },
  body_right: { ar: 'جسم يمين', en: 'Body Cross' },
  slip_left: { ar: 'انزلاق يسار', en: 'Slip Left' },
  slip_right: { ar: 'انزلاق يمين', en: 'Slip Right' },
  roll_left: { ar: 'دحرجة يسار', en: 'Roll Left' },
  roll_right: { ar: 'دحرجة يمين', en: 'Roll Right' },
  pull_back: { ar: 'سحب للخلف', en: 'Pull Back' },
  step_in: { ar: 'خطوة دخول', en: 'Step In' },
  step_back: { ar: 'خطوة للخلف', en: 'Step Back' },
  pivot_left: { ar: 'دوران يسار', en: 'Pivot Left' },
  pivot_right: { ar: 'دوران يمين', en: 'Pivot Right' },
};

const MOVE_NUMBER_PHRASES: Record<Exclude<MoveId, 'idle'>, { ar: string; en: string }> = {
  jab: { ar: 'واحد', en: 'One' },
  cross: { ar: 'اثنين', en: 'Two' },
  lead_hook: { ar: 'ثلاثة', en: 'Three' },
  rear_hook: { ar: 'أربعة', en: 'Four' },
  lead_uppercut: { ar: 'خمسة', en: 'Five' },
  rear_uppercut: { ar: 'ستة', en: 'Six' },
  body_left: { ar: 'ثلاثة جسم', en: 'Three Body' },
  body_right: { ar: 'اثنين جسم', en: 'Two Body' },
  slip_left: { ar: 'سليب يسار', en: 'Slip Left' },
  slip_right: { ar: 'سليب يمين', en: 'Slip Right' },
  roll_left: { ar: 'رول يسار', en: 'Roll Left' },
  roll_right: { ar: 'رول يمين', en: 'Roll Right' },
  pull_back: { ar: 'بول', en: 'Pull' },
  step_in: { ar: 'ادخل', en: 'In' },
  step_back: { ar: 'اخرج', en: 'Out' },
  pivot_left: { ar: 'بيفوت يسار', en: 'Pivot Left' },
  pivot_right: { ar: 'بيفوت يمين', en: 'Pivot Right' },
};

class BoxingAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];

  private enabled = true;
  private voiceEnabled = true;
  private calloutFormat: VoiceCalloutFormat = 'names';
  private speechRate = 1.05;

  private ttsQueue: QueuedUtterance[] = [];
  private isSpeaking = false;
  private safetyTimer = 0;
  private queueTimer = 0;
  private lastEffectTime: Record<string, number> = {};

  private shouldPlayEffect(key: string, minGapMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastEffectTime[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastEffectTime[key] = now;
    return true;
  }

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        try {
          const list = window.speechSynthesis.getVoices();
          if (list && list.length > 0) {
            this.cachedVoices = list;
          }
        } catch {
          // ignore
        }
      };
      loadVoices();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      } catch {
        // ignore
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        } catch {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.28);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private runWithAudio(fn: (ctx: AudioContext, now: number) => void) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const execute = () => {
      try {
        fn(ctx, ctx.currentTime);
      } catch {
        // ignore
      }
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(execute)
        .catch(() => {});
    } else {
      execute();
    }
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx) {
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
          this.cachedVoices = voices;
        }
      } catch {
        // ignore
      }
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.stopSpeech();
    }
  }

  public setCalloutFormat(format: VoiceCalloutFormat) {
    this.calloutFormat = format;
  }

  public setRate(rate: number) {
    this.speechRate = Math.max(0.75, Math.min(1.5, rate * 1.05));
    try {
      window.AndroidTTS?.setRate?.(this.speechRate);
    } catch {
      // ignore
    }
  }

  public vibrate(pattern: number | number[] = 40) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore
      }
    }
  }

  /** Crisp acoustic pip for Eyes-Closed Audio Reaction Coach sudden defense/flurry cues */
  public playReactionPip(urgent = false) {
    if (!this.shouldPlayEffect('reaction_pip', 90)) return;
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(urgent ? 1040 : 780, now);
      if (urgent) {
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.065);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(urgent ? 0.22 : 0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (urgent ? 0.095 : 0.065));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    });
  }

  public stopSpeech() {
    this.ttsQueue = [];
    this.isSpeaking = false;
    clearTimeout(this.safetyTimer);
    clearTimeout(this.queueTimer);
    try {
      window.AndroidTTS?.stop?.();
    } catch {
      // ignore
    }
    try {
      window.Capacitor?.Plugins?.TextToSpeech?.stop?.();
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public playMetronomeTick(accent = false, urgent = false) {
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? 'sawtooth' : 'triangle';

      const startFreq = urgent ? (accent ? 1620 : 1060) : accent ? 1320 : 880;
      const endFreq = urgent ? (accent ? 780 : 520) : accent ? 640 : 420;
      const peakGain = urgent ? (accent ? 0.22 : 0.13) : accent ? 0.24 : 0.14;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.042);

      if (urgent) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(accent ? 3200 : 2100, now);
        gain.gain.setValueAtTime(peakGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        gain.gain.setValueAtTime(peakGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.058);
    });
  }

  /** Crisp energizing double-chime + clapper hit for the Final 30s Championship Speed Finisher */
  public playFinisherSurgeCue() {
    this.vibrate([50, 40, 85]);
    this.runWithAudio((ctx, now) => {
      [0, 0.11].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 1175 : 1568, now + offset);
        osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 1318 : 1760, now + offset + 0.09);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.28, now + offset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.17);
      });
    });
  }

  public playReactionBeep() {
    this.vibrate(70);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.setValueAtTime(1760, now + 0.07);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    });
  }

  public playBreathCue() {
    this.runWithAudio((ctx, now) => {
      const len = Math.floor(ctx.sampleRate * 0.085);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2900, now);
      filter.Q.setValueAtTime(2.6, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    });
  }

  public playCobraSnap() {
    if (!this.shouldPlayEffect('cobra', 220)) return;
    this.vibrate(25);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.08);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    });
  }

  public playBell(strikes: 1 | 3 = 1) {
    this.vibrate(strikes === 1 ? [140, 60, 140] : [110, 60, 110, 60, 110]);
    this.runWithAudio((ctx, now) => {
      const partials = [523.25, 783.99, 1046.5, 1318.5, 1975.5];
      for (let s = 0; s < strikes; s++) {
        const t0 = now + s * 0.28;
        partials.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.36 / (idx + 1), t0);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.65);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 1.68);
        });
      }
    });
  }

  public playInhaleCue() {
    this.runWithAudio((ctx, now) => {
      const len = Math.floor(ctx.sampleRate * 0.22);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.linearRampToValueAtTime(1180, now + 0.2);
      filter.Q.setValueAtTime(1.8, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    });
  }

  public playClapper() {
    this.vibrate([55, 45, 55, 45, 55]);
    this.runWithAudio((ctx, now) => {
      [0, 0.145, 0.29].forEach((offset) => {
        const t0 = now + offset;
        // Hardwood resonant knock
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1180, t0);
        osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.048);
        gain.gain.setValueAtTime(0.42, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.07);

        // Crisp wooden slap transient
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(2150, t0);
          filter.Q.setValueAtTime(2.4, t0);
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.36, t0);
          nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);
          noise.connect(filter);
          filter.connect(nGain);
          nGain.connect(ctx.destination);
          noise.start(t0);
          noise.stop(t0 + 0.045);
        }
      });
    });
  }

  public playRopeSnap() {
    this.vibrate([45, 30, 85]);
    this.runWithAudio((ctx, now) => {
      // Sharp taut whip crack / rope snag
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2600, now);
        filter.frequency.exponentialRampToValueAtTime(520, now + 0.14);
        filter.Q.setValueAtTime(2.6, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.42, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.16);
      }

      // Dull tangled-cord recoil buzz
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.19);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  public playMittPop() {
    if (!this.shouldPlayEffect('mitt', 110)) return;
    this.vibrate(28);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.1);
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);

      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1250, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.26, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.06);
      }
    });
  }

  public playBagThud() {
    if (!this.shouldPlayEffect('bag', 230)) return;
    this.vibrate(35);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.15);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    });
  }

  /**
   * Soft, realistic boxing-glove impact against opponent/target when the user lands a punch.
   * Zero-attack-lag envelope and 90ms throttle so fast 1-2 combos trigger cleanly in real time.
   */
  public playSoftPunchImpact(heavy = false) {
    if (!this.shouldPlayEffect('soft_impact', 90)) return;
    this.vibrate(heavy ? 20 : 12);
    this.runWithAudio((ctx, now) => {
      // Warm muffled low-mid body thump (instant attack right at `now`)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(heavy ? 152 : 136, now);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 44 : 52, now + 0.08);
      gain.gain.setValueAtTime(heavy ? 0.25 : 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);

      // Soft padded leather contact transient
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(heavy ? 880 : 1040, now);
        filter.Q.setValueAtTime(1.5, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(heavy ? 0.16 : 0.11, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.044);
      }
    });
  }

  public playWhoosh() {
    if (!this.shouldPlayEffect('whoosh', 340)) return;
    this.runWithAudio((ctx, now) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.17);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.19);
    });
  }

  public playSuccessChime() {
    if (!this.shouldPlayEffect('chime', 420)) return;
    this.vibrate(22);
    this.runWithAudio((ctx, now) => {
      [587.33, 880].forEach((freq, idx) => {
        const t0 = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.2, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.17);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.18);
      });
    });
  }

  public playMissThud() {
    if (!this.shouldPlayEffect('miss', 380)) return;
    this.vibrate([50, 30, 50]);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  /** Instant synchronous audio + spoken coach test */
  public testAudio(_lang: Lang, voiceLang: VoiceCoachLang) {
    this.unlock();
    const prevEn = this.enabled;
    const prevVoice = this.voiceEnabled;
    this.enabled = true;
    this.voiceEnabled = true;

    this.playBell(1);
    this.speak(
      'جاب، كروس، هوك أمامي، انزلاق يمين!',
      'Jab, Cross, Left Hook, Slip Right!',
      voiceLang
    );

    this.enabled = prevEn;
    this.voiceEnabled = prevVoice;
  }

  /** Crisp, immediate callout for a single boxing move synchronized with the boxer */
  public speakMove(move: Exclude<MoveId, 'idle'>, voiceLang: VoiceCoachLang) {
    const dict = this.calloutFormat === 'numbers' ? MOVE_NUMBER_PHRASES : MOVE_SPEECH_PHRASES;
    const phrase = dict[move];
    if (!phrase) return;
    this.speak(phrase.ar, phrase.en, voiceLang, true);
  }

  /** Announce a full sequence in either names or fast boxing numbers (1-2-3-Slip-2) */
  public speakCombo(moves: Exclude<MoveId, 'idle'>[], voiceLang: VoiceCoachLang) {
    if (moves.length === 0) return;
    const dict = this.calloutFormat === 'numbers' ? MOVE_NUMBER_PHRASES : MOVE_SPEECH_PHRASES;
    const ar = moves.map((m) => dict[m]?.ar ?? m).join('، ');
    const en = moves.map((m) => dict[m]?.en ?? m).join(', ');
    this.speak(ar, en, voiceLang, false);
  }

  private getVoicesList(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    try {
      const live = window.speechSynthesis.getVoices();
      if (live && live.length > 0) {
        this.cachedVoices = live;
      }
    } catch {
      // ignore
    }
    return this.cachedVoices;
  }

  private pickVoice(langPrefix: string): SpeechSynthesisVoice | null {
    const voices = this.getVoicesList();
    if (voices.length === 0) return null;
    const exact = voices.find((v) => (v.lang || '').toLowerCase().startsWith(langPrefix));
    return exact || null;
  }

  private flushQueue() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.isSpeaking || this.ttsQueue.length === 0) return;

    const next = this.ttsQueue.shift();
    if (!next || !next.text) {
      this.flushQueue();
      return;
    }

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // ignore
    }

    this.isSpeaking = true;
    const utter = new SpeechSynthesisUtterance(next.text);
    utter.lang = next.lang;
    utter.rate = Math.max(0.8, Math.min(1.45, this.speechRate));
    utter.pitch = 1.02;
    utter.volume = 1.0;

    const matchedVoice = this.pickVoice(next.lang.slice(0, 2));
    if (matchedVoice) {
      utter.voice = matchedVoice;
    }

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(this.safetyTimer);
      this.isSpeaking = false;
      this.queueTimer = window.setTimeout(() => this.flushQueue(), 45);
    };

    utter.onend = done;
    utter.onerror = done;

    const safetyMs = Math.max(1200, next.text.length * 115);
    this.safetyTimer = window.setTimeout(done, safetyMs);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  }

  /**
   * Spoken Boxing Coach:
   * 1) Native Android MainActivity JavascriptInterface `window.AndroidTTS`
   * 2) Capacitor TextToSpeech Plugin (if present)
   * 3) Browser SpeechSynthesis with smart English fallback if Arabic voice pack is missing
   */
  public speak(
    textAr: string,
    textEn: string,
    voiceLang: VoiceCoachLang,
    snappy = false
  ) {
    if (!this.voiceEnabled || typeof window === 'undefined') return;

    const finalText =
      voiceLang === 'ar'
        ? textAr
        : voiceLang === 'en'
        ? textEn
        : `${textEn}. ${textAr}`;
    const primaryLang = voiceLang === 'en' ? 'en-US' : 'ar-SA';

    // 1. Native Android APK TTS Bridge
    if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
      try {
        window.AndroidTTS.setRate?.(snappy ? Math.min(1.5, this.speechRate * 1.08) : this.speechRate);
        if (typeof window.AndroidTTS.speakWithFallback === 'function') {
          window.AndroidTTS.speakWithFallback(finalText, primaryLang, textEn);
        } else if (typeof window.AndroidTTS.speakWithLang === 'function') {
          window.AndroidTTS.speakWithLang(finalText, primaryLang);
        } else {
          window.AndroidTTS.speak(finalText);
        }
        return;
      } catch {
        // fall through
      }
    }

    // 2. Capacitor TTS plugin backup
    const capTts = window.Capacitor?.Plugins?.TextToSpeech;
    if (capTts?.speak) {
      capTts
        .speak({
          text: finalText,
          lang: primaryLang,
          rate: this.speechRate,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient',
        })
        .catch(() => {});
      return;
    }

    // 3. Browser SpeechSynthesis with automatic English fallback when device lacks Arabic TTS voice
    if (!('speechSynthesis' in window)) return;

    const voices = this.getVoicesList();
    const hasArabicVoice = voices.length === 0 ? true : voices.some((v) => (v.lang || '').toLowerCase().startsWith('ar'));

    const segments: QueuedUtterance[] = [];
    const pushSplit = (phrase: string, langCode: string) => {
      if (snappy) {
        const clean = phrase.trim();
        if (clean) segments.push({ text: clean, lang: langCode });
        return;
      }
      phrase
        .split(/[,،.!؟]+|\.\.+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((part) => segments.push({ text: part, lang: langCode }));
    };

    if (voiceLang === 'en') {
      pushSplit(textEn, 'en-US');
    } else if (voiceLang === 'ar') {
      if (hasArabicVoice) {
        pushSplit(textAr, 'ar-SA');
      } else {
        // Never stay silent if browser has no Arabic voice installed!
        pushSplit(textEn, 'en-US');
      }
    } else {
      pushSplit(textEn, 'en-US');
      if (hasArabicVoice) {
        pushSplit(textAr, 'ar-SA');
      }
    }

    if (segments.length === 0) return;

    clearTimeout(this.safetyTimer);
    clearTimeout(this.queueTimer);
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    this.isSpeaking = false;
    this.ttsQueue = segments;
    this.flushQueue();
  }
}

export const audioEngine = new BoxingAudioEngine();
