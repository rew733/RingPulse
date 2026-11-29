import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Flame, FlaskConical, Settings, Swords } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { ArenaViewport } from './components/ArenaViewport';
import { ControlDock } from './components/ControlDock';
import { ProfileSetupPanel } from './components/ProfileSetupPanel';
import { GuideModal } from './components/GuideModal';
import {
  ARCHETYPE_PROFILES,
  BOXING_MOVES,
  FOOT_DRILL_MOVES,
  HEAD_DRILL_MOVES,
  HEAVY_BAG_PHASES,
  PRESET_COMBOS,
} from './data/boxingData';
import { useCameraTracker } from './hooks/useCameraTracker';
import { BoxingSceneEngine } from './three/BoxingSceneEngine';
import type {
  ActiveStickAttack,
  ArenaSubMode,
  ComboDefinition,
  HeadFootFocus,
  HeadFootHudState,
  HeavyBagPhase,
  MainSection,
  MoveId,
  ReflexSubMode,
  SessionRecord,
  SparringHudState,
  StickAttackType,
  TacticsArchetype,
  TrainingMode,
  TrainingSettings,
} from './types/boxing';
import { audioEngine } from './utils/audioEngine';

const STORAGE_SETTINGS_KEY = 'ringpulse_settings_v2';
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
  voiceCoachLang: 'ar',
  audioOnlyMode: false,
  mirrorView: false,
};

const INITIAL_SPARRING_HUD: SparringHudState = {
  playerHp: 100,
  opponentHp: 100,
  score: 0,
  phase: 'idle',
  incomingAttack: null,
  statusAr: 'اضغط ابدأ لبدء نزال الاسبارنج التفاعلي',
  statusEn: 'Tap Start to begin Live AI Sparring',
};

const INITIAL_HEADFOOT_HUD: HeadFootHudState = {
  activeMove: null,
  successCount: 0,
  streak: 0,
  points: 0,
  resolved: false,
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
  const [reflexSubMode, setReflexSubMode] = useState<ReflexSubMode>('sparring');
  const [headFootFocus, setHeadFootFocus] = useState<HeadFootFocus>('both');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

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

  // Live AI Sparring & Head/Footwork HUDs
  const [sparringHud, setSparringHud] = useState<SparringHudState>(INITIAL_SPARRING_HUD);
  const [headFootHud, setHeadFootHud] = useState<HeadFootHudState>(INITIAL_HEADFOOT_HUD);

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

  // Custom FBX / GLB state
  const [customModelName, setCustomModelName] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<string | null>(null);

  const allCombos = useMemo(() => [...customCombos, ...PRESET_COMBOS], [customCombos]);

  const activeMode: TrainingMode = useMemo(() => {
    if (section === 'lab') return 'lab';
    if (section === 'reflex') return reflexSubMode;
    return arenaSubMode;
  }, [section, arenaSubMode, reflexSubMode]);

  // Persistent refs for Three.js engine and real-time loops
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BoxingSceneEngine | null>(null);
  const flashTimerRef = useRef<number>(0);
  const stickAttackRef = useRef<ActiveStickAttack | null>(null);
  const sparringAttackRef = useRef<{
    type: StickAttackType;
    requiredDodge: 'slip_left' | 'slip_right' | 'roll_left';
    spawnedAt: number;
    resolved: 'pending' | 'dodged' | 'hit';
    counterWindowUntil: number;
  } | null>(null);
  const headFootTargetRef = useRef<{
    move: Exclude<MoveId, 'idle'>;
    resolved: boolean;
  } | null>(null);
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
  const headFootFocusRef = useRef(headFootFocus);
  headFootFocusRef.current = headFootFocus;

  const showFlash = useCallback(
    (text: string, tone: 'success' | 'danger' | 'neutral' = 'neutral') => {
      setFeedbackFlash({ text, tone });
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFeedbackFlash(null), 1150);
    },
    []
  );

  // Unlock Android WebView AudioContext on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      audioEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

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

  // Register a Head & Footwork drill completion
  const registerHeadFootAction = useCallback(
    (move: Exclude<MoveId, 'idle'>) => {
      const lang = settingsRef.current.lang;
      engineRef.current?.triggerMove(move);
      const target = headFootTargetRef.current;

      if (activeModeRef.current !== 'headfoot' || !target || target.resolved) {
        showFlash(lang === 'ar' ? BOXING_MOVES[move].nameAr : BOXING_MOVES[move].nameEn, 'neutral');
        return;
      }

      if (target.move === move) {
        target.resolved = true;
        audioEngine.playSuccessChime();
        setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
        setHeadFootHud((prev) => {
          const nextStreak = prev.streak + 1;
          return {
            ...prev,
            resolved: true,
            successCount: prev.successCount + 1,
            streak: nextStreak,
            points: prev.points + 10 + Math.min(20, nextStreak * 2),
          };
        });
        showFlash(
          lang === 'ar'
            ? `أداء ممتاز! ${BOXING_MOVES[move].nameAr}`
            : `Clean! ${BOXING_MOVES[move].nameEn}`,
          'success'
        );
      } else {
        setHeadFootHud((prev) => ({ ...prev, streak: 0 }));
        audioEngine.playMissThud();
        showFlash(
          lang === 'ar'
            ? `المطلوب: ${BOXING_MOVES[target.move].nameAr}`
            : `Target: ${BOXING_MOVES[target.move].nameEn}`,
          'danger'
        );
      }
    },
    [showFlash]
  );

  // Register a Strike (from 3D click, keyboard 1-6, button, or Camera punch impulse)
  const registerStrike = useCallback(
    (move?: Exclude<MoveId, 'idle'>, sideOverride?: 'left' | 'right') => {
      const mode = activeModeRef.current;
      const lang = settingsRef.current.lang;

      // Live AI Sparring counter / offense handling
      if (mode === 'sparring') {
        const chosen = move ?? (sideOverride === 'right' ? 'cross' : 'jab');
        const sa = sparringAttackRef.current;
        const now = performance.now();

        setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

        if (sa && sa.resolved === 'dodged' && now <= sa.counterWindowUntil) {
          // Clean Counter Hit on AI Opponent!
          sa.counterWindowUntil = 0;
          engineRef.current?.triggerMove('pull_back');
          engineRef.current?.setSparringVisualState('hit');
          audioEngine.playMittPop();
          const dmg = chosen === 'cross' || chosen === 'rear_uppercut' ? 18 : 14;
          setSparringHud((prev) => {
            const nextOppHp = Math.max(0, prev.opponentHp - dmg);
            if (nextOppHp === 0) {
              audioEngine.playBell(3);
              showFlash(
                lang === 'ar' ? 'ضربة قاضية! خصم جديد قادم' : 'TKO! Fresh opponent entering',
                'success'
              );
              return {
                ...prev,
                opponentHp: 100,
                score: prev.score + 100,
                phase: 'guard',
              };
            }
            return {
              ...prev,
              opponentHp: nextOppHp,
              score: prev.score + 25,
              phase: 'guard',
            };
          });
          showFlash(
            lang === 'ar'
              ? `كاونتر مثالي بـ ${BOXING_MOVES[chosen].nameAr}! (-${dmg} HP)`
              : `Clean ${BOXING_MOVES[chosen].nameEn} Counter! (-${dmg} HP)`,
            'success'
          );
          return;
        }

        // Standard strike during AI guard phase — AI slips ~35% of raw punches
        if (Math.random() < 0.35) {
          engineRef.current?.triggerMove(Math.random() < 0.5 ? 'slip_left' : 'slip_right');
          audioEngine.playWhoosh();
          showFlash(
            lang === 'ar' ? 'الخصم تفادى لكمتك! انتظر نافذة الكاونتر' : 'Opponent slipped! Time your counter',
            'neutral'
          );
        } else {
          engineRef.current?.triggerMove('pull_back');
          audioEngine.playBagThud();
          setSparringHud((prev) => ({
            ...prev,
            opponentHp: Math.max(0, prev.opponentHp - 6),
            score: prev.score + 8,
          }));
          showFlash(
            lang === 'ar' ? `لكمة مباشرة (${BOXING_MOVES[chosen].nameAr})` : `Direct hit (${BOXING_MOVES[chosen].nameEn})`,
            'neutral'
          );
        }
        return;
      }

      // Check counter window in Dodge & Counter mode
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
      const mode = activeModeRef.current;

      if (mode === 'headfoot') {
        registerHeadFootAction(dodge);
        return;
      }

      // Live AI Sparring defensive check
      if (mode === 'sparring') {
        const sa = sparringAttackRef.current;
        if (!sa || sa.resolved !== 'pending') {
          showFlash(lang === 'ar' ? BOXING_MOVES[dodge].nameAr : BOXING_MOVES[dodge].nameEn, 'neutral');
          return;
        }
        if (sa.requiredDodge === dodge) {
          sa.resolved = 'dodged';
          const reactionMs = Math.max(120, Math.round(performance.now() - sa.spawnedAt));
          sa.counterWindowUntil = performance.now() + 1850;
          engineRef.current?.setSparringVisualState('counter');
          audioEngine.playSuccessChime();
          setLiveStats((prev) => ({
            ...prev,
            dodges: prev.dodges + 1,
            bestReactionMs:
              prev.bestReactionMs === null
                ? reactionMs
                : Math.min(prev.bestReactionMs, reactionMs),
          }));
          setSparringHud((prev) => ({
            ...prev,
            score: prev.score + 15,
            phase: 'counter_window',
          }));
          setActiveCueTitle(
            lang === 'ar' ? 'نافذة كاونتر مفتوحة! رد الآن (1-6)' : 'Counter Window Open! Fire Back (1-6)'
          );
          showFlash(
            lang === 'ar' ? `تفادي رائع (${reactionMs}ms) — رد الآن!` : `Clean Evade (${reactionMs}ms) — Counter!`,
            'success'
          );
        } else {
          showFlash(lang === 'ar' ? 'اتجاه تفادي خاطئ!' : 'Wrong evade direction!', 'danger');
        }
        return;
      }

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

        if (mode === 'counter') {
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
    [registerHeadFootAction, showFlash]
  );

  // Camera Referee Hook
  const { videoRef, overlayCanvasRef, cameraState, startCamera, stopCamera, calibrate } =
    useCameraTracker({
      onPunchImpulse: (side) => {
        if (
          activeModeRef.current === 'mitts' ||
          activeModeRef.current === 'heavybag' ||
          activeModeRef.current === 'counter' ||
          activeModeRef.current === 'sparring'
        ) {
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

  useEffect(() => {
    engineRef.current?.setAudioOnlyMode(settings.audioOnlyMode);
  }, [settings.audioOnlyMode]);

  useEffect(() => {
    engineRef.current?.setMirrorView(settings.mirrorView);
  }, [settings.mirrorView]);

  // Sync active training mode to 3D props + smart camera preset
  useEffect(() => {
    engineRef.current?.setTrainingMode(activeMode);
    if (
      activeMode === 'mitts' ||
      activeMode === 'sticks' ||
      activeMode === 'counter' ||
      activeMode === 'sparring'
    ) {
      engineRef.current?.setCameraPreset('pov');
      setSettings((s) => (s.cameraPreset === 'pov' ? s : { ...s, cameraPreset: 'pov' }));
    } else if (activeMode === 'heavybag') {
      engineRef.current?.setCameraPreset('corner');
      setSettings((s) => (s.cameraPreset === 'corner' ? s : { ...s, cameraPreset: 'corner' }));
    } else {
      engineRef.current?.setCameraPreset('front');
      setSettings((s) => (s.cameraPreset === 'front' ? s : { ...s, cameraPreset: 'front' }));
    }

    if (activeMode === 'mitts') {
      presentMittStep(activeComboRef.current, 0);
    } else if (activeMode === 'tactics') {
      const arch = ARCHETYPE_PROFILES[tacticsArchetype];
      setActiveCueTitle(settings.lang === 'ar' ? arch.nameAr : arch.nameEn);
      setActiveCueSub(settings.lang === 'ar' ? arch.cueAr : arch.cueEn);
    } else if (activeMode === 'sparring') {
      setActiveComboMoves([]);
      setActiveCueTitle(
        settings.lang === 'ar' ? 'نزال اسبارنج AI — جاهز!' : 'Live AI Sparring — Ready!'
      );
      setActiveCueSub(
        settings.lang === 'ar'
          ? 'تفادَ ضربات الخصم ثم رد فوراً في نافذة الكاونتر'
          : 'Evade incoming AI attacks then punish the counter window'
      );
    } else if (activeMode === 'headfoot') {
      setActiveComboMoves([]);
      setActiveCueTitle(
        settings.lang === 'ar' ? 'تمرين حركة الرأس والقدمين' : 'Head Movement & Footwork'
      );
      setActiveCueSub(
        settings.lang === 'ar'
          ? 'انزلاق · دحرجة · سحب · دخول · تراجع · دوران زاوية'
          : 'Slip · Roll · Pull Back · Step In/Back · Pivot'
      );
    }
  }, [activeMode, presentMittStep, tacticsArchetype, settings.lang]);

  // Ensure Three.js canvas resizes cleanly when returning from Profile view
  useEffect(() => {
    if (section !== 'profile') {
      const id = window.setTimeout(() => engineRef.current?.handleResize(), 40);
      return () => clearTimeout(id);
    }
  }, [section]);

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

  const resetSession = useCallback(() => {
    setSessionRunning(false);
    setIsRestPhase(false);
    setCurrentRound(1);
    setSecondsLeft(settingsRef.current.roundSeconds);
    setLiveStats({ strikes: 0, dodges: 0, hitsTaken: 0, bestReactionMs: null });
    setSparringHud(INITIAL_SPARRING_HUD);
    setHeadFootHud(INITIAL_HEADFOOT_HUD);
    stickAttackRef.current = null;
    sparringAttackRef.current = null;
    headFootTargetRef.current = null;
    engineRef.current?.setStickAttack(null, 0);
    engineRef.current?.setSparringVisualState('idle');
    audioEngine.stopSpeech();
    showFlash(settingsRef.current.lang === 'ar' ? 'تمت إعادة الجولة' : 'Round Reset', 'neutral');
  }, [showFlash]);

  const toggleSession = useCallback(() => {
    audioEngine.unlock();

    if (sessionRunningRef.current) {
      setSessionRunning(false);
      setIsRestPhase(false);
      stickAttackRef.current = null;
      sparringAttackRef.current = null;
      headFootTargetRef.current = null;
      engineRef.current?.setStickAttack(null, 0);
      engineRef.current?.setSparringVisualState('idle');
      audioEngine.stopSpeech();
      audioEngine.playBell(3);
      logCompletedSession();
      return;
    }

    if (section === 'profile') {
      setSection('arena');
    }

    sessionStartRef.current = Date.now();
    setLiveStats({ strikes: 0, dodges: 0, hitsTaken: 0, bestReactionMs: null });
    setSparringHud({ ...INITIAL_SPARRING_HUD, phase: 'guard' });
    setHeadFootHud(INITIAL_HEADFOOT_HUD);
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

      const spokenAr = combo.moves.map((m) => BOXING_MOVES[m].nameAr).join('، ');
      const spokenEn = combo.moves.map((m) => BOXING_MOVES[m].code).join(', ');
      audioEngine.speak(spokenAr, spokenEn, settingsRef.current.voiceCoachLang);

      let idx = 0;
      const paceFactor =
        activeMode === 'heavybag'
          ? HEAVY_BAG_PHASES[heavyBagPhase].tempoMultiplier * settingsRef.current.tempoSpeed
          : settingsRef.current.tempoSpeed;

      const stepNext = () => {
        if (cancelled) return;
        if (idx >= combo.moves.length) {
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

  // Live AI Sparring Combat Loop (اسبارنج AI)
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'sparring') return;

    let cancelled = false;
    let turnTimer = 0;
    let resolveTimer = 0;

    const attacks: {
      type: StickAttackType;
      oppMove: Exclude<MoveId, 'idle'>;
      requiredDodge: 'slip_left' | 'slip_right' | 'roll_left';
      ar: string;
      en: string;
      sayAr: string;
      sayEn: string;
    }[] = [
      {
        type: 'left_high',
        oppMove: 'jab',
        requiredDodge: 'slip_right',
        ar: 'جاب قادم من الخصم — انزلق يمين (D)',
        en: 'Incoming Jab — Slip Right (D)',
        sayAr: 'انزلق يمين',
        sayEn: 'Slip Right',
      },
      {
        type: 'right_high',
        oppMove: 'cross',
        requiredDodge: 'slip_left',
        ar: 'كروس قوي قادم — انزلق يسار (A)',
        en: 'Incoming Cross — Slip Left (A)',
        sayAr: 'انزلق يسار',
        sayEn: 'Slip Left',
      },
      {
        type: 'overhead_duck',
        oppMove: 'lead_hook',
        requiredDodge: 'roll_left',
        ar: 'هوك عريض قادم — دحرجة للأسفل (S)',
        en: 'Wide Hook Incoming — Duck & Roll (S)',
        sayAr: 'انخفض ودُر',
        sayEn: 'Roll Under',
      },
    ];

    const runTurn = () => {
      if (cancelled) return;
      const spd = Math.max(0.6, settingsRef.current.tempoSpeed);
      const picked = attacks[Math.floor(Math.random() * attacks.length)];

      sparringAttackRef.current = {
        type: picked.type,
        requiredDodge: picked.requiredDodge,
        spawnedAt: performance.now(),
        resolved: 'pending',
        counterWindowUntil: 0,
      };

      engineRef.current?.setSparringVisualState('telegraph');
      engineRef.current?.triggerMove(picked.oppMove);
      audioEngine.playWhoosh();
      audioEngine.speak(picked.sayAr, picked.sayEn, settingsRef.current.voiceCoachLang);

      setSparringHud((prev) => ({
        ...prev,
        phase: 'telegraph',
        incomingAttack: picked.type,
      }));
      setActiveCueTitle(settingsRef.current.lang === 'ar' ? picked.ar : picked.en);
      setActiveComboMoves([]);

      const dodgeWindowMs = Math.round(1350 / spd);
      resolveTimer = window.setTimeout(() => {
        if (cancelled) return;
        const sa = sparringAttackRef.current;
        if (sa && sa.resolved === 'pending') {
          sa.resolved = 'hit';
          engineRef.current?.setSparringVisualState('idle');
          audioEngine.playMissThud();
          setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
          setSparringHud((prev) => {
            const nextHp = Math.max(0, prev.playerHp - 12);
            return {
              ...prev,
              playerHp: nextHp === 0 ? 100 : nextHp,
              phase: 'guard',
              incomingAttack: null,
            };
          });
          showFlash(
            settingsRef.current.lang === 'ar'
              ? 'أصابك الخصم (-12 HP) — ارفع دفاعك!'
              : 'Tagged (-12 HP) — Keep hands high!',
            'danger'
          );
        }

        turnTimer = window.setTimeout(() => {
          if (cancelled) return;
          engineRef.current?.setSparringVisualState('idle');
          runTurn();
        }, Math.round(1450 / spd));
      }, dodgeWindowMs);
    };

    turnTimer = window.setTimeout(runTurn, 900);
    return () => {
      cancelled = true;
      clearTimeout(turnTimer);
      clearTimeout(resolveTimer);
      sparringAttackRef.current = null;
      engineRef.current?.setSparringVisualState('idle');
    };
  }, [sessionRunning, isRestPhase, activeMode, showFlash]);

  // Head Movement & Footwork Dedicated Loop (الرأس والقدمين)
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'headfoot') return;

    let cancelled = false;
    let loopTimer = 0;

    const runDrill = () => {
      if (cancelled) return;
      // Reset streak if previous drill was missed
      if (headFootTargetRef.current && !headFootTargetRef.current.resolved) {
        setHeadFootHud((prev) => ({ ...prev, streak: 0 }));
      }

      const focus = headFootFocusRef.current;
      const pool =
        focus === 'head'
          ? HEAD_DRILL_MOVES
          : focus === 'foot'
          ? FOOT_DRILL_MOVES
          : [...HEAD_DRILL_MOVES, ...FOOT_DRILL_MOVES];

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const def = BOXING_MOVES[chosen];

      headFootTargetRef.current = { move: chosen, resolved: false };
      setHeadFootHud((prev) => ({ ...prev, activeMove: chosen, resolved: false }));
      setActiveComboMoves([chosen]);
      setActiveStepIndex(0);
      setActiveCueTitle(
        settingsRef.current.lang === 'ar'
          ? `${def.nameAr} (${def.code})`
          : `${def.nameEn} (${def.code})`
      );
      setActiveCueSub(settingsRef.current.lang === 'ar' ? def.tipAr : def.tipEn);

      engineRef.current?.triggerMove(chosen);
      audioEngine.playWhoosh();
      audioEngine.speak(def.nameAr, def.nameEn, settingsRef.current.voiceCoachLang);

      const spd = Math.max(0.55, settingsRef.current.tempoSpeed);
      loopTimer = window.setTimeout(runDrill, Math.round(2500 / spd));
    };

    loopTimer = window.setTimeout(runDrill, 700);
    return () => {
      cancelled = true;
      clearTimeout(loopTimer);
      headFootTargetRef.current = null;
    };
  }, [sessionRunning, isRestPhase, activeMode]);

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
            settingsRef.current.lang === 'ar'
              ? 'إصابة! حافظ على حركة الرأس'
              : 'Tagged! Keep moving your head',
            'danger'
          );
        }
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

  // Global Keyboard Shortcuts (1–6 strikes, A/S/D/W dodges, Space hit, H hide dock)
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
      else if (key === 'w') registerHeadFootAction('pull_back');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerStrike, registerDodge, registerHeadFootAction]);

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
    const cleanName =
      labName.trim() || (settings.lang === 'ar' ? `كومبو ${codeStr}` : `Combo ${codeStr}`);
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

  // Custom FBX / GLB Model Upload
  const handleUploadModel = useCallback(
    async (file: File) => {
      if (!engineRef.current) return;
      setModelStatus(
        settings.lang === 'ar' ? 'جاري تحميل المجسم ثلاثي الأبعاد...' : 'Loading 3D fighter model...'
      );
      try {
        const name = await engineRef.current.loadCustomModel(file);
        setCustomModelName(name);
        setModelStatus(
          settings.lang === 'ar'
            ? `تم تحميل ${name} بنجاح داخل الحلبة`
            : `Loaded ${name} inside the ring`
        );
      } catch {
        setModelStatus(
          settings.lang === 'ar'
            ? 'تعذر قراءة الملف — تأكد أنه بصيغة FBX أو GLB/GLTF صالحة'
            : 'Could not parse 3D model — ensure valid FBX or GLB/GLTF file'
        );
      }
    },
    [settings.lang]
  );

  const handleResetModel = useCallback(() => {
    engineRef.current?.clearCustomModel();
    setCustomModelName(null);
    setModelStatus(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<TrainingSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const isAr = settings.lang === 'ar';

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#090B0E] text-[#F4F5F7] overflow-hidden">
      <TopBar
        lang={settings.lang}
        section={section}
        onSelectSection={setSection}
        sessionRunning={sessionRunning}
        onToggleSession={toggleSession}
        onResetSession={resetSession}
        onOpenGuide={() => setGuideOpen(true)}
      />

      {/* Keep 3D Arena mounted at all times so WebGL context & models never flicker */}
      <main
        className={`flex-1 flex flex-col relative min-h-0 ${
          section === 'profile' ? 'hidden' : 'flex'
        }`}
      >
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
          sparringHud={sparringHud}
          headFootHud={headFootHud}
          cameraState={cameraState}
          onCalibrateCamera={calibrate}
          onStopCamera={stopCamera}
          customModelName={customModelName}
          audioOnlyMode={settings.audioOnlyMode}
          onExitAudioOnly={() => updateSettings({ audioOnlyMode: false })}
          mirrorView={settings.mirrorView}
          onToggleMirror={() => updateSettings({ mirrorView: !settings.mirrorView })}
          cameraPreset={settings.cameraPreset}
          onTogglePov={() =>
            updateSettings({
              cameraPreset: settings.cameraPreset === 'pov' ? 'front' : 'pov',
            })
          }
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
          headFootFocus={headFootFocus}
          onSelectHeadFootFocus={setHeadFootFocus}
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
          onTriggerHeadFootAction={registerHeadFootAction}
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
          onUploadModel={handleUploadModel}
          onResetModel={handleResetModel}
          modelStatus={modelStatus}
        />
      )}

      {/* Mobile Native-Style Bottom Navigation Bar (< md) */}
      <nav
        aria-label={isAr ? 'شريط التنقل السفلي' : 'Mobile Navigation'}
        className="md:hidden shrink-0 h-14 bg-[#0B0E13] border-t border-white/[0.08] grid grid-cols-5 z-30"
      >
        <button
          type="button"
          onClick={() => setSection('arena')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            section === 'arena' ? 'text-[#DC2626]' : 'text-[#94A3B8]'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span>{isAr ? 'الحلبة' : 'Arena'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('reflex');
            setReflexSubMode('sparring');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            section === 'reflex' && reflexSubMode !== 'headfoot'
              ? 'text-[#DC2626]'
              : 'text-[#94A3B8]'
          }`}
        >
          <Swords className="w-4 h-4" />
          <span>{isAr ? 'اسبارنج' : 'Sparring'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('reflex');
            setReflexSubMode('headfoot');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            section === 'reflex' && reflexSubMode === 'headfoot'
              ? 'text-[#DC2626]'
              : 'text-[#94A3B8]'
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>{isAr ? 'الرأس والقدم' : 'Head/Foot'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('lab')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            section === 'lab' ? 'text-[#DC2626]' : 'text-[#94A3B8]'
          }`}
        >
          <FlaskConical className="w-4 h-4" />
          <span>{isAr ? 'المختبر' : 'Lab'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('profile')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            section === 'profile' ? 'text-[#DC2626]' : 'text-[#94A3B8]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>{isAr ? 'الضبط' : 'Setup'}</span>
        </button>
      </nav>

      <GuideModal lang={settings.lang} open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
