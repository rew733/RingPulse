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
      setRate?: (rate: number) => void;
    };
  }
}

type SfxName = 'bell1' | 'bell3' | 'clapper' | 'mittPop' | 'bagThud' | 'whoosh' | 'success' | 'miss';

/** Encodes a mono float32 sample array (-1..1) into a standard 16-bit PCM WAV Blob URL */
function encodeWavBlobUrl(samples: Float32Array, sampleRate = 22050): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function synthBellSamples(strikes: 1 | 3, sr = 22050): Float32Array {
  const duration = strikes === 1 ? 1.35 : 1.95;
  const out = new Float32Array(Math.floor(sr * duration));
  const partials = [784, 1568, 2112, 2940, 3890];
  const weights = [0.42, 0.25, 0.16, 0.1, 0.06];

  for (let s = 0; s < strikes; s++) {
    const startIdx = Math.floor(s * 0.26 * sr);
    for (let i = startIdx; i < out.length; i++) {
      const t = (i - startIdx) / sr;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 3.1);
      let sample = 0;
      for (let p = 0; p < partials.length; p++) {
        sample += Math.sin(2 * Math.PI * partials[p] * t) * weights[p];
      }
      out[i] += sample * env * 0.85;
    }
  }
  return out;
}

function synthClapperSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.52));
  for (let c = 0; c < 3; c++) {
    const startIdx = Math.floor(c * 0.14 * sr);
    const len = Math.floor(0.06 * sr);
    for (let j = 0; j < len && startIdx + j < out.length; j++) {
      const t = j / sr;
      const freq = 920 * Math.exp(-t * 28);
      const env = Math.exp(-t * 55);
      const sq = Math.sin(2 * Math.PI * freq * t) >= 0 ? 1 : -1;
      out[startIdx + j] += sq * env * 0.55;
    }
  }
  return out;
}

function synthMittPopSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.14));
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const noise = (Math.random() * 2 - 1) * Math.exp(-t * 48) * 0.65;
    const freq = 165 * Math.exp(-t * 14);
    const thump = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 28) * 0.72;
    out[i] = noise + thump;
  }
  return out;
}

function synthBagThudSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.24));
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const freq = 115 * Math.exp(-t * 9);
    const bass = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 14) * 0.9;
    const slap = (Math.random() * 2 - 1) * Math.exp(-t * 75) * 0.35;
    out[i] = bass + slap;
  }
  return out;
}

function synthWhooshSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.22));
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const p = i / out.length;
    const env = Math.sin(p * Math.PI);
    const white = Math.random() * 2 - 1;
    lp += (white - lp) * (0.08 + p * 0.24);
    out[i] = lp * env * 0.75;
  }
  return out;
}

function synthSuccessSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.28));
  const freqs = [587.33, 880];
  freqs.forEach((f, idx) => {
    const startIdx = Math.floor(idx * 0.065 * sr);
    for (let i = startIdx; i < out.length; i++) {
      const t = (i - startIdx) / sr;
      out[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 14) * 0.45;
    }
  });
  return out;
}

function synthMissSamples(sr = 22050): Float32Array {
  const out = new Float32Array(Math.floor(sr * 0.22));
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const freq = 140 * Math.exp(-t * 3.5);
    const saw = ((t * freq) % 1) * 2 - 1;
    out[i] = saw * Math.exp(-t * 11) * 0.45;
  }
  return out;
}

class BoxingAudioEngine {
  private ctx: AudioContext | null = null;
  private wavUrls: Partial<Record<SfxName, string>> = {};
  private audioPools: Partial<Record<SfxName, HTMLAudioElement[]>> = {};
  private initializedWav = false;

  private enabled = true;
  private voiceEnabled = true;
  private ttsQueue: QueuedUtterance[] = [];
  private isSpeaking = false;
  private lastSpokenAt = 0;
  private safetyTimer = 0;
  private queueTimer = 0;

  private initWavBank() {
    if (this.initializedWav || typeof window === 'undefined') return;
    this.initializedWav = true;

    const generators: Record<SfxName, () => Float32Array> = {
      bell1: () => synthBellSamples(1),
      bell3: () => synthBellSamples(3),
      clapper: () => synthClapperSamples(),
      mittPop: () => synthMittPopSamples(),
      bagThud: () => synthBagThudSamples(),
      whoosh: () => synthWhooshSamples(),
      success: () => synthSuccessSamples(),
      miss: () => synthMissSamples(),
    };

    (Object.keys(generators) as SfxName[]).forEach((name) => {
      try {
        const url = encodeWavBlobUrl(generators[name]());
        this.wavUrls[name] = url;
        // Pool 2 audio elements per sound so rapid punches never clip each other
        this.audioPools[name] = [0, 1].map(() => {
          const el = new Audio(url);
          el.preload = 'auto';
          el.volume = 0.92;
          return el;
        });
      } catch {
        // Fallback silently if Audio constructor unavailable
      }
    });
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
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

  /** Unlock BOTH HTML5 Audio elements and WebAudio on first user gesture (Android APK safe) */
  public unlock() {
    this.initWavBank();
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
    // Pre-warm speechSynthesis voices list on Android / Chrome
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    }
  }

  private playSfx(name: SfxName) {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initWavBank();

    const pool = this.audioPools[name];
    if (pool && pool.length > 0) {
      const el = pool.find((a) => a.paused || a.ended) ?? pool[0];
      try {
        el.currentTime = 0;
        const promise = el.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            this.playFallbackBeep(name);
          });
        }
        return;
      } catch {
        // fall through to WebAudio fallback
      }
    }
    this.playFallbackBeep(name);
  }

  private playFallbackBeep(name: SfxName) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = name === 'miss' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(
      name === 'bell1' || name === 'bell3' ? 880 : name === 'bagThud' ? 110 : 420,
      now
    );
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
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

  public vibrate(pattern: number | number[] = 35) {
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

  public playBell(strikes: 1 | 3 = 1) {
    this.playSfx(strikes === 1 ? 'bell1' : 'bell3');
    this.vibrate(strikes === 1 ? 60 : [60, 60, 60]);
  }

  public playClapper() {
    this.playSfx('clapper');
    this.vibrate([30, 40, 30]);
  }

  public playMittPop() {
    this.playSfx('mittPop');
    this.vibrate(22);
  }

  public playBagThud() {
    this.playSfx('bagThud');
    this.vibrate(32);
  }

  public playWhoosh() {
    this.playSfx('whoosh');
  }

  public playSuccessChime() {
    this.playSfx('success');
    this.vibrate(28);
  }

  public playMissThud() {
    this.playSfx('miss');
    this.vibrate([50, 30, 50]);
  }

  /** Instant audio verification button for Android & Web */
  public testAudio(lang: Lang, voiceLang: VoiceCoachLang) {
    this.unlock();
    const prevEn = this.enabled;
    const prevVoice = this.voiceEnabled;
    this.enabled = true;
    this.voiceEnabled = true;
    this.playBell(1);
    window.setTimeout(() => {
      this.speak(
        'الصوت يعمل بنجاح! واحد، اثنان، هوك أمامي',
        'Audio active! One, two, lead hook',
        voiceLang || (lang === 'ar' ? 'ar' : 'en')
      );
      this.enabled = prevEn;
      this.voiceEnabled = prevVoice;
    }, 350);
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

    const safetyMs = Math.max(1400, next.text.length * 130);
    this.safetyTimer = window.setTimeout(done, safetyMs);

    try {
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  }

  /** Native Capacitor Android TTS first, then AndroidTTS bridge, then queued Web SpeechSynthesis */
  public speak(textAr: string, textEn: string, voiceLang: VoiceCoachLang) {
    if (!this.voiceEnabled || typeof window === 'undefined') return;

    const now = performance.now();
    if (now - this.lastSpokenAt < 180 && this.ttsQueue.length > 1) return;
    this.lastSpokenAt = now;

    const combinedText =
      voiceLang === 'ar'
        ? textAr
        : voiceLang === 'en'
        ? textEn
        : `${textEn}. ${textAr}`;
    const primaryLang = voiceLang === 'en' ? 'en-US' : 'ar-SA';

    // 1. Native Capacitor Android/iOS TTS plugin (works 100% natively inside APK!)
    const capTts = window.Capacitor?.Plugins?.TextToSpeech;
    if (capTts?.speak) {
      capTts
        .speak({
          text: combinedText,
          lang: primaryLang,
          rate: 1.05,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient',
        })
        .catch(() => {});
      return;
    }

    // 2. Legacy Android WebView bridge fallback
    if (window.AndroidTTS?.speak) {
      window.AndroidTTS.speak(combinedText);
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

    this.stopSpeech();
    this.ttsQueue = segments;
    this.flushQueue();
  }
}

export const audioEngine = new BoxingAudioEngine();
