import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type {
  ConditioningHudState,
  ConditioningPreset,
  FightIqHudState,
  FightIqScenarioId,
  MoveId,
  ReactionHudState,
  TrainingMode,
  TrainingSettings,
  WarmupHudState,
  WarmupRoutineId,
} from '../types/boxing';
import { CONDITIONING_PROGRAMS, REACTION_CUES } from '../data/appConfig';
import { FIGHT_IQ_SCENARIOS, WARMUP_ROUTINES } from '../data/newDrillsData';
import type { BoxingSceneEngine } from '../three/BoxingSceneEngine';
import { audioEngine } from '../utils/audioEngine';

interface LiveStatsShape {
  strikes: number;
  dodges: number;
  hitsTaken: number;
  guardDrops: number;
  exactMatches: number;
  bestReactionMs: number | null;
}

interface UseDrillEnginesOptions {
  sessionRunning: boolean;
  isRestPhase: boolean;
  activeMode: TrainingMode;
  settings: Pick<
    TrainingSettings,
    | 'metronomeEnabled'
    | 'metronomeBpm'
    | 'metronomeBeatsPerBar'
    | 'championshipFinisherBoost'
  >;
  isChampionshipFinisher?: boolean;
  onMetronomeBeat?: (beatIndex: number, effectiveBpm: number) => void;
  settingsRef: MutableRefObject<TrainingSettings>;
  cameraActiveRef: MutableRefObject<boolean>;
  sceneRef: MutableRefObject<BoxingSceneEngine | null>;
  conditioningPreset: ConditioningPreset;
  warmupRoutineId: WarmupRoutineId;
  fightIqScenarioId: FightIqScenarioId;
  reactionStateRef: MutableRefObject<{
    phase: 'idle' | 'waiting' | 'burst';
    actionType: 'strike' | 'dodge';
    burstAt: number;
    resolved: boolean;
    samples: number[];
  }>;
  fightIqActiveCueRef: MutableRefObject<{
    allowedActions: string[];
    expectedKind: 'dodge' | 'strike' | 'block' | 'footwork';
    resolved: boolean;
  } | null>;
  setActiveCueTitle: Dispatch<SetStateAction<string>>;
  setActiveCueSub: Dispatch<SetStateAction<string>>;
  setReactionHud: Dispatch<SetStateAction<ReactionHudState>>;
  setConditioningHud: Dispatch<SetStateAction<ConditioningHudState>>;
  setWarmupHud: Dispatch<SetStateAction<WarmupHudState>>;
  setFightIqHud: Dispatch<SetStateAction<FightIqHudState>>;
  setLiveStats: Dispatch<SetStateAction<LiveStatsShape>>;
  showFlash: (text: string, tone: 'success' | 'danger' | 'neutral') => void;
  triggerFighterMove: (move: MoveId, windowMs?: number) => void;
}

/**
 * Encapsulates the standalone timed drill engines:
 * - BlazePod Reaction Burst loop
 * - Conditioning (Jump Rope / Tabata HIIT / Cool-Down) interval engine
 * - Pro Boxing BPM Metronome loop (60-160 BPM, 2/4-4/4 accent)
 * - Guided Warmup / Jump Rope / Cool-Down routine engine
 * - Fight IQ & Ring Scenarios tactical prompt engine
 */
export function useDrillEngines({
  sessionRunning,
  isRestPhase,
  activeMode,
  settings,
  isChampionshipFinisher = false,
  onMetronomeBeat,
  settingsRef,
  cameraActiveRef,
  sceneRef,
  conditioningPreset,
  warmupRoutineId,
  fightIqScenarioId,
  reactionStateRef,
  fightIqActiveCueRef,
  setActiveCueTitle,
  setActiveCueSub,
  setReactionHud,
  setConditioningHud,
  setWarmupHud,
  setFightIqHud,
  setLiveStats,
  showFlash,
  triggerFighterMove,
}: UseDrillEnginesOptions) {
  // 1. BlazePod Reaction Burst Loop
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'reaction') return;

    let cancelled = false;
    let timerId = 0;

    const enterStandby = () => {
      if (cancelled) return;
      reactionStateRef.current.phase = 'waiting';
      reactionStateRef.current.resolved = false;
      setReactionHud((prev) => ({ ...prev, phase: 'waiting' }));
      setActiveCueTitle(
        settingsRef.current.lang === 'ar'
          ? 'استعد... انتظر الإشارة!'
          : 'Standby... Wait for Signal!'
      );

      const waitMs = Math.round(1400 + Math.random() * 2600);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const cue = REACTION_CUES[Math.floor(Math.random() * REACTION_CUES.length)];
        const s = settingsRef.current;

        reactionStateRef.current.phase = 'burst';
        reactionStateRef.current.actionType = cue.actionType;
        reactionStateRef.current.burstAt = performance.now();
        reactionStateRef.current.resolved = false;

        setReactionHud((prev) => ({
          ...prev,
          phase: 'burst',
          tone: cue.tone,
          promptAr: cue.promptAr,
          promptEn: cue.promptEn,
          actionType: cue.actionType,
        }));
        setActiveCueTitle(s.lang === 'ar' ? cue.promptAr : cue.promptEn);

        audioEngine.playReactionBeep();
        if (s.voiceCoachEnabled) {
          audioEngine.speak(cue.speakAr, cue.speakEn, s.voiceCoachLang, true);
        }

        const burstWindowMs = Math.max(1100, Math.round(1600 / s.tempoSpeed));
        timerId = window.setTimeout(() => {
          if (cancelled) return;
          if (!reactionStateRef.current.resolved) {
            if (!cameraActiveRef.current) {
              setReactionHud((prev) => ({ ...prev, burstsDone: prev.burstsDone + 1 }));
            } else {
              audioEngine.playMissThud();
              showFlash(
                settingsRef.current.lang === 'ar' ? 'فاتت الإشارة!' : 'Missed Burst!',
                'danger'
              );
            }
          }
          enterStandby();
        }, burstWindowMs);
      }, waitMs);
    };

    enterStandby();
    return () => {
      cancelled = true;
      clearTimeout(timerId);
      reactionStateRef.current.phase = 'idle';
      setReactionHud((prev) => ({ ...prev, phase: 'idle' }));
    };
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    cameraActiveRef,
    reactionStateRef,
    setActiveCueTitle,
    setReactionHud,
    settingsRef,
    showFlash,
  ]);

  // 2. Jump Rope Warm-up, Tabata HIIT & Cooldown Conditioning Loop
  useEffect(() => {
    const steps = CONDITIONING_PROGRAMS[conditioningPreset];
    const first = steps[0];
    setConditioningHud((prev) => ({
      preset: conditioningPreset,
      exerciseAr: first.exerciseAr,
      exerciseEn: first.exerciseEn,
      subCueAr: first.subCueAr,
      subCueEn: first.subCueEn,
      isWork: first.isWork,
      intervalLeft: first.durationSec,
      intervalTotal: first.durationSec,
      stepIndex: 0,
      totalSteps: steps.length,
      caloriesKcal: sessionRunning ? prev.caloriesKcal : 0,
    }));

    if (!sessionRunning || isRestPhase || activeMode !== 'conditioning') return;

    let stepIdx = 0;
    let left = first.durationSec;
    let totalKcal = 0;

    if (settingsRef.current.voiceCoachEnabled) {
      audioEngine.speak(
        first.exerciseAr,
        first.exerciseEn,
        settingsRef.current.voiceCoachLang,
        true
      );
    }

    const id = window.setInterval(() => {
      const curStep = steps[stepIdx];
      totalKcal += curStep.kcalPerMin / 60;
      left -= 1;

      if (left === 3) {
        audioEngine.playClapper();
      }

      if (left <= 0) {
        stepIdx = (stepIdx + 1) % steps.length;
        const nextStep = steps[stepIdx];
        left = nextStep.durationSec;

        if (nextStep.isWork) {
          audioEngine.playBell(1);
        } else {
          audioEngine.playReactionBeep();
        }
        if (settingsRef.current.voiceCoachEnabled) {
          audioEngine.speak(
            nextStep.exerciseAr,
            nextStep.exerciseEn,
            settingsRef.current.voiceCoachLang,
            true
          );
        }
      }

      const activeStep = steps[stepIdx];
      setActiveCueTitle(
        settingsRef.current.lang === 'ar' ? activeStep.exerciseAr : activeStep.exerciseEn
      );
      setConditioningHud({
        preset: conditioningPreset,
        exerciseAr: activeStep.exerciseAr,
        exerciseEn: activeStep.exerciseEn,
        subCueAr: activeStep.subCueAr,
        subCueEn: activeStep.subCueEn,
        isWork: activeStep.isWork,
        intervalLeft: left,
        intervalTotal: activeStep.durationSec,
        stepIndex: stepIdx,
        totalSteps: steps.length,
        caloriesKcal: totalKcal,
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    conditioningPreset,
    setActiveCueTitle,
    setConditioningHud,
    settingsRef,
  ]);

  // 3. Boxing BPM Rhythm Metronome Loop (60-160 BPM + Final-30s Championship Speed Finisher surge up to 185 BPM)
  useEffect(() => {
    const baseBpm = Math.max(60, Math.min(160, settings.metronomeBpm));
    if (!sessionRunning || isRestPhase || !settings.metronomeEnabled) {
      onMetronomeBeat?.(-1, baseBpm);
      return;
    }

    let beat = 0;
    const beatsPerBar =
      settings.metronomeBeatsPerBar === 2 || settings.metronomeBeatsPerBar === 3
        ? settings.metronomeBeatsPerBar
        : 4;
    const boostPct = settings.championshipFinisherBoost ?? 25;
    const effectiveBpm = isChampionshipFinisher
      ? Math.min(185, Math.round(baseBpm * (1 + boostPct / 100)))
      : baseBpm;
    const intervalMs = Math.max(310, Math.round(60000 / effectiveBpm));

    const fireBeat = () => {
      const beatIndex = beat % beatsPerBar;
      audioEngine.playMetronomeTick(beatIndex === 0, isChampionshipFinisher);
      onMetronomeBeat?.(beatIndex, effectiveBpm);
      beat += 1;
    };

    fireBeat();
    const id = window.setInterval(fireBeat, intervalMs);
    return () => {
      window.clearInterval(id);
      onMetronomeBeat?.(-1, baseBpm);
    };
  }, [
    sessionRunning,
    isRestPhase,
    settings.metronomeEnabled,
    settings.metronomeBpm,
    settings.metronomeBeatsPerBar,
    settings.championshipFinisherBoost,
    isChampionshipFinisher,
    onMetronomeBeat,
  ]);

  // 4. Warmup / Jump Rope / Cool-Down Guided Routine Engine
  useEffect(() => {
    const routine = WARMUP_ROUTINES[warmupRoutineId];
    if (!routine) return;
    const first = routine.steps[0];
    setWarmupHud({
      routineId: warmupRoutineId,
      stepIndex: 0,
      totalSteps: routine.steps.length,
      titleAr: first.titleAr,
      titleEn: first.titleEn,
      cueAr: first.cueAr,
      cueEn: first.cueEn,
      bpm: first.bpm,
      stepTimeLeft: first.durationSec,
      stepDuration: first.durationSec,
    });
  }, [warmupRoutineId, setWarmupHud]);

  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'warmup') return;
    const routine = WARMUP_ROUTINES[warmupRoutineId];
    if (!routine) return;

    let stepIdx = 0;
    let timeLeft = routine.steps[0].durationSec;
    let beatCount = 0;
    let bpmTimer = 0;

    const announceStep = (idx: number) => {
      const st = routine.steps[idx];
      if (!st) return;
      setActiveCueTitle(settingsRef.current.lang === 'ar' ? st.titleAr : st.titleEn);
      setActiveCueSub(settingsRef.current.lang === 'ar' ? st.cueAr : st.cueEn);
      setWarmupHud({
        routineId: warmupRoutineId,
        stepIndex: idx,
        totalSteps: routine.steps.length,
        titleAr: st.titleAr,
        titleEn: st.titleEn,
        cueAr: st.cueAr,
        cueEn: st.cueEn,
        bpm: st.bpm,
        stepTimeLeft: st.durationSec,
        stepDuration: st.durationSec,
      });
      if (st.demoMove !== 'idle') triggerFighterMove(st.demoMove, 900);
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speak(st.titleAr, st.titleEn, settingsRef.current.voiceCoachLang, true);
      }
      clearInterval(bpmTimer);
      const intervalMs = Math.max(300, Math.round(60000 / Math.max(55, st.bpm)));
      bpmTimer = window.setInterval(() => {
        beatCount += 1;
        if (settingsRef.current.soundEnabled && warmupRoutineId === 'jumprope') {
          audioEngine.playMetronomeTick(beatCount % 4 === 1);
        }
        if (beatCount % 4 === 0 && st.demoMove !== 'idle') {
          triggerFighterMove(st.demoMove, 850);
        }
      }, intervalMs);
    };

    announceStep(0);

    const secTimer = window.setInterval(() => {
      timeLeft -= 1;
      if (timeLeft <= 0) {
        stepIdx += 1;
        if (stepIdx >= routine.steps.length) {
          stepIdx = 0;
          audioEngine.playSuccessChime();
          setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 5 }));
          showFlash(
            settingsRef.current.lang === 'ar'
              ? 'أنهيت الروتين بنجاح! +XP'
              : 'Routine Complete! +XP',
            'success'
          );
        }
        timeLeft = routine.steps[stepIdx].durationSec;
        announceStep(stepIdx);
      } else {
        setWarmupHud((prev) => ({ ...prev, stepTimeLeft: timeLeft }));
      }
    }, 1000);

    return () => {
      clearInterval(secTimer);
      clearInterval(bpmTimer);
    };
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    warmupRoutineId,
    setActiveCueSub,
    setActiveCueTitle,
    setLiveStats,
    setWarmupHud,
    settingsRef,
    showFlash,
    triggerFighterMove,
  ]);

  // 5. Fight IQ & Ring Scenarios Live Engine
  useEffect(() => {
    const sc = FIGHT_IQ_SCENARIOS[fightIqScenarioId];
    if (!sc) return;
    setFightIqHud({
      scenarioId: fightIqScenarioId,
      score: 0,
      streak: 0,
      promptsDone: 0,
      promptAr: sc.taglineAr,
      promptEn: sc.taglineEn,
      expectedKind: 'any',
      expectedActionLabelAr: '',
      expectedActionLabelEn: '',
      phase: 'idle',
      feedbackAr: '',
      feedbackEn: '',
    });
  }, [fightIqScenarioId, setFightIqHud]);

  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'fightiq') {
      fightIqActiveCueRef.current = null;
      return;
    }
    const sc = FIGHT_IQ_SCENARIOS[fightIqScenarioId];
    if (!sc) return;

    let cancelled = false;
    let timer = 0;
    let cueIdx = 0;

    const fireCue = () => {
      if (cancelled) return;
      const cue = sc.cues[cueIdx % sc.cues.length];
      cueIdx += 1;

      fightIqActiveCueRef.current = {
        allowedActions: cue.allowedActions,
        expectedKind: cue.expectedKind,
        resolved: false,
      };

      sceneRef.current?.setSparringAction(cue.opponentAction);
      if (cue.opponentMove) {
        triggerFighterMove(cue.opponentMove, 850);
      }
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speak(
          cue.coachVoiceAr,
          cue.coachVoiceEn,
          settingsRef.current.voiceCoachLang,
          true
        );
      }

      setActiveCueTitle(settingsRef.current.lang === 'ar' ? cue.promptAr : cue.promptEn);
      setFightIqHud((prev) => ({
        ...prev,
        promptAr: cue.promptAr,
        promptEn: cue.promptEn,
        expectedKind: cue.expectedKind,
        expectedActionLabelAr: cue.expectedLabelAr,
        expectedActionLabelEn: cue.expectedLabelEn,
        phase: 'cue',
        feedbackAr: '',
        feedbackEn: '',
      }));

      const windowMs = Math.max(
        1450,
        Math.round(sc.paceMs / Math.max(0.65, settingsRef.current.tempoSpeed))
      );
      timer = window.setTimeout(() => {
        if (cancelled) return;
        const active = fightIqActiveCueRef.current;
        if (active && !active.resolved) {
          active.resolved = true;
          audioEngine.playMissThud();
          setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
          setFightIqHud((prev) => ({
            ...prev,
            streak: 0,
            promptsDone: prev.promptsDone + 1,
            phase: 'miss',
            feedbackAr: `تأخرت! الإجابة: ${cue.expectedLabelAr}`,
            feedbackEn: `Too late! Expected: ${cue.expectedLabelEn}`,
          }));
        }
        sceneRef.current?.setSparringAction('idle');
        timer = window.setTimeout(fireCue, 700);
      }, windowMs);
    };

    timer = window.setTimeout(fireCue, 650);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      fightIqActiveCueRef.current = null;
    };
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    fightIqScenarioId,
    fightIqActiveCueRef,
    sceneRef,
    setActiveCueTitle,
    setFightIqHud,
    setLiveStats,
    settingsRef,
    triggerFighterMove,
  ]);
}
