import type { VoiceCoachLang } from '../types/boxing';

interface QueuedUtterance {
  text: string;
  lang: string;
}

declare global {
  interface Window {
    AndroidTTS?: {
      speak: (text: string) => void;
      setRate?: (rate: number) => void;
    };
  }
}

class BoxingAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private voiceEnabled = true;
  private ttsQueue: QueuedUtterance[] = [];
  private isSpeaking = false;
  private lastSpokenAt = 0;
  private safetyTimer = 0;
  private queueTimer = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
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
    return this.ctx;
  }

  /** Unlock WebAudio cleanly on first user tap (required for Android WebView & iOS) */
  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore unlock errors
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

  public stopSpeech() {
    this.ttsQueue = [];
    this.isSpeaking = false;
    clearTimeout(this.safetyTimer);
    clearTimeout(this.queueTimer);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /** Metallic championship boxing bell (1 clang start, 3 clangs end) */
  public playBell(strikes: 1 | 3 = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const partials = [784, 1568, 2112, 2940, 3890];
    const gains = [0.24, 0.16, 0.12, 0.08, 0.05];

    for (let s = 0; s < strikes; s++) {
      const start = now + s * 0.28;
      partials.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(gains[idx], start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.5);
      });
    }
  }

  /** Wooden 10-second clapper warning */
  public playClapper() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  /** Crisp leather focus mitt pop */
  public playMittPop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.018));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.1, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    oGain.gain.setValueAtTime(0.32, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Deep leather heavy bag impact thud */
  public playBagThud() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);

    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  /** Stick / punch air whoosh */
  public playWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
    filter.Q.setValueAtTime(2.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Clean positive confirmation chime for dodges / hits */
  public playSuccessChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.12, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.2);
    });
  }

  /** Missed dodge / guard warning buzz */
  public playMissThud() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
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
    utter.rate = next.lang.startsWith('ar') ? 1.05 : 1.12;
    utter.pitch = 0.98;
    utter.volume = 0.95;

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

    // Android WebView safety fallback when speechSynthesis fails to fire onend
    const safetyMs = Math.max(1400, next.text.length * 130);
    this.safetyTimer = window.setTimeout(done, safetyMs);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  }

  /** Android-safe segmented spoken voice coach callout */
  public speak(textAr: string, textEn: string, voiceLang: VoiceCoachLang) {
    if (!this.voiceEnabled || typeof window === 'undefined') return;

    const now = performance.now();
    if (now - this.lastSpokenAt < 180 && this.ttsQueue.length > 1) return;
    this.lastSpokenAt = now;

    // Native Android bridge support if present in APK WebView
    if (window.AndroidTTS?.speak) {
      const combined =
        voiceLang === 'ar'
          ? textAr
          : voiceLang === 'en'
          ? textEn
          : `${textEn}. ${textAr}`;
      window.AndroidTTS.speak(combined);
      return;
    }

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

    this.stopSpeech();
    this.ttsQueue = segments;
    this.flushQueue();
  }
}

export const audioEngine = new BoxingAudioEngine();
