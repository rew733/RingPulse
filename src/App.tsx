import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ArenaViewport } from './components/ArenaViewport';
import { ControlDock } from './components/ControlDock';
import { ProfileSetupPanel } from './components/ProfileSetupPanel';
import {
  ARCHETYPE_PROFILES,
  BOXING_MOVES,
  HEAVY_BAG_PHASES,
  PRESET_COMBOS,
} from './data/boxingData';
import { useCameraTracker } from './hooks/useCameraTracker';
import { BoxingSceneEngine } from './three/BoxingSceneEngine';
import type {
  ActiveStickAttack,
  ArenaSubMode,
  ComboDefinition,
  HeavyBagPhase,
  MainSection,
  MoveId,
  ReflexSubMode,
  SessionRecord,
  StickAttackType,
  TacticsArchetype,
  TrainingMode,
  TrainingSettings,
} from './types/boxing';
import { audioEngine } from './utils/audioEngine';

const STORAGE_SETTINGS_KEY = 'ringpulse_settings_v1';
const STORAGE_HISTORY_KEY = 'ringpulse_history_v1';
const STORAGE_COMBOS_KEY = 'ringpulse_custom_combos_v1';

const DEFAULT_SETTINGS: TrainingSettings = {
  lang: 'ar',
  stance: 'orthodox',
  skin: 'athletic',
  arena: 'championship',
  cameraPreset: 'front',
  roundSeconds: 180,
  restSeconds: 45,
  totalRounds: 3,
  tempoSpeed: 1.0,
  soundEnabled: true,
  voiceCoachEnabled: true,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function moveToSide(move: Exclude<MoveId, 'idle'>): 'left' | 'right' {
  if (
    move === 'jab' ||
    move === 'lead_hook' ||
    move === 'lead_uppercut' ||
    move === 'body_left'
  ) {
    return 'left';
  }
  return 'right';
}

export default function App() {
  const [settings, setSettings] = useState<TrainingSettings>(() =>
    loadJson(STORAGE_SETTINGS_KEY, DEFAULT_SETTINGS)
  );
  const [customCombos, setCustomCombos] = useState<ComboDefinition[]>(() =>
    loadArray<ComboDefinition>(STORAGE_COMBOS_KEY)
  );
  const [history, setHistory] = useState<SessionRecord[]>(() =>
    loadArray<SessionRecord>(STORAGE_HISTORY_KEY)
  );

  const [section, setSection] = useState<MainSection>('arena');
  const [arenaSubMode, setArenaSubMode] = useState<ArenaSubMode>('shadow');
  const [reflexSubMode, setReflexSubMode] = useState<ReflexSubMode>('sticks');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [selectedComboId, setSelectedComboId] = useState<string>('auto');
  const [heavyBagPhase, setHeavyBagPhase] = useState<HeavyBagPhase>('power');
  const [tacticsArchetype, setTacticsArchetype] = useState<TacticsArchetype>('pressure');

  // Session runtime state
  const [sessionRunning, setSessionRunning] = useState(false);
  const [isRestPhase, setIsRestPhase] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(settings.roundSeconds);
  const [activeComboMoves, setActiveComboMoves] = useState<Exclude<MoveId, 'idle'>[]>([
    'jab',
    'cross',
    'lead_hook',
  ]);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeCueTitle, setActiveCueTitle] = useState<string>('جاهز للنزال · 1-2-3');
  const [activeCueSub, setActiveCueSub] = useState<string>(
    'اضغط "ابدأ الجولة" أو جرّب اللكمات مباشرة أسفل الحلبة'
  );
  const [feedbackFlash, setFeedbackFlash] = useState<{
    text: string;
    tone: 'success' | 'danger' | 'neutral';
  } | null>(null);

  const [liveStats, setLiveStats] = useState({
    strikes: 0,
    dodges: 0,
    hitsTaken: 0,
    bestReactionMs: null as number | null,
  });

  // Combo Lab state
  const [labSequence, setLabSequence] = useState<Exclude<MoveId, 'idle'>[]>([
    'jab',
    'cross',
    'slip_right',
    'rear_uppercut',
    'lead_hook',
  ]);
  const [labName, setLabName] = useState('');
  const [activeLabMove, setActiveLabMove] = useState<Exclude<MoveId, 'idle'> | null>('jab');

  // Custom GLB state
  const [customModelName, setCustomModelName] = useState<string | null>(null);
  const [glbStatus, setGlbStatus] = useState<string | null>(null);

  const allCombos = useMemo(() => [...customCombos, ...PRESET_COMBOS], [customCombos]);

  const activeMode: TrainingMode = useMemo(() => {
    if (section === 'lab') return 'lab';
    if (section === 'reflex') return reflexSubMode;
    return arenaSubMode;
  }, [section, arenaSubMode, reflexSubMode]);

  // Refs for persistent Three.js engine and real-time timers
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BoxingSceneEngine | null>(null);
  const flashTimerRef = useRef<number>(0);
  const stickAttackRef = useRef<ActiveStickAttack | null>(null);
  const sessionStartRef = useRef<number>(0);
  const liveStatsRef = useRef(liveStats);
  liveStatsRef.current = liveStats;
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;
  const activeComboRef = useRef(activeComboMoves);
  activeComboRef.current = activeComboMoves;
  const activeStepRef = useRef(activeStepIndex);
  activeStepRef.current = activeStepIndex;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sessionRunningRef = useRef(sessionRunning);
  sessionRunningRef.current = sessionRunning;

  const showFlash = useCallback(
    (text: string, tone: 'success' | 'danger' | 'neutral' = 'neutral') => {
      setFeedbackFlash({ text, tone });
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFeedbackFlash(null), 1100);
    },
    []
  );

  // Sync document lang/dir + localStorage + audio settings
  useEffect(() => {
    document.documentElement.lang = settings.lang;
    document.documentElement.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    audioEngine.setEnabled(settings.soundEnabled);
    audioEngine.setVoiceEnabled(settings.voiceCoachEnabled);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMBOS_KEY, JSON.stringify(customCombos));
    } catch {
      // ignore
    }
  }, [customCombos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  // Update round clock preview when settings change and session isn't running
  useEffect(() => {
    if (!sessionRunning) {
      setSecondsLeft(settings.roundSeconds);
      setCurrentRound(1);
      setIsRestPhase(false);
    }
  }, [settings.roundSeconds, sessionRunning]);

  // Helper to pick next combo based on mode
  const pickNextCombo = useCallback((): ComboDefinition => {
    if (selectedComboId !== 'auto') {
      const found = allCombos.find((c) => c.id === selectedComboId);
      if (found) return found;
    }
    if (activeModeRef.current === 'tactics') {
      const pool = allCombos.filter((c) => c.archetype === tacticsArchetype);
      if (pool.length > 0) return pool[Math.floor(Math.random() * pool.length)];
    }
    if (activeModeRef.current === 'heavybag') {
      const phaseCombos = HEAVY_BAG_PHASES[heavyBagPhase].combos;
      const picked = phaseCombos[Math.floor(Math.random() * phaseCombos.length)];
      return {
        id: 'bag-auto',
        nameAr: HEAVY_BAG_PHASES[heavyBagPhase].nameAr,
        nameEn: HEAVY_BAG_PHASES[heavyBagPhase].nameEn,
        level: 'intermediate',
        moves: picked,
      };
    }
    return allCombos[Math.floor(Math.random() * allCombos.length)];
  }, [allCombos, selectedComboId, tacticsArchetype, heavyBagPhase]);

  // Advance Mitt Target smoothly
  const presentMittStep = useCallback((moves: Exclude<MoveId, 'idle'>[], idx: number) => {
    const mv = moves[idx] ?? 'jab';
    const def = BOXING_MOVES[mv];
    const side = moveToSide(mv);
    engineRef.current?.setMittPrompt(mv, def.code, side);
    setActiveStepIndex(idx);
    setActiveCueTitle(
      settingsRef.current.lang === 'ar'
        ? `اضرب الكف: ${def.nameAr} (${def.code})`
        : `Hit Mitt: ${def.nameEn} (${def.code})`
    );
  }, []);

  // Register a successful Strike (from 3D click, keyboard 1-6, button, or Camera impulse)
  const registerStrike = useCallback(
    (move?: Exclude<MoveId, 'idle'>, sideOverride?: 'left' | 'right') => {
      const mode = activeModeRef.current;
      const lang = settingsRef.current.lang;

      // Check if counter window is open in Dodge & Counter mode
      const atk = stickAttackRef.current;
      if (mode === 'counter' && atk && atk.counterWindowOpen && atk.counterMove) {
        const cmv = atk.counterMove;
        const side = sideOverride ?? moveToSide(cmv);
        engineRef.current?.triggerMove(cmv);
        engineRef.current?.triggerMittHit(side);
        audioEngine.playMittPop();
        const reactionMs = Math.max(140, Math.round(performance.now() - atk.spawnedAt));
        atk.counterWindowOpen = false;
        setLiveStats((prev) => ({
          ...prev,
          strikes: prev.strikes + 1,
          bestReactionMs:
            prev.bestReactionMs === null
              ? reactionMs
              : Math.min(prev.bestReactionMs, reactionMs),
        }));
        showFlash(
          lang === 'ar'
            ? `كاونتر مثالي! (${reactionMs}ms)`
            : `Clean Counter! (${reactionMs}ms)`,
          'success'
        );
        return;
      }

      const targetMove =
        move ??
        activeComboRef.current[activeStepRef.current] ??
        (sideOverride === 'right' ? 'cross' : 'jab');

      engineRef.current?.triggerMove(targetMove);
      setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

      if (mode === 'heavybag') {
        const power =
          targetMove === 'cross' || targetMove === 'rear_hook' || targetMove === 'rear_uppercut'
            ? 1.25
            : 0.92;
        const lateral =
          targetMove === 'lead_hook' || targetMove === 'body_left'
            ? 0.9
            : targetMove === 'rear_hook'
            ? -0.9
            : 0;
        engineRef.current?.strikeHeavyBag(power, lateral);
        audioEngine.playBagThud();
        showFlash(
          lang === 'ar' ? BOXING_MOVES[targetMove].nameAr : BOXING_MOVES[targetMove].nameEn,
          'neutral'
        );
        return;
      }

      if (mode === 'mitts') {
        const side = sideOverride ?? moveToSide(targetMove);
        engineRef.current?.triggerMittHit(side);
        audioEngine.playMittPop();

        const moves = activeComboRef.current;
        const nextIdx = activeStepRef.current + 1;
        if (nextIdx < moves.length) {
          presentMittStep(moves, nextIdx);
        } else {
          showFlash(lang === 'ar' ? 'كومبو مكتمل!' : 'Combo Complete!', 'success');
          const next = pickNextCombo();
          const punchMoves = next.moves.filter(
            (m) => BOXING_MOVES[m].category === 'punch' || BOXING_MOVES[m].category === 'body'
          );
          const cleanMoves: Exclude<MoveId, 'idle'>[] =
            punchMoves.length > 0 ? punchMoves : ['jab', 'cross', 'lead_hook'];
          setActiveComboMoves(cleanMoves);
          presentMittStep(cleanMoves, 0);
        }
        return;
      }

      // Shadowboxing / Lab manual strike preview
      audioEngine.playMittPop();
      setActiveCueTitle(
        lang === 'ar'
          ? `${BOXING_MOVES[targetMove].nameAr} (${BOXING_MOVES[targetMove].code})`
          : `${BOXING_MOVES[targetMove].nameEn} (${BOXING_MOVES[targetMove].code})`
      );
      setActiveCueSub(
        lang === 'ar' ? BOXING_MOVES[targetMove].tipAr : BOXING_MOVES[targetMove].tipEn
      );
    },
    [pickNextCombo, presentMittStep, showFlash]
  );

  // Register a Dodge (from Camera Head Tracking, buttons, or keys A/S/D)
  const registerDodge = useCallback(
    (dodge: 'slip_left' | 'slip_right' | 'roll_left') => {
      const lang = settingsRef.current.lang;
      engineRef.current?.triggerMove(dodge);

      const atk = stickAttackRef.current;
      if (!atk || atk.resolved !== 'pending') {
        showFlash(
          lang === 'ar' ? BOXING_MOVES[dodge].nameAr : BOXING_MOVES[dodge].nameEn,
          'neutral'
        );
        return;
      }

      const matched =
        (atk.type === 'left_high' && dodge === 'slip_right') ||
        (atk.type === 'right_high' && dodge === 'slip_left') ||
        (atk.type === 'overhead_duck' && dodge === 'roll_left');

      if (matched) {
        atk.resolved = 'dodged';
        const reactionMs = Math.max(120, Math.round(performance.now() - atk.spawnedAt));
        audioEngine.playSuccessChime();
        setLiveStats((prev) => ({
          ...prev,
          dodges: prev.dodges + 1,
          bestReactionMs:
            prev.bestReactionMs === null
              ? reactionMs
              : Math.min(prev.bestReactionMs, reactionMs),
        }));

        if (activeModeRef.current === 'counter') {
          const counterMove: Exclude<MoveId, 'idle'> =
            dodge === 'slip_right' ? 'cross' : dodge === 'slip_left' ? 'lead_hook' : 'rear_uppercut';
          atk.counterMove = counterMove;
          atk.counterWindowOpen = true;
          atk.spawnedAt = performance.now();
          engineRef.current?.setMittPrompt(
            counterMove,
            BOXING_MOVES[counterMove].code,
            moveToSide(counterMove)
          );
          showFlash(
            lang === 'ar'
              ? `تفادي رائع! رد الآن بـ ${BOXING_MOVES[counterMove].nameAr}`
              : `Clean Slip! Counter with ${BOXING_MOVES[counterMove].nameEn}`,
            'success'
          );
        } else {
          showFlash(
            lang === 'ar' ? `تفادي ناجح (${reactionMs}ms)` : `Clean Evade (${reactionMs}ms)`,
            'success'
          );
        }
      } else {
        showFlash(
          lang === 'ar' ? 'اتجاه خاطئ — انتبه للعصا!' : 'Wrong direction!',
          'danger'
        );
      }
    },
    [showFlash]
  );

  // Camera Referee Hook
  const { videoRef, overlayCanvasRef, cameraState, startCamera, stopCamera, calibrate } =
    useCameraTracker({
      onPunchImpulse: (side) => {
        if (activeModeRef.current === 'mitts' || activeModeRef.current === 'heavybag' || activeModeRef.current === 'counter') {
          registerStrike(undefined, side);
        }
      },
      onHeadZoneChange: (zone) => {
        if (zone === 'left') registerDodge('slip_left');
        else if (zone === 'right') registerDodge('slip_right');
        else if (zone === 'duck') registerDodge('roll_left');
      },
    });

  // Mount persistent Three.js BoxingSceneEngine ONCE
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const engine = new BoxingSceneEngine(el, {
      onInteractiveHit: (tag) => {
        if (tag === 'mitt_left') registerStrike(undefined, 'left');
        else if (tag === 'mitt_right') registerStrike(undefined, 'right');
        else if (tag === 'heavy_bag') registerStrike('cross');
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [registerStrike]);

  // Sync visual settings into Three.js engine without tearing down canvas
  useEffect(() => {
    engineRef.current?.setArenaTheme(settings.arena);
  }, [settings.arena]);

  useEffect(() => {
    engineRef.current?.setStance(settings.stance);
  }, [settings.stance]);

  useEffect(() => {
    engineRef.current?.setSkin(settings.skin);
  }, [settings.skin]);

  useEffect(() => {
    engineRef.current?.setSpeed(settings.tempoSpeed);
  }, [settings.tempoSpeed]);

  useEffect(() => {
    engineRef.current?.setCameraPreset(settings.cameraPreset);
  }, [settings.cameraPreset]);

  // Sync active training mode to 3D props + smart camera preset
  useEffect(() => {
    engineRef.current?.setTrainingMode(activeMode);
    if (activeMode === 'mitts' || activeMode === 'sticks' || activeMode === 'counter') {
      engineRef.current?.setCameraPreset('pov');
      setSettings((s) => (s.cameraPreset === 'pov' ? s : { ...s, cameraPreset: 'pov' }));
    } else if (activeMode === 'heavybag') {
      engineRef.current?.setCameraPreset('corner');
      setSettings((s) => (s.cameraPreset === 'corner' ? s : { ...s, cameraPreset: 'corner' }));
    } else if (activeMode === 'shadow' || activeMode === 'lab' || activeMode === 'tactics') {
      engineRef.current?.setCameraPreset('front');
      setSettings((s) => (s.cameraPreset === 'front' ? s : { ...s, cameraPreset: 'front' }));
    }

    if (activeMode === 'mitts') {
      presentMittStep(activeComboRef.current, 0);
    } else if (activeMode === 'tactics') {
      const arch = ARCHETYPE_PROFILES[tacticsArchetype];
      setActiveCueTitle(settings.lang === 'ar' ? arch.nameAr : arch.nameEn);
      setActiveCueSub(settings.lang === 'ar' ? arch.cueAr : arch.cueEn);
    }
  }, [activeMode, presentMittStep, tacticsArchetype, settings.lang]);

  // Ensure Three.js canvas resizes cleanly when returning from Profile view
  useEffect(() => {
    if (section !== 'profile') {
      const id = window.setTimeout(() => engineRef.current?.handleResize(), 40);
      return () => clearTimeout(id);
    }
  }, [section]);

  // Save completed session record
  const logCompletedSession = useCallback(() => {
    const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const st = liveStatsRef.current;
    if (durationSec < 4 && st.strikes === 0 && st.dodges === 0) return;

    const totalReflex = st.dodges + st.hitsTaken;
    const accuracy = totalReflex > 0 ? Math.round((st.dodges / totalReflex) * 100) : 100;

    const record: SessionRecord = {
      id: `${Date.now()}`,
      dateIso: new Date().toISOString(),
      mode: activeModeRef.current,
      durationSec,
      strikes: st.strikes,
      dodges: st.dodges,
      hitsTaken: st.hitsTaken,
      bestReactionMs: st.bestReactionMs,
      accuracy,
    };
    setHistory((prev) => [record, ...prev].slice(0, 30));
  }, []);

  // Start / Stop session toggle
  const toggleSession = useCallback(() => {
    if (sessionRunningRef.current) {
      setSessionRunning(false);
      setIsRestPhase(false);
      stickAttackRef.current = null;
      engineRef.current?.setStickAttack(null, 0);
      audioEngine.playBell(3);
      logCompletedSession();
      return;
    }

    if (section === 'profile') {
      setSection('arena');
    }

    sessionStartRef.current = Date.now();
    setLiveStats({ strikes: 0, dodges: 0, hitsTaken: 0, bestReactionMs: null });
    setCurrentRound(1);
    setIsRestPhase(false);
    setSecondsLeft(settings.roundSeconds);
    setSessionRunning(true);
    audioEngine.playBell(1);

    const first = pickNextCombo();
    setActiveComboMoves(first.moves);
    setActiveStepIndex(0);
    if (activeModeRef.current === 'mitts') {
      presentMittStep(first.moves, 0);
    }
  }, [logCompletedSession, pickNextCombo, presentMittStep, section, settings.roundSeconds]);

  // Master Round Countdown Clock (1s tick)
  useEffect(() => {
    if (!sessionRunning) return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === 11 && !isRestPhase) {
          audioEngine.playClapper();
        }
        if (prev <= 1) {
          if (!isRestPhase) {
            // Round finished
            audioEngine.playBell(3);
            if (currentRound >= settings.totalRounds) {
              setSessionRunning(false);
              logCompletedSession();
              showFlash(
                settings.lang === 'ar' ? 'انتهت الجلسة بنجاح!' : 'Workout Complete!',
                'success'
              );
              return settings.roundSeconds;
            }
            setIsRestPhase(true);
            showFlash(
              settings.lang === 'ar' ? 'استراحة بين الجولات' : 'Rest Between Rounds',
              'neutral'
            );
            return settings.restSeconds;
          } else {
            // Rest finished -> start next round
            setIsRestPhase(false);
            setCurrentRound((r) => r + 1);
            audioEngine.playBell(1);
            return settings.roundSeconds;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    sessionRunning,
    isRestPhase,
    currentRound,
    settings.totalRounds,
    settings.roundSeconds,
    settings.restSeconds,
    settings.lang,
    logCompletedSession,
    showFlash,
  ]);

  // Automated Training Choreography Loop (Shadowboxing, Heavy Bag, Tactical)
  useEffect(() => {
    if (!sessionRunning || isRestPhase) return;
    if (activeMode !== 'shadow' && activeMode !== 'heavybag' && activeMode !== 'tactics') return;

    let cancelled = false;
    let stepTimer = 0;

    const runComboCycle = () => {
      if (cancelled) return;
      const combo = pickNextCombo();
      setActiveComboMoves(combo.moves);

      const title = settingsRef.current.lang === 'ar' ? combo.nameAr : combo.nameEn;
      setActiveCueTitle(title);

      if (activeMode === 'heavybag') {
        const phaseInfo = HEAVY_BAG_PHASES[heavyBagPhase];
        setActiveCueSub(settingsRef.current.lang === 'ar' ? phaseInfo.cueAr : phaseInfo.cueEn);
      } else if (activeMode === 'tactics') {
        const arch = ARCHETYPE_PROFILES[tacticsArchetype];
        setActiveCueSub(settingsRef.current.lang === 'ar' ? arch.cueAr : arch.cueEn);
      } else {
        setActiveCueSub(
          combo.moves
            .map((m) =>
              settingsRef.current.lang === 'ar' ? BOXING_MOVES[m].nameAr : BOXING_MOVES[m].nameEn
            )
            .join(' · ')
        );
      }

      // Speak voice callout for combo
      const spoken = combo.moves.map((m) => BOXING_MOVES[m].code).join(', ');
      audioEngine.speak(spoken, settingsRef.current.lang);

      let idx = 0;
      const paceFactor =
        activeMode === 'heavybag'
          ? HEAVY_BAG_PHASES[heavyBagPhase].tempoMultiplier * settingsRef.current.tempoSpeed
          : settingsRef.current.tempoSpeed;

      const stepNext = () => {
        if (cancelled) return;
        if (idx >= combo.moves.length) {
          // Brief recovery pause between combos
          stepTimer = window.setTimeout(runComboCycle, Math.max(650, 1250 / paceFactor));
          return;
        }
        const mv = combo.moves[idx];
        setActiveStepIndex(idx);
        engineRef.current?.triggerMove(mv);

        if (activeMode === 'heavybag') {
          const isRear = mv === 'cross' || mv === 'rear_hook' || mv === 'rear_uppercut';
          engineRef.current?.strikeHeavyBag(isRear ? 1.25 : 0.9, mv === 'lead_hook' ? 0.85 : 0);
          audioEngine.playBagThud();
        } else {
          audioEngine.playWhoosh();
        }

        setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

        const dur = (BOXING_MOVES[mv].durationMs + 130) / Math.max(0.35, paceFactor);
        idx++;
        stepTimer = window.setTimeout(stepNext, dur);
      };

      stepNext();
    };

    runComboCycle();
    return () => {
      cancelled = true;
      clearTimeout(stepTimer);
    };
  }, [sessionRunning, isRestPhase, activeMode, heavyBagPhase, tacticsArchetype, pickNextCombo]);

  // 3D Sparring Sticks & Dodge-and-Counter Reflex Loop
  useEffect(() => {
    if (!sessionRunning || isRestPhase) return;
    if (activeMode !== 'sticks' && activeMode !== 'counter') return;

    let cancelled = false;
    let raf = 0;
    let nextSpawnTime = performance.now() + 900;

    const attackTypes: StickAttackType[] = ['left_high', 'right_high', 'overhead_duck'];

    const loop = (now: number) => {
      if (cancelled) return;
      raf = requestAnimationFrame(loop);

      const atk = stickAttackRef.current;
      if (!atk) {
        if (now >= nextSpawnTime) {
          const type = attackTypes[Math.floor(Math.random() * attackTypes.length)];
          const requiredDodge =
            type === 'left_high'
              ? 'slip_right'
              : type === 'right_high'
              ? 'slip_left'
              : 'roll_left';
          stickAttackRef.current = {
            type,
            requiredDodge,
            progress: 0,
            resolved: 'pending',
            spawnedAt: now,
          };
          audioEngine.playWhoosh();
          const lang = settingsRef.current.lang;
          const label =
            type === 'left_high'
              ? lang === 'ar'
                ? 'عصا يسار قادمة — تفادَ يمين (D)'
                : 'Left Stick Incoming — Slip Right (D)'
              : type === 'right_high'
              ? lang === 'ar'
                ? 'عصا يمين قادمة — تفادَ يسار (A)'
                : 'Right Stick Incoming — Slip Left (A)'
              : lang === 'ar'
              ? 'ضربة علوية — انخفض الآن (S)'
              : 'Overhead Sweep — Duck Now (S)';
          setActiveCueTitle(label);
          setActiveComboMoves([]);
        }
        return;
      }

      const travelMs = 1150 / Math.max(0.55, settingsRef.current.tempoSpeed);
      atk.progress = (now - atk.spawnedAt) / travelMs;
      engineRef.current?.setStickAttack(atk.type, atk.progress);

      if (atk.progress >= 1.0) {
        if (atk.resolved === 'pending') {
          atk.resolved = 'hit';
          audioEngine.playMissThud();
          setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
          showFlash(
            settingsRef.current.lang === 'ar' ? 'إصابة! حافظ على حركة الرأس' : 'Tagged! Keep moving your head',
            'danger'
          );
        }
        // Keep stick retracted and schedule next wave (longer pause if counter window opened)
        if (!atk.counterWindowOpen || now - atk.spawnedAt > 1700) {
          stickAttackRef.current = null;
          engineRef.current?.setStickAttack(null, 0);
          nextSpawnTime = now + Math.max(700, 1400 / settingsRef.current.tempoSpeed);
        }
      }
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stickAttackRef.current = null;
      engineRef.current?.setStickAttack(null, 0);
    };
  }, [sessionRunning, isRestPhase, activeMode, showFlash]);

  // Global Keyboard Shortcuts (1–6 strikes, A/S/D dodges, Space hit, H hide dock)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'h') {
        setDockCollapsed((c) => !c);
        return;
      }
      if (key === '1') registerStrike('jab', 'left');
      else if (key === '2') registerStrike('cross', 'right');
      else if (key === '3') registerStrike('lead_hook', 'left');
      else if (key === '4') registerStrike('rear_hook', 'right');
      else if (key === '5') registerStrike('lead_uppercut', 'left');
      else if (key === '6') registerStrike('rear_uppercut', 'right');
      else if (key === ' ') {
        e.preventDefault();
        registerStrike();
      } else if (key === 'a') registerDodge('slip_left');
      else if (key === 'd') registerDodge('slip_right');
      else if (key === 's') registerDodge('roll_left');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerStrike, registerDodge]);

  // Combo Lab Playback
  const playLabCombo = useCallback(() => {
    if (labSequence.length === 0) return;
    setActiveComboMoves(labSequence);
    let i = 0;

    const runStep = () => {
      if (i >= labSequence.length) return;
      const mv = labSequence[i];
      setActiveStepIndex(i);
      setActiveLabMove(mv);
      engineRef.current?.triggerMove(mv);
      audioEngine.playWhoosh();
      setActiveCueTitle(
        settings.lang === 'ar'
          ? `${BOXING_MOVES[mv].nameAr} (${BOXING_MOVES[mv].code})`
          : `${BOXING_MOVES[mv].nameEn} (${BOXING_MOVES[mv].code})`
      );
      const dur = (BOXING_MOVES[mv].durationMs + 160) / Math.max(0.3, settings.tempoSpeed);
      i++;
      window.setTimeout(runStep, dur);
    };
    runStep();
  }, [labSequence, settings.lang, settings.tempoSpeed]);

  const saveLabCombo = useCallback(() => {
    if (labSequence.length === 0) return;
    const codeStr = labSequence.map((m) => BOXING_MOVES[m].code).join('-');
    const cleanName = labName.trim() || (settings.lang === 'ar' ? `كومبو ${codeStr}` : `Combo ${codeStr}`);
    const newCombo: ComboDefinition = {
      id: `custom-${Date.now()}`,
      nameAr: cleanName,
      nameEn: cleanName,
      level: 'pro',
      moves: [...labSequence],
      isCustom: true,
    };
    setCustomCombos((prev) => [newCombo, ...prev]);
    setSelectedComboId(newCombo.id);
    setLabName('');
    showFlash(
      settings.lang === 'ar' ? 'تم حفظ الكومبو في مكتبتك!' : 'Combo saved to library!',
      'success'
    );
  }, [labSequence, labName, settings.lang, showFlash]);

  // Custom GLB Upload
  const handleUploadGlb = useCallback(async (file: File) => {
    if (!engineRef.current) return;
    setGlbStatus(settings.lang === 'ar' ? 'جاري تحميل المجسم ثلاثي الأبعاد...' : 'Loading 3D model...');
    try {
      const name = await engineRef.current.loadCustomGlb(file);
      setCustomModelName(name);
      setGlbStatus(
        settings.lang === 'ar'
          ? `تم تحميل ${name} بنجاح داخل الحلبة`
          : `Loaded ${name} inside the ring`
      );
    } catch {
      setGlbStatus(
        settings.lang === 'ar'
          ? 'تعذر قراءة ملف GLB — تأكد من سلامة الملف'
          : 'Could not parse GLB file'
      );
    }
  }, [settings.lang]);

  const handleResetGlb = useCallback(() => {
    engineRef.current?.clearCustomGlb();
    setCustomModelName(null);
    setGlbStatus(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<TrainingSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090B0E] text-[#F4F5F7] overflow-hidden">
      <TopBar
        lang={settings.lang}
        section={section}
        onSelectSection={setSection}
        sessionRunning={sessionRunning}
        onToggleSession={toggleSession}
      />

      {/* Keep 3D Arena mounted at all times so WebGL context & models never flicker on tab switch */}
      <main className={`flex-1 flex flex-col relative min-h-0 ${section === 'profile' ? 'hidden' : 'flex'}`}>
        <ArenaViewport
          canvasMountRef={canvasMountRef}
          videoRef={videoRef}
          overlayCanvasRef={overlayCanvasRef}
          lang={settings.lang}
          arenaTheme={settings.arena}
          mode={activeMode}
          sessionRunning={sessionRunning}
          isRestPhase={isRestPhase}
          currentRound={currentRound}
          totalRounds={settings.totalRounds}
          secondsLeft={secondsLeft}
          activeComboMoves={activeComboMoves}
          activeStepIndex={activeStepIndex}
          activeCueTitle={activeCueTitle}
          activeCueSub={activeCueSub}
          feedbackFlash={feedbackFlash}
          heavyBagPhase={heavyBagPhase}
          liveStats={liveStats}
          cameraState={cameraState}
          onCalibrateCamera={calibrate}
          onStopCamera={stopCamera}
          customModelName={customModelName}
        />

        <ControlDock
          lang={settings.lang}
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          section={section}
          arenaSubMode={arenaSubMode}
          onSelectArenaSubMode={setArenaSubMode}
          reflexSubMode={reflexSubMode}
          onSelectReflexSubMode={setReflexSubMode}
          combos={allCombos}
          selectedComboId={selectedComboId}
          onSelectCombo={setSelectedComboId}
          heavyBagPhase={heavyBagPhase}
          onSelectHeavyBagPhase={setHeavyBagPhase}
          tacticsArchetype={tacticsArchetype}
          onSelectTacticsArchetype={setTacticsArchetype}
          tempoSpeed={settings.tempoSpeed}
          onChangeTempo={(tempoSpeed) => updateSettings({ tempoSpeed })}
          stance={settings.stance}
          onChangeStance={(stance) => updateSettings({ stance })}
          skin={settings.skin}
          onChangeSkin={(skin) => updateSettings({ skin })}
          cameraPreset={settings.cameraPreset}
          onChangeCameraPreset={(cameraPreset) => updateSettings({ cameraPreset })}
          soundEnabled={settings.soundEnabled}
          onToggleSound={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          cameraActive={cameraState.active}
          onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
          onTriggerManualStrike={(mv) => registerStrike(mv)}
          onTriggerManualDodge={registerDodge}
          labSequence={labSequence}
          labName={labName}
          onChangeLabName={setLabName}
          onAddLabMove={(mv) => {
            setLabSequence((prev) => [...prev, mv]);
            setActiveLabMove(mv);
            engineRef.current?.triggerMove(mv);
          }}
          onClearLab={() => setLabSequence([])}
          onPopLabMove={() => setLabSequence((prev) => prev.slice(0, -1))}
          onPlayLabCombo={playLabCombo}
          onSaveLabCombo={saveLabCombo}
          activeLabMove={activeLabMove}
        />
      </main>

      {section === 'profile' && (
        <ProfileSetupPanel
          settings={settings}
          onUpdateSettings={updateSettings}
          history={history}
          onClearHistory={() => setHistory([])}
          cameraActive={cameraState.active}
          cameraError={cameraState.error}
          onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
          customModelName={customModelName}
          onUploadGlb={handleUploadGlb}
          onResetGlb={handleResetGlb}
          glbStatus={glbStatus}
        />
      )}
    </div>
  );
}
