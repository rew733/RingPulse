import type { Lang, VoiceCoachLang } from '../types/boxing';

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
      setRate?: (rate: number) => void;
      stop?: () => void;
    };
  }
}

class BoxingAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private voiceEnabled = true;
  private speechRate = 1.0;

  private ttsQueue: QueuedUtterance[] = [];
  private isSpeaking = false;
  private lastSpokenAt = 0;
  private safetyTimer = 0;
  private queueTimer = 0;

  /** Initializes or resumes Web Audio API AudioContext (works natively in Android WebView & Web) */
  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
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

  /** Runs an audio synthesis routine safely even if AudioContext was just resumed on first tap */
  private runWithAudio(fn: (ctx: AudioContext, now: number) => void) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const execute = () => {
      try {
        fn(ctx, ctx.currentTime);
      } catch {
        // ignore transient WebAudio scheduling errors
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

  /** Unlock WebAudio and warm up voices on first user interaction */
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
        window.speechSynthesis.getVoices();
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

  public setRate(rate: number) {
    this.speechRate = Math.max(0.65, Math.min(1.45, rate));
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

  /** Metallic multi-harmonic boxing ring bell (proven direct AudioContext oscillators) */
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

  /** 10-second wooden ring clapper warning */
  public playClapper() {
    this.vibrate([60, 40, 60]);
    this.runWithAudio((ctx, now) => {
      [0, 0.14, 0.28].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(950, now + offset);
        osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.06);
        gain.gain.setValueAtTime(0.35, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.08);
      });
    });
  }

  /** Crisp leather focus-mitt snap + low impact punch */
  public playMittPop() {
    this.vibrate(40);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.11);
      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);

      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.45, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.07);
      }
    });
  }

  /** Deep heavy-bag leather thud */
  public playBagThud() {
    this.vibrate(55);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.17);
      gain.gain.setValueAtTime(0.68, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    });
  }

  /** Fast air-cut whoosh for shadowboxing punches and stick swings */
  public playWhoosh() {
    this.runWithAudio((ctx, now) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1550, now + 0.09);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.19);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.38, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.21);
    });
  }

  /** Clean positive double chime for dodges, counters, and tactics reads */
  public playSuccessChime() {
    this.vibrate(30);
    this.runWithAudio((ctx, now) => {
      [587.33, 880].forEach((freq, idx) => {
        const t0 = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.32, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.22);
      });
    });
  }

  /** Low warning buzz for stick hits, feint mistakes, or low guard */
  public playMissThud() {
    this.vibrate([90, 45, 90]);
    this.runWithAudio((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(115, now + 0.18);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  /** Instant synchronous test button (preserves user-gesture activation on Android & Web!) */
  public testAudio(lang: Lang, voiceLang: VoiceCoachLang) {
    this.unlock();
    const prevEn = this.enabled;
    const prevVoice = this.voiceEnabled;
    this.enabled = true;
    this.voiceEnabled = true;

    // Trigger both bell AND speech synchronously inside click handler
    this.playBell(1);
    this.speak(
      'الصوت والجرس يعملان بنجاح! واحد، اثنان، هوك أمامي',
      'Audio and bell active! One, two, lead hook!',
      voiceLang || (lang === 'ar' ? 'ar' : 'en')
    );

    this.enabled = prevEn;
    this.voiceEnabled = prevVoice;
  }

  private pickVoice(langPrefix: string): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      return voices.find((v) => (v.lang || '').toLowerCase().startsWith(langPrefix)) || null;
    } catch {
      return null;
    }
  }

  private flushQueue() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.isSpeaking || this.ttsQueue.length === 0) return;

    const next = this.ttsQueue.shift();
    if (!next || !next.text) {
      this.flushQueue();
      return;
    }

    this.isSpeaking = true;
    const utter = new SpeechSynthesisUtterance(next.text);
    utter.lang = next.lang;
    utter.rate = Math.max(0.7, Math.min(1.35, this.speechRate));
    utter.pitch = 1.02;
    utter.volume = 1.0;

    const matchedVoice = this.pickVoice(next.lang.slice(0, 2));
    if (matchedVoice) utter.voice = matchedVoice;

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(this.safetyTimer);
      this.isSpeaking = false;
      this.queueTimer = window.setTimeout(() => this.flushQueue(), 65);
    };

    utter.onend = done;
    utter.onerror = done;

    const safetyMs = Math.max(1400, next.text.length * 140);
    this.safetyTimer = window.setTimeout(done, safetyMs);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  }

  /**
   * Priority 1: Native Android MainActivity JavascriptInterface `window.AndroidTTS`
   * Priority 2: Capacitor TextToSpeech Plugin (if installed)
   * Priority 3: Browser Web SpeechSynthesis with chunked Arabic/English queue
   */
  public speak(textAr: string, textEn: string, voiceLang: VoiceCoachLang) {
    if (!this.voiceEnabled || typeof window === 'undefined') return;

    const now = performance.now();
    if (now - this.lastSpokenAt < 180 && this.ttsQueue.length > 1) return;
    this.lastSpokenAt = now;

    const finalText =
      voiceLang === 'ar'
        ? textAr
        : voiceLang === 'en'
        ? textEn
        : `${textEn}. ${textAr}`;
    const primaryLang = voiceLang === 'en' ? 'en-US' : 'ar-SA';

    // 1. Native Android MainActivity TTS Bridge (proven architecture from Boxing Coach Pro!)
    if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
      try {
        window.AndroidTTS.setRate?.(this.speechRate);
        if (typeof window.AndroidTTS.speakWithLang === 'function') {
          window.AndroidTTS.speakWithLang(finalText, primaryLang);
        } else {
          window.AndroidTTS.speak(finalText);
        }
        return;
      } catch {
        // fall through to backup engines
      }
    }

    // 2. Capacitor native TTS plugin backup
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

    // 3. Browser SpeechSynthesis with Android-safe chunk queue
    if (!('speechSynthesis' in window)) return;

    const segments: QueuedUtterance[] = [];
    const pushSplit = (phrase: string, langCode: string) => {
      phrase
        .split(/[,،.!؟]+|\.\.+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((part) => segments.push({ text: part, lang: langCode }));
    };

    if (voiceLang === 'ar') {
      pushSplit(textAr, 'ar-SA');
    } else if (voiceLang === 'en') {
      pushSplit(textEn, 'en-US');
    } else {
      pushSplit(textEn, 'en-US');
      pushSplit(textAr, 'ar-SA');
    }

    if (segments.length === 0) return;

    this.ttsQueue = segments;
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      this.isSpeaking = false;
    }
    this.flushQueue();
  }
}

export const audioEngine = new BoxingAudioEngine();
