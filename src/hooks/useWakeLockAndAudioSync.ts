import { useEffect } from 'react';
import type { TrainingSettings } from '../types/boxing';
import { audioEngine } from '../utils/audioEngine';

/**
 * Synchronizes screen wake-lock during active workouts, document RTL/LTR direction,
 * WebAudio/TTS coaching flags, and first-tap audio unlock for mobile & Android WebView.
 */
export function useWakeLockAndAudioSync(
  sessionRunning: boolean,
  settings: Pick<
    TrainingSettings,
    'lang' | 'soundEnabled' | 'voiceCoachEnabled' | 'voiceCalloutFormat' | 'tempoSpeed'
  >
) {
  // Keep mobile screen awake during active workouts (Wake Lock API)
  useEffect(() => {
    if (!sessionRunning) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock
      ?.request('screen')
      .then((sentinel) => {
        wakeLock = sentinel;
      })
      .catch(() => {});
    return () => {
      wakeLock?.release().catch(() => {});
    };
  }, [sessionRunning]);

  // Sync HTML dir/lang
  useEffect(() => {
    document.documentElement.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);

  // Sync audio flags, callout format (names vs 1-2-3 numbers) & native Android TTS speech rate
  useEffect(() => {
    audioEngine.setEnabled(settings.soundEnabled);
    audioEngine.setVoiceEnabled(settings.voiceCoachEnabled);
    audioEngine.setCalloutFormat(settings.voiceCalloutFormat);
    audioEngine.setRate(settings.tempoSpeed);
  }, [
    settings.soundEnabled,
    settings.voiceCoachEnabled,
    settings.voiceCalloutFormat,
    settings.tempoSpeed,
  ]);

  // Unlock Android WebView & WebAudio on very first tap anywhere
  useEffect(() => {
    const unlockOnce = () => {
      audioEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
  }, []);
}
