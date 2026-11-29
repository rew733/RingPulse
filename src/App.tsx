import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Flame,
  Hand,
  PlusSquare,
  Sliders,
  Swords,
} from 'lucide-react';
import type {
  ActiveStickAttack,
  ComboDefinition,
  FighterPack,
  FighterSource,
  HeadFootFocus,
  HeadFootHudState,
  HeavyBagHudState,
  HeavyBagPhase,
  InteractiveSubMode,
  MainSection,
  MittsHudState,
  MoveId,
  MoveVideoClipInfo,
  SessionRecord,
  SparringHudState,
  StickAttackType,
  StudioSubTab,
  TacticsHudState,
  TacticsSignalType,
  TrainingMode,
  TrainingSettings,
} from './types/boxing';
import {
  BOXING_MOVES,
  FOOT_DRILL_MOVES,
  HEAD_DRILL_MOVES,
  HEAVY_BAG_PHASES,
  PRESET_COMBOS,
  STICK_ATTACK_CATALOG,
  TACTICS_SIGNALS,
} from './data/boxingData';
import { BoxingSceneEngine } from './three/BoxingSceneEngine';
import { audioEngine } from './utils/audioEngine';
import {
  createFighterPack,
  deleteFighterPack,
  deleteMoveVideoClip,
  listFighterPacks,
  loadPackVideoClips,
  revokePackClipUrls,
  saveMoveVideoClip,
} from './utils/fighterVideoDb';
import { useCameraTracker } from './hooks/useCameraTracker';
import { TopBar } from './components/TopBar';
import { ArenaViewport } from './components/ArenaViewport';
import { ControlDock } from './components/ControlDock';
import { FighterStudioPanel } from './components/FighterStudioPanel';
import { ProfileSetupPanel } from './components/ProfileSetupPanel';
import { GuideModal } from './components/GuideModal';

const SETTINGS_KEY = 'ringpulse_settings_v4';
const CUSTOM_COMBOS_KEY = 'ringpulse_custom_combos_v1';
const HISTORY_KEY = 'ringpulse_session_history_v1';

const DEFAULT_SETTINGS: TrainingSettings = {
  lang: 'ar',
  stance: 'orthodox',
  skin: 'athletic',
  fighterSource: '3d',
  activeVideoPackId: null,
  arena: 'championship',
  cameraPreset: 'front',
  roundSeconds: 180,
  restSeconds: 45,
  totalRounds: 3,
  tempoSpeed: 0.95,
  soundEnabled: true,
  voiceCoachEnabled: true,
  voiceCoachLang: 'ar',
  audioOnlyMode: false,
  mirrorView: false,
  mittRepeatMode: 'varied',
  stickSpeed: 'medium',
  stickAudioMode: 'silent',
  stickComboMode: true,
  heavyBagSwitchSec: 30,
  drillEnabled: false,
  drillTargetReps: 10,
};

const STICK_TYPES: StickAttackType[] = ['jab', 'cross', 'lead_hook', 'rear_hook', 'uppercut'];
const BAG_PHASE_ORDER: HeavyBagPhase[] = ['power', 'speed', 'volume', 'burnout'];
const TACTICS_SIGNAL_TYPES: TacticsSignalType[] = [
  'green_left',
  'green_right',
  'red_evade',
  'yellow_back',
];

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

function getMoveMittSide(move: Exclude<MoveId, 'idle'>, stance: 'orthodox' | 'southpaw'): 'left' | 'right' {
  const lead = stance === 'orthodox' ? 'left' : 'right';
  const rear = stance === 'orthodox' ? 'right' : 'left';
  if (move === 'jab' || move === 'lead_hook' || move === 'lead_uppercut' || move === 'body_left') {
    return lead;
  }
  return rear;
}

export function App() {
  const [settings, setSettings] = useState<TrainingSettings>(() =>
    loadJson(SETTINGS_KEY, DEFAULT_SETTINGS)
  );
  const [customCombos, setCustomCombos] = useState<ComboDefinition[]>(() =>
    loadArray<ComboDefinition>(CUSTOM_COMBOS_KEY)
  );
  const [history, setHistory] = useState<SessionRecord[]>(() =>
    loadArray<SessionRecord>(HISTORY_KEY)
  );

  // Navigation
  const [section, setSection] = useState<MainSection>('arena');
  const [interactiveSubMode, setInteractiveSubMode] = useState<InteractiveSubMode>('mitts');
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>('fighter');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [tvMode, setTvMode] = useState(false);

  // Active mode selections
  const [selectedComboId, setSelectedComboId] = useState<string>('auto');
  const [heavyBagPhase, setHeavyBagPhase] = useState<HeavyBagPhase>('power');
  const [headFootFocus, setHeadFootFocus] = useState<HeadFootFocus>('both');

  // Drill Repeat Mode counter
  const [drillRepsDone, setDrillRepsDone] = useState(0);

  // Custom Video Fighter Packs (IndexedDB)
  const [fighterPacks, setFighterPacks] = useState<FighterPack[]>([]);
  const [packClips, setPackClips] = useState<Partial<Record<MoveId, MoveVideoClipInfo>>>({});
  const [videoActiveMove, setVideoActiveMove] = useState<MoveId>('idle');
  const [videoMoveNonce, setVideoMoveNonce] = useState(0);

  // Session & Clock
  const [sessionRunning, setSessionRunning] = useState(false);
  const [isRestPhase, setIsRestPhase] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(settings.roundSeconds);

  // Live Choreography & HUDs
  const [activeComboMoves, setActiveComboMoves] = useState<Exclude<MoveId, 'idle'>[]>([]);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeCueTitle, setActiveCueTitle] = useState(
    settings.lang === 'ar' ? 'جاهز للتدريب — اضغط ابدأ' : 'Ready — Press Start'
  );
  const [activeCueSub, setActiveCueSub] = useState(
    settings.lang === 'ar'
      ? 'المدرب الصوتي، الكاميرا، ومجسمات 3D والفيديو جاهزة'
      : 'Voice coach, MediaPipe camera, 3D & Video Fighter ready'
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

  const [mittsHud, setMittsHud] = useState<MittsHudState>({
    combosCompleted: 0,
    hits: 0,
    required: 0,
  });

  const [heavyBagHud, setHeavyBagHud] = useState<HeavyBagHudState>({
    switches: 0,
    strikes: 0,
    combosCompleted: 0,
  });

  const [tacticsHud, setTacticsHud] = useState<TacticsHudState>({
    activeSignal: null,
    correct: 0,
    streak: 0,
    points: 0,
  });

  const [sparringHud, setSparringHud] = useState<SparringHudState>({
    playerHp: 100,
    opponentHp: 100,
    score: 0,
    playerHits: 0,
    oppHits: 0,
    phase: 'idle',
    statusAr: 'اضغط ابدأ لبدء جولة الاسبارنج',
    statusEn: 'Press Start to begin AI Sparring',
  });

  const [headFootHud, setHeadFootHud] = useState<HeadFootHudState>({
    activeMove: null,
    successCount: 0,
    streak: 0,
    points: 0,
    resolved: false,
  });

  // Combo Builder Lab state
  const [labSequence, setLabSequence] = useState<Exclude<MoveId, 'idle'>[]>([
    'jab',
    'cross',
    'lead_hook',
    'slip_right',
    'cross',
  ]);
  const [labName, setLabName] = useState('');
  const [activeLabMove, setActiveLabMove] = useState<Exclude<MoveId, 'idle'> | null>('jab');

  // Custom FBX / GLB model state
  const [customModelName, setCustomModelName] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<string | null>(null);

  // Refs
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BoxingSceneEngine | null>(null);
  const flashTimerRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);

  const activeStickRef = useRef<ActiveStickAttack | null>(null);
  const stickQueueRef = useRef<StickAttackType[]>([]);
  const mittTargetMoveRef = useRef<Exclude<MoveId, 'idle'>>('jab');
  const mittComboMovesRef = useRef<Exclude<MoveId, 'idle'>[]>(['jab', 'cross']);
  const mittComboIdxRef = useRef<number>(0);

  const tacticsSignalRef = useRef<TacticsSignalType | null>(null);
  const tacticsResolvedRef = useRef<boolean>(false);

  const sparringAttackRef = useRef<{
    requiredDodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back';
    phase: 'guard' | 'telegraph' | 'counter_window';
    spawnedAt: number;
    dodged: boolean;
  }>({
    requiredDodge: 'slip_right',
    phase: 'guard',
    spawnedAt: 0,
    dodged: false,
  });

  const headFootTargetRef = useRef<{ move: Exclude<MoveId, 'idle'> | null; resolved: boolean }>({
    move: null,
    resolved: false,
  });

  const bagSwitchCounterRef = useRef<number>(0);

  const allCombos = useMemo(() => [...PRESET_COMBOS, ...customCombos], [customCombos]);

  const activeMode: TrainingMode = useMemo(() => {
    if (section === 'arena') return 'shadow';
    if (section === 'interactive') return interactiveSubMode;
    if (section === 'combos') return 'combos';
    if (section === 'sparring') return 'sparring';
    if (section === 'headfoot') return 'headfoot';
    return 'shadow';
  }, [section, interactiveSubMode]);

  const isPovInteractive =
    activeMode === 'mitts' ||
    activeMode === 'heavybag' ||
    activeMode === 'sticks' ||
    activeMode === 'counter' ||
    activeMode === 'tactics';

  const useVideoFighter = settings.fighterSource === 'video' && !isPovInteractive;

  const activePack = useMemo(
    () => fighterPacks.find((p) => p.id === settings.activeVideoPackId) ?? fighterPacks[0] ?? null,
    [fighterPacks, settings.activeVideoPackId]
  );

  // Keep latest values in refs for callbacks
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sessionRunningRef = useRef(sessionRunning);
  sessionRunningRef.current = sessionRunning;
  const heavyBagPhaseRef = useRef(heavyBagPhase);
  heavyBagPhaseRef.current = heavyBagPhase;

  const updateSettings = useCallback((patch: Partial<TrainingSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  // Load IndexedDB fighter packs on mount
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let packs = await listFighterPacks();
        if (packs.length === 0) {
          const defPack = await createFighterPack('الملاكم الأساسي / Pro Boxer');
          packs = [defPack];
        }
        if (!alive) return;
        setFighterPacks(packs);
        if (!settingsRef.current.activeVideoPackId || !packs.some((p) => p.id === settingsRef.current.activeVideoPackId)) {
          updateSettings({ activeVideoPackId: packs[0].id });
        }
      } catch {
        // IndexedDB blocked in private mode
      }
    })();
    return () => {
      alive = false;
    };
  }, [updateSettings]);

  // Load video clip URLs whenever active pack changes
  const activePackId = activePack?.id ?? null;
  useEffect(() => {
    if (!activePackId) return;
    let alive = true;
    let loadedClips: Partial<Record<MoveId, MoveVideoClipInfo>> = {};
    loadPackVideoClips(activePackId)
      .then((clips) => {
        if (!alive) {
          revokePackClipUrls(clips);
          return;
        }
        loadedClips = clips;
        setPackClips((prev) => {
          revokePackClipUrls(prev);
          return clips;
        });
      })
      .catch(() => {});

    return () => {
      alive = false;
      revokePackClipUrls(loadedClips);
    };
  }, [activePackId]);

  const showFlash = useCallback((text: string, tone: 'success' | 'danger' | 'neutral') => {
    setFeedbackFlash({ text, tone });
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFeedbackFlash(null), 1100);
  }, []);

  /** Unified trigger: animates 3D Boxer OR plays uploaded Video Fighter clip */
  const triggerFighterMove = useCallback((move: MoveId) => {
    sceneRef.current?.triggerMove(move);
    setVideoActiveMove(move);
    setVideoMoveNonce((n) => n + 1);
  }, []);

  // Sync HTML dir/lang
  useEffect(() => {
    document.documentElement.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);

  // Sync audio flags & native Android TTS speech rate
  useEffect(() => {
    audioEngine.setEnabled(settings.soundEnabled);
    audioEngine.setVoiceEnabled(settings.voiceCoachEnabled);
    audioEngine.setRate(settings.tempoSpeed);
  }, [settings.soundEnabled, settings.voiceCoachEnabled, settings.tempoSpeed]);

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

  // Advance focus mitt prompt inside a combo
  const setNextMittTarget = useCallback(
    (advanceCombo: boolean) => {
      const s = settingsRef.current;
      let moves = mittComboMovesRef.current;
      let idx = mittComboIdxRef.current;

      if (advanceCombo) {
        idx += 1;
        if (idx >= moves.length) {
          idx = 0;
          setMittsHud((prev) => ({ ...prev, combosCompleted: prev.combosCompleted + 1 }));
          if (s.mittRepeatMode === 'varied' && selectedComboId === 'auto') {
            const pick = allCombos[Math.floor(Math.random() * allCombos.length)];
            const punchMoves = pick.moves.filter(
              (m) => BOXING_MOVES[m].category === 'punch' || BOXING_MOVES[m].category === 'body'
            );
            moves = punchMoves.length > 0 ? punchMoves : ['jab', 'cross', 'lead_hook'];
          }
        }
      }

      mittComboMovesRef.current = moves;
      mittComboIdxRef.current = idx;
      const target = moves[idx] ?? 'jab';
      mittTargetMoveRef.current = target;
      const def = BOXING_MOVES[target];
      const side = getMoveMittSide(target, s.stance);

      setActiveComboMoves(moves);
      setActiveStepIndex(idx);
      setActiveCueTitle(
        s.lang === 'ar' ? `اضرب الكف: ${def.code} ${def.nameAr}` : `Hit Mitt: ${def.code} ${def.nameEn}`
      );
      setMittsHud((prev) => ({ ...prev, required: prev.required + 1 }));
      sceneRef.current?.setMittPrompt(target, def.code, side, 'default');
      if (s.voiceCoachEnabled && idx === 0) {
        audioEngine.speak(
          moves.map((m) => BOXING_MOVES[m].nameAr).join('، '),
          moves.map((m) => BOXING_MOVES[m].nameEn).join(', '),
          s.voiceCoachLang
        );
      }
    },
    [allCombos, selectedComboId]
  );

  // Unified handler for striking (buttons, keys, 3D mitt tap, camera punch impulse)
  const handleStrikeAction = useCallback(
    (move: Exclude<MoveId, 'idle'>, forcedSide?: 'left' | 'right') => {
      audioEngine.unlock();
      const mode = activeModeRef.current;
      const s = settingsRef.current;
      const def = BOXING_MOVES[move];
      const side = forcedSide ?? getMoveMittSide(move, s.stance);

      triggerFighterMove(move);
      setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

      if (mode === 'mitts') {
        sceneRef.current?.triggerMittHit(side);
        audioEngine.playMittPop();
        setMittsHud((prev) => ({ ...prev, hits: prev.hits + 1 }));
        showFlash(s.lang === 'ar' ? `إصابة! ${def.code}` : `Clean Hit! ${def.code}`, 'success');
        if (sessionRunningRef.current) {
          window.setTimeout(() => setNextMittTarget(true), 240);
        }
        return;
      }

      if (mode === 'heavybag') {
        const power = move === 'cross' || move === 'rear_hook' || move === 'body_left' ? 1.25 : 0.9;
        const lateral = side === 'left' ? 0.5 : -0.5;
        sceneRef.current?.strikeHeavyBag(power, lateral);
        audioEngine.playBagThud();
        setHeavyBagHud((prev) => ({ ...prev, strikes: prev.strikes + 1 }));
        return;
      }

      if (mode === 'tactics') {
        const sig = tacticsSignalRef.current;
        if (!sig || tacticsResolvedRef.current) return;
        tacticsResolvedRef.current = true;

        const isCorrect =
          (sig === 'green_left' && side === 'left') ||
          (sig === 'green_right' && side === 'right');

        if (isCorrect) {
          sceneRef.current?.triggerMittHit(side);
          audioEngine.playMittPop();
          audioEngine.playSuccessChime();
          setTacticsHud((prev) => ({
            ...prev,
            correct: prev.correct + 1,
            streak: prev.streak + 1,
            points: prev.points + 25 + prev.streak * 5,
          }));
          showFlash(s.lang === 'ar' ? 'قرار مثالي! +25' : 'Perfect Read! +25', 'success');
        } else {
          audioEngine.playMissThud();
          setTacticsHud((prev) => ({ ...prev, streak: 0 }));
          showFlash(
            s.lang === 'ar' ? 'وقعت في الخدعة!' : 'Caught by Feint!',
            'danger'
          );
        }
        return;
      }

      if (mode === 'counter') {
        const atk = activeStickRef.current;
        if (atk && atk.counterWindowOpen) {
          atk.counterWindowOpen = false;
          sceneRef.current?.triggerMittHit(side);
          audioEngine.playMittPop();
          audioEngine.playSuccessChime();
          showFlash(
            s.lang === 'ar' ? 'كونتر صاعق! +30' : 'Clean Counter! +30',
            'success'
          );
        } else {
          audioEngine.playWhoosh();
        }
        return;
      }

      if (mode === 'sparring') {
        const sp = sparringAttackRef.current;
        if (sp.phase === 'counter_window') {
          sp.phase = 'guard';
          sceneRef.current?.setSparringVisualState('hit');
          audioEngine.playMittPop();
          audioEngine.playSuccessChime();
          const dmg = move === 'cross' || move === 'rear_uppercut' ? 16 : 11;
          setSparringHud((prev) => {
            const nextOpp = Math.max(0, prev.opponentHp - dmg);
            return {
              ...prev,
              opponentHp: nextOpp,
              playerHits: prev.playerHits + 1,
              score: prev.score + dmg * 2,
              phase: 'guard',
              statusAr:
                nextOpp === 0
                  ? 'ضربة قاضية! انتصرت في الجولة!'
                  : `إصابة مضادة قوية (-${dmg} طاقة الخصم)!`,
              statusEn:
                nextOpp === 0 ? 'KNOCKOUT! You win!' : `Clean counter landed (-${dmg} HP)!`,
            };
          });
          showFlash(s.lang === 'ar' ? `كاونتر مثالي! -${dmg}` : `Clean Counter! -${dmg}`, 'success');
        } else {
          audioEngine.playWhoosh();
        }
        return;
      }

      audioEngine.playWhoosh();
    },
    [setNextMittTarget, showFlash, triggerFighterMove]
  );

  // Unified handler for defensive dodges (buttons, keys, camera head movement)
  const handleDodgeAction = useCallback(
    (dodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back') => {
      audioEngine.unlock();
      const mode = activeModeRef.current;
      const s = settingsRef.current;
      triggerFighterMove(dodge);

      // Head & Footwork Mode
      if (mode === 'headfoot') {
        const target = headFootTargetRef.current;
        if (target.move && !target.resolved) {
          const matched =
            target.move === dodge ||
            (target.move === 'roll_right' && dodge === 'roll_left') ||
            (target.move === 'step_back' && dodge === 'pull_back');
          if (matched) {
            target.resolved = true;
            audioEngine.playSuccessChime();
            setHeadFootHud((prev) => ({
              ...prev,
              successCount: prev.successCount + 1,
              streak: prev.streak + 1,
              points: prev.points + 20 + prev.streak * 5,
              resolved: true,
            }));
            setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
            showFlash(s.lang === 'ar' ? 'حركة رأس ممتازة!' : 'Sharp Head Movement!', 'success');
          }
        }
        return;
      }

      // Tactics Feint & Decision Mode (Red = evade, Yellow = pull back)
      if (mode === 'tactics') {
        const sig = tacticsSignalRef.current;
        if (!sig || tacticsResolvedRef.current) return;
        const okRed = sig === 'red_evade' && dodge !== 'pull_back';
        const okYellow = sig === 'yellow_back' && dodge === 'pull_back';
        if (okRed || okYellow) {
          tacticsResolvedRef.current = true;
          audioEngine.playSuccessChime();
          setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
          setTacticsHud((prev) => ({
            ...prev,
            correct: prev.correct + 1,
            streak: prev.streak + 1,
            points: prev.points + 25 + prev.streak * 5,
          }));
          showFlash(
            okYellow
              ? s.lang === 'ar'
                ? 'تراجع ممتاز! +25'
                : 'Great Pull Back! +25'
              : s.lang === 'ar'
              ? 'تفادي الخدعة بنجاح! +25'
              : 'Feint Evaded! +25',
            'success'
          );
        }
        return;
      }

      // Live AI Sparring Mode
      if (mode === 'sparring') {
        const sp = sparringAttackRef.current;
        if (sp.phase === 'telegraph' && !sp.dodged) {
          const reactionMs = Math.round(performance.now() - sp.spawnedAt);
          const matched = sp.requiredDodge === dodge || dodge === 'roll_left' || dodge === 'pull_back';
          if (matched) {
            sp.dodged = true;
            sp.phase = 'counter_window';
            sceneRef.current?.setSparringVisualState('counter');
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
              phase: 'counter_window',
              score: prev.score + 15,
              statusAr: 'تفادي رائع! نافذة الكاونتر مفتوحة — اضرب الآن!',
              statusEn: 'Clean evade! Counter window OPEN — punch now!',
            }));
            showFlash(
              s.lang === 'ar' ? `تفادي! (${reactionMs}ms) — رد الآن!` : `Evaded (${reactionMs}ms)!`,
              'success'
            );
          }
        }
        return;
      }

      // 3D Sparring Sticks & Counter Mode
      const atk = activeStickRef.current;
      if (!atk || atk.resolved !== 'pending') return;

      const matched =
        atk.requiredDodge === dodge ||
        ((atk.type === 'lead_hook' || atk.type === 'rear_hook') && dodge === 'roll_left') ||
        (atk.type === 'uppercut' && dodge === 'pull_back');

      if (matched) {
        atk.resolved = 'dodged';
        const reactionMs = Math.round(performance.now() - atk.spawnedAt);
        audioEngine.playSuccessChime();
        setLiveStats((prev) => ({
          ...prev,
          dodges: prev.dodges + 1,
          bestReactionMs:
            prev.bestReactionMs === null ? reactionMs : Math.min(prev.bestReactionMs, reactionMs),
        }));

        if (mode === 'counter' && atk.counterMove) {
          atk.counterWindowOpen = true;
          const cDef = BOXING_MOVES[atk.counterMove];
          const side = getMoveMittSide(atk.counterMove, s.stance);
          sceneRef.current?.setMittPrompt(atk.counterMove, cDef.code, side, 'green');
          setActiveCueTitle(
            s.lang === 'ar' ? `رد فوراً: ${cDef.code} ${cDef.nameAr}!` : `Counter Now: ${cDef.code} ${cDef.nameEn}!`
          );
          if (s.voiceCoachEnabled) {
            audioEngine.speak(`رد ${cDef.nameAr}`, `Counter ${cDef.nameEn}`, s.voiceCoachLang);
          }
          showFlash(
            s.lang === 'ar' ? `تفادي (${reactionMs}ms) ← اضرب الكف!` : `Evaded (${reactionMs}ms) -> Counter!`,
            'success'
          );
        } else {
          showFlash(
            s.lang === 'ar' ? `تفادي مثالي! (${reactionMs}ms)` : `Clean Dodge! (${reactionMs}ms)`,
            'success'
          );
        }
      }
    },
    [showFlash, triggerFighterMove]
  );

  // Head & Footwork button action
  const handleHeadFootButton = useCallback(
    (move: Exclude<MoveId, 'idle'>) => {
      audioEngine.unlock();
      triggerFighterMove(move);
      const s = settingsRef.current;
      const target = headFootTargetRef.current;

      if (activeModeRef.current === 'headfoot' && target.move && !target.resolved) {
        if (target.move === move) {
          target.resolved = true;
          audioEngine.playSuccessChime();
          setHeadFootHud((prev) => ({
            ...prev,
            successCount: prev.successCount + 1,
            streak: prev.streak + 1,
            points: prev.points + 20 + prev.streak * 5,
            resolved: true,
          }));
          setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
          showFlash(
            s.lang === 'ar' ? `متقن! ${BOXING_MOVES[move].nameAr}` : `Clean! ${BOXING_MOVES[move].nameEn}`,
            'success'
          );
        } else {
          audioEngine.playMissThud();
          setHeadFootHud((prev) => ({ ...prev, streak: 0 }));
          showFlash(s.lang === 'ar' ? 'حركة مختلفة — حاول مجدداً' : 'Different move — stay sharp', 'danger');
        }
      } else {
        audioEngine.playWhoosh();
      }
    },
    [showFlash, triggerFighterMove]
  );

  // Camera Pose Tracker (active across ALL tabs!)
  const { videoRef, overlayCanvasRef, cameraState, startCamera, stopCamera, calibrate } =
    useCameraTracker({
      onPunchImpulse: (side) => {
        if (!sessionRunningRef.current && activeModeRef.current === 'shadow') return;
        handleStrikeAction(side === 'left' ? 'jab' : 'cross', side);
      },
      onHeadZoneChange: (zone) => {
        if (zone === 'left') handleDodgeAction('slip_left');
        else if (zone === 'right') handleDodgeAction('slip_right');
        else if (zone === 'duck') handleDodgeAction('roll_left');
        else if (zone === 'pull') handleDodgeAction('pull_back');
      },
    });

  // Mount Three.js BoxingSceneEngine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new BoxingSceneEngine(mount, {
      onInteractiveHit: (tag) => {
        if (tag === 'heavy_bag') {
          handleStrikeAction('cross');
        } else if (tag === 'mitt_left') {
          handleStrikeAction('jab', 'left');
        } else if (tag === 'mitt_right') {
          handleStrikeAction('cross', 'right');
        }
      },
    });
    sceneRef.current = engine;

    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, [handleStrikeAction]);

  // Sync Three.js settings & pause WebGL whenever hidden/Audio-Only/Video-Fighter-active (ZERO LAG!)
  useEffect(() => {
    const engine = sceneRef.current;
    if (!engine) return;
    engine.setArenaTheme(settings.arena);
    engine.setStance(settings.stance);
    engine.setSkin(settings.skin);
    engine.setSpeed(settings.tempoSpeed);
    engine.setMirrorView(settings.mirrorView);
    engine.setTrainingMode(activeMode, settings.cameraPreset);

    const shouldPauseWebGl = settings.audioOnlyMode || section === 'studio' || useVideoFighter;
    engine.setExternalPause(shouldPauseWebGl);

    if (!shouldPauseWebGl) {
      requestAnimationFrame(() => engine.handleResize());
    }
  }, [
    settings.arena,
    settings.stance,
    settings.skin,
    settings.tempoSpeed,
    settings.cameraPreset,
    settings.audioOnlyMode,
    settings.mirrorView,
    activeMode,
    section,
    useVideoFighter,
  ]);

  // Update heavy bag phase glow color
  useEffect(() => {
    sceneRef.current?.setHeavyBagPhaseColor(HEAVY_BAG_PHASES[heavyBagPhase].accentNum);
  }, [heavyBagPhase]);

  // Trigger resize when TV fullscreen changes
  useEffect(() => {
    requestAnimationFrame(() => sceneRef.current?.handleResize());
  }, [tvMode]);

  // Save completed session
  const logCompletedSession = useCallback(() => {
    const durationSec = Math.max(10, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const totalReflex = liveStats.dodges + liveStats.hitsTaken;
    const acc = totalReflex > 0 ? Math.round((liveStats.dodges / totalReflex) * 100) : 100;

    const record: SessionRecord = {
      id: `sess-${Date.now()}`,
      dateIso: new Date().toISOString(),
      mode: activeModeRef.current,
      durationSec,
      strikes: liveStats.strikes,
      dodges: liveStats.dodges,
      hitsTaken: liveStats.hitsTaken,
      bestReactionMs: liveStats.bestReactionMs,
      accuracy: acc,
    };

    setHistory((prev) => {
      const next = [record, ...prev].slice(0, 30);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [liveStats]);

  // Round Timer + Heavy Bag Auto-Switch Mid-Round
  useEffect(() => {
    if (!sessionRunning) return;

    const id = window.setInterval(() => {
      // Heavy bag mid-round phase auto-switcher
      if (!isRestPhase && activeModeRef.current === 'heavybag' && settingsRef.current.heavyBagSwitchSec > 0) {
        bagSwitchCounterRef.current += 1;
        if (bagSwitchCounterRef.current >= settingsRef.current.heavyBagSwitchSec) {
          bagSwitchCounterRef.current = 0;
          setHeavyBagPhase((prevPhase) => {
            const idx = BAG_PHASE_ORDER.indexOf(prevPhase);
            const nextPhase = BAG_PHASE_ORDER[(idx + 1) % BAG_PHASE_ORDER.length];
            const info = HEAVY_BAG_PHASES[nextPhase];
            audioEngine.playBell(1);
            audioEngine.speak(
              `تبديل! ${info.nameAr}`,
              `Switch! ${info.nameEn}`,
              settingsRef.current.voiceCoachLang
            );
            setHeavyBagHud((h) => ({ ...h, switches: h.switches + 1 }));
            return nextPhase;
          });
        }
      }

      setSecondsLeft((prev) => {
        if (prev === 11 && !isRestPhase) {
          audioEngine.playClapper();
          audioEngine.speak('آخر عشر ثواني!', 'Ten seconds left!', settingsRef.current.voiceCoachLang);
        }

        if (prev <= 1) {
          if (!isRestPhase) {
            audioEngine.playBell(3);
            if (currentRound >= settings.totalRounds) {
              setSessionRunning(false);
              logCompletedSession();
              audioEngine.speak(
                'انتهت الجلسة! أداء رائع يا بطل.',
                'Session complete! Great work champ.',
                settingsRef.current.voiceCoachLang
              );
              return settings.roundSeconds;
            }
            setIsRestPhase(true);
            audioEngine.speak(
              'وقت الاستراحة، تنفس بعمق.',
              'Rest period, catch your breath.',
              settingsRef.current.voiceCoachLang
            );
            return settings.restSeconds;
          } else {
            audioEngine.playBell(1);
            setIsRestPhase(false);
            setCurrentRound((r) => r + 1);
            audioEngine.speak(
              `بداية الجولة ${currentRound + 1}!`,
              `Round ${currentRound + 1}, fight!`,
              settingsRef.current.voiceCoachLang
            );
            return settings.roundSeconds;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    sessionRunning,
    isRestPhase,
    currentRound,
    settings.totalRounds,
    settings.roundSeconds,
    settings.restSeconds,
    logCompletedSession,
  ]);

  // Choreography Driver: Shadowboxing, Combos (+ Drill Repeat Mode), Heavy Bag, Mitts
  useEffect(() => {
    if (!sessionRunning || isRestPhase) return;
    if (
      activeMode !== 'shadow' &&
      activeMode !== 'combos' &&
      activeMode !== 'heavybag' &&
      activeMode !== 'mitts'
    ) {
      return;
    }

    if (activeMode === 'mitts') {
      const chosen =
        selectedComboId !== 'auto'
          ? allCombos.find((c) => c.id === selectedComboId) ?? allCombos[0]
          : allCombos[Math.floor(Math.random() * allCombos.length)];
      const punchMoves = chosen.moves.filter(
        (m) => BOXING_MOVES[m].category === 'punch' || BOXING_MOVES[m].category === 'body'
      );
      mittComboMovesRef.current = punchMoves.length > 0 ? punchMoves : ['jab', 'cross', 'lead_hook'];
      mittComboIdxRef.current = 0;
      setNextMittTarget(false);
      return;
    }

    let cancelled = false;
    let timerId = 0;

    const pickSequence = (): { titleAr: string; titleEn: string; moves: Exclude<MoveId, 'idle'>[] } => {
      if (activeMode === 'heavybag') {
        const phase = HEAVY_BAG_PHASES[heavyBagPhaseRef.current];
        const moves = phase.combos[Math.floor(Math.random() * phase.combos.length)];
        return { titleAr: phase.nameAr, titleEn: phase.nameEn, moves };
      }

      if (activeMode === 'combos' && settingsRef.current.drillEnabled) {
        const chosen =
          allCombos.find((c) => c.id === selectedComboId) ?? allCombos[0];
        return { titleAr: chosen.nameAr, titleEn: chosen.nameEn, moves: chosen.moves };
      }

      if (selectedComboId !== 'auto') {
        const chosen = allCombos.find((c) => c.id === selectedComboId);
        if (chosen) return { titleAr: chosen.nameAr, titleEn: chosen.nameEn, moves: chosen.moves };
      }

      const pick = allCombos[Math.floor(Math.random() * allCombos.length)];
      return { titleAr: pick.nameAr, titleEn: pick.nameEn, moves: pick.moves };
    };

    const runCycle = () => {
      if (cancelled) return;
      const seq = pickSequence();
      setActiveComboMoves(seq.moves);
      setActiveCueTitle(settingsRef.current.lang === 'ar' ? seq.titleAr : seq.titleEn);

      const spokenAr = seq.moves.map((m) => BOXING_MOVES[m].nameAr).join('، ');
      const spokenEn = seq.moves.map((m) => BOXING_MOVES[m].nameEn).join(', ');
      audioEngine.speak(spokenAr, spokenEn, settingsRef.current.voiceCoachLang);

      const stepDelay = Math.max(
        300,
        Math.round(
          640 /
            (settingsRef.current.tempoSpeed *
              (activeMode === 'heavybag' ? HEAVY_BAG_PHASES[heavyBagPhaseRef.current].tempoMultiplier : 1))
        )
      );

      let step = 0;
      const nextStep = () => {
        if (cancelled) return;
        if (step >= seq.moves.length) {
          if (activeMode === 'heavybag') {
            setHeavyBagHud((h) => ({ ...h, combosCompleted: h.combosCompleted + 1 }));
          }
          if (activeMode === 'combos' && settingsRef.current.drillEnabled) {
            setDrillRepsDone((prev) => {
              const next = prev + 1;
              if (next >= settingsRef.current.drillTargetReps) {
                audioEngine.playSuccessChime();
                showFlash(
                  settingsRef.current.lang === 'ar'
                    ? `أتممت ${settingsRef.current.drillTargetReps} تكرارات بنجاح!`
                    : `Mastery Complete (${settingsRef.current.drillTargetReps} reps)!`,
                  'success'
                );
              }
              return next;
            });
          }
          timerId = window.setTimeout(runCycle, Math.max(680, stepDelay * 1.6));
          return;
        }

        const mv = seq.moves[step];
        setActiveStepIndex(step);
        triggerFighterMove(mv);
        setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

        if (activeMode === 'heavybag') {
          sceneRef.current?.strikeHeavyBag(1.05, step % 2 === 0 ? 0.35 : -0.35);
          audioEngine.playBagThud();
          setHeavyBagHud((h) => ({ ...h, strikes: h.strikes + 1 }));
        } else {
          audioEngine.playWhoosh();
        }

        step++;
        timerId = window.setTimeout(nextStep, stepDelay);
      };

      timerId = window.setTimeout(nextStep, 260);
    };

    runCycle();
    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    selectedComboId,
    allCombos,
    setNextMittTarget,
    showFlash,
    triggerFighterMove,
  ]);

  // 3D Sparring Sticks & Counter Loop (5 real punch trajectories + multi-strike combo waves!)
  useEffect(() => {
    if (!sessionRunning || isRestPhase) return;
    if (activeMode !== 'sticks' && activeMode !== 'counter') return;

    let cancelled = false;
    let rafId = 0;
    let spawnTimer = 0;

    const speedMult =
      settingsRef.current.stickSpeed === 'slow'
        ? 0.72
        : settingsRef.current.stickSpeed === 'fast'
        ? 1.32
        : 1.0;

    const launchStrike = (atkType: StickAttackType) => {
      if (cancelled) return;
      const meta = STICK_ATTACK_CATALOG[atkType];
      const s = settingsRef.current;

      activeStickRef.current = {
        type: atkType,
        requiredDodge: meta.requiredDodge,
        progress: 0,
        resolved: 'pending',
        counterMove: activeMode === 'counter' ? meta.counterMove : undefined,
        counterWindowOpen: false,
        spawnedAt: performance.now(),
      };

      setActiveComboMoves([]);
      setActiveCueTitle(
        s.lang === 'ar'
          ? `${meta.nameAr} ← ${meta.dodgeAr}`
          : `${meta.nameEn} -> ${meta.dodgeEn}`
      );
      setActiveCueSub(
        activeMode === 'counter'
          ? s.lang === 'ar'
            ? 'تفادَ العصا أولاً ثم اضرب الكف المضاد!'
            : 'Evade stick first, then punch the counter mitt!'
          : s.lang === 'ar'
          ? 'تفادَ بالكاميرا أو بالأزرار A / S / D / W'
          : 'Evade with Camera or A / S / D / W keys'
      );

      audioEngine.playWhoosh();
      if (s.stickAudioMode === 'voice' || activeMode === 'counter') {
        audioEngine.speak(meta.dodgeAr, meta.dodgeEn, s.voiceCoachLang);
      }

      const durationMs = Math.max(680, Math.round(1250 / (speedMult * s.tempoSpeed)));
      const start = performance.now();

      const animateAttack = () => {
        if (cancelled || !activeStickRef.current) return;
        const p = (performance.now() - start) / durationMs;
        activeStickRef.current.progress = p;
        sceneRef.current?.setStickAttack(atkType, p);

        if (p < 1.0) {
          rafId = requestAnimationFrame(animateAttack);
        } else {
          if (activeStickRef.current.resolved === 'pending') {
            activeStickRef.current.resolved = 'hit';
            audioEngine.playMissThud();
            setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
            showFlash(
              settingsRef.current.lang === 'ar' ? 'أصابتك العصا!' : 'Stick Hit!',
              'danger'
            );
          }
          sceneRef.current?.setStickAttack(null, 0);

          const hasMoreInWave = stickQueueRef.current.length > 0;
          const nextDelay =
            activeMode === 'counter' && activeStickRef.current.counterWindowOpen
              ? 1500
              : hasMoreInWave
              ? Math.max(360, Math.round(520 / speedMult))
              : Math.max(850, Math.round(1350 / speedMult));

          spawnTimer = window.setTimeout(spawnWaveOrNext, nextDelay);
        }
      };

      rafId = requestAnimationFrame(animateAttack);
    };

    const spawnWaveOrNext = () => {
      if (cancelled) return;
      if (stickQueueRef.current.length > 0) {
        const nextType = stickQueueRef.current.shift()!;
        launchStrike(nextType);
        return;
      }

      if (activeMode === 'sticks' && settingsRef.current.stickComboMode) {
        // 2 to 3 strike combo wave!
        const waveLen = Math.random() < 0.55 ? 2 : 3;
        const wave: StickAttackType[] = [];
        for (let i = 0; i < waveLen; i++) {
          wave.push(STICK_TYPES[Math.floor(Math.random() * STICK_TYPES.length)]);
        }
        const first = wave.shift()!;
        stickQueueRef.current = wave;
        launchStrike(first);
      } else {
        const pick = STICK_TYPES[Math.floor(Math.random() * STICK_TYPES.length)];
        launchStrike(pick);
      }
    };

    spawnTimer = window.setTimeout(spawnWaveOrNext, 550);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(spawnTimer);
      stickQueueRef.current = [];
      activeStickRef.current = null;
      sceneRef.current?.setStickAttack(null, 0);
    };
  }, [sessionRunning, isRestPhase, activeMode, settings.stickSpeed, settings.stickComboMode, showFlash]);

  // Tactics Feint & Decision Loop (Green = Hit, Red = Evade, Yellow = Pull Back)
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'tactics') return;

    let cancelled = false;
    let timerId = 0;

    const nextSignal = () => {
      if (cancelled) return;
      const sig = TACTICS_SIGNAL_TYPES[Math.floor(Math.random() * TACTICS_SIGNAL_TYPES.length)];
      tacticsSignalRef.current = sig;
      tacticsResolvedRef.current = false;

      const info = TACTICS_SIGNALS[sig];
      setTacticsHud((prev) => ({ ...prev, activeSignal: sig }));
      setActiveCueTitle(settingsRef.current.lang === 'ar' ? info.labelAr : info.labelEn);
      setActiveCueSub(settingsRef.current.lang === 'ar' ? info.hintAr : info.hintEn);
      sceneRef.current?.setTacticsSignal(sig);
      audioEngine.playWhoosh();

      const windowMs = Math.max(1100, Math.round(1850 / settingsRef.current.tempoSpeed));
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (!tacticsResolvedRef.current) {
          audioEngine.playMissThud();
          setTacticsHud((prev) => ({ ...prev, streak: 0 }));
          showFlash(
            settingsRef.current.lang === 'ar' ? 'انتهى الوقت!' : 'Too Slow!',
            'danger'
          );
        }
        timerId = window.setTimeout(nextSignal, 550);
      }, windowMs);
    };

    timerId = window.setTimeout(nextSignal, 600);
    return () => {
      cancelled = true;
      clearTimeout(timerId);
      tacticsSignalRef.current = null;
      setTacticsHud((prev) => ({ ...prev, activeSignal: null }));
    };
  }, [sessionRunning, isRestPhase, activeMode, showFlash]);

  // Live AI Sparring Combat Loop
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'sparring') return;

    let cancelled = false;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    const attacks: {
      move: Exclude<MoveId, 'idle'>;
      dodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back';
      ar: string;
      en: string;
    }[] = [
      { move: 'jab', dodge: 'slip_right', ar: 'جاب قادم — انزلق يمين!', en: 'Incoming Jab — Slip Right!' },
      { move: 'cross', dodge: 'slip_left', ar: 'كروس قوي — انزلق يسار!', en: 'Incoming Cross — Slip Left!' },
      { move: 'lead_hook', dodge: 'roll_left', ar: 'هوك عريض — تدحرج تحته!', en: 'Wide Hook — Roll Under!' },
      { move: 'rear_uppercut', dodge: 'pull_back', ar: 'أبركت صاعد — اسحب للخلف!', en: 'Rising Uppercut — Pull Back!' },
    ];

    const runExchange = () => {
      if (cancelled) return;
      const atk = attacks[Math.floor(Math.random() * attacks.length)];
      const reactWindowMs = Math.max(760, Math.round(1250 / settingsRef.current.tempoSpeed));

      sparringAttackRef.current = {
        requiredDodge: atk.dodge,
        phase: 'telegraph',
        spawnedAt: performance.now(),
        dodged: false,
      };

      sceneRef.current?.setSparringVisualState('telegraph');
      triggerFighterMove(atk.move);
      audioEngine.playWhoosh();
      audioEngine.speak(atk.ar, atk.en, settingsRef.current.voiceCoachLang);

      setActiveCueTitle(settingsRef.current.lang === 'ar' ? atk.ar : atk.en);
      setSparringHud((prev) => ({
        ...prev,
        phase: 'telegraph',
        statusAr: atk.ar,
        statusEn: atk.en,
      }));

      t1 = window.setTimeout(() => {
        if (cancelled) return;
        const sp = sparringAttackRef.current;
        if (!sp.dodged) {
          sp.phase = 'guard';
          sceneRef.current?.setSparringVisualState('idle');
          audioEngine.playMissThud();
          setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
          setSparringHud((prev) => ({
            ...prev,
            playerHp: Math.max(0, prev.playerHp - 12),
            oppHits: prev.oppHits + 1,
            phase: 'guard',
            statusAr: 'تلقيت لكمة (-12) — حافظ على يديك مرفوعتين!',
            statusEn: 'Hit taken (-12 HP) — keep your guard high!',
          }));
          showFlash(settingsRef.current.lang === 'ar' ? 'أصابتك اللكمة! -12' : 'Hit Taken! -12', 'danger');
          t2 = window.setTimeout(runExchange, 1050);
        } else {
          t2 = window.setTimeout(() => {
            if (cancelled) return;
            sparringAttackRef.current.phase = 'guard';
            sceneRef.current?.setSparringVisualState('idle');
            setSparringHud((prev) => ({ ...prev, phase: 'guard' }));
            t3 = window.setTimeout(runExchange, 750);
          }, 1350);
        }
      }, reactWindowMs);
    };

    t1 = window.setTimeout(runExchange, 700);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      sceneRef.current?.setSparringVisualState('idle');
    };
  }, [sessionRunning, isRestPhase, activeMode, showFlash, triggerFighterMove]);

  // Head Movement & Footwork Drill Loop
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'headfoot') return;

    let cancelled = false;
    let timerId = 0;

    const pool: Exclude<MoveId, 'idle'>[] =
      headFootFocus === 'head'
        ? HEAD_DRILL_MOVES
        : headFootFocus === 'foot'
        ? FOOT_DRILL_MOVES
        : [...HEAD_DRILL_MOVES, ...FOOT_DRILL_MOVES];

    const runCue = () => {
      if (cancelled) return;
      const mv = pool[Math.floor(Math.random() * pool.length)];
      const def = BOXING_MOVES[mv];
      headFootTargetRef.current = { move: mv, resolved: false };

      triggerFighterMove(mv);
      setActiveCueTitle(
        settingsRef.current.lang === 'ar' ? `${def.nameAr} (${def.code})` : `${def.nameEn} (${def.code})`
      );
      setHeadFootHud((prev) => ({ ...prev, activeMove: mv, resolved: false }));
      audioEngine.speak(def.nameAr, def.nameEn, settingsRef.current.voiceCoachLang);

      const windowMs = Math.max(1250, Math.round(2150 / settingsRef.current.tempoSpeed));
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (!headFootTargetRef.current.resolved) {
          setHeadFootHud((prev) => ({ ...prev, streak: 0 }));
        }
        timerId = window.setTimeout(runCue, 420);
      }, windowMs);
    };

    timerId = window.setTimeout(runCue, 550);
    return () => {
      cancelled = true;
      clearTimeout(timerId);
      headFootTargetRef.current = { move: null, resolved: false };
    };
  }, [sessionRunning, isRestPhase, activeMode, headFootFocus, triggerFighterMove]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' && tvMode) {
        setTvMode(false);
        document.exitFullscreen?.().catch(() => {});
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
        return;
      }
      if (e.key === '1') handleStrikeAction('jab');
      else if (e.key === '2') handleStrikeAction('cross');
      else if (e.key === '3') handleStrikeAction('lead_hook');
      else if (e.key === '4') handleStrikeAction('rear_hook');
      else if (e.key === '5') handleStrikeAction('lead_uppercut');
      else if (e.key === '6') handleStrikeAction('rear_uppercut');
      else if (e.key === 'a' || e.key === 'A') handleDodgeAction('slip_left');
      else if (e.key === 'd' || e.key === 'D') handleDodgeAction('slip_right');
      else if (e.key === 's' || e.key === 'S') handleDodgeAction('roll_left');
      else if (e.key === 'w' || e.key === 'W') handleDodgeAction('pull_back');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStrikeAction, handleDodgeAction, tvMode]);

  const handleToggleSession = useCallback(() => {
    audioEngine.unlock();
    if (section === 'studio') setSection('arena');

    if (sessionRunning) {
      setSessionRunning(false);
      audioEngine.stopSpeech();
      logCompletedSession();
    } else {
      sessionStartRef.current = Date.now();
      bagSwitchCounterRef.current = 0;
      setIsRestPhase(false);
      setCurrentRound(1);
      setSecondsLeft(settings.roundSeconds);
      setLiveStats({ strikes: 0, dodges: 0, hitsTaken: 0, bestReactionMs: null });
      setMittsHud({ combosCompleted: 0, hits: 0, required: 0 });
      setHeavyBagHud({ switches: 0, strikes: 0, combosCompleted: 0 });
      setTacticsHud({ activeSignal: null, correct: 0, streak: 0, points: 0 });
      setSparringHud({
        playerHp: 100,
        opponentHp: 100,
        score: 0,
        playerHits: 0,
        oppHits: 0,
        phase: 'guard',
        statusAr: 'بدأت الجولة — حافظ على دفاعك!',
        statusEn: 'Round live — keep your guard tight!',
      });
      setHeadFootHud({ activeMove: null, successCount: 0, streak: 0, points: 0, resolved: false });
      setSessionRunning(true);
      audioEngine.playBell(1);
      audioEngine.speak('بداية الجولة الأولى! استعد!', 'Round one, fight!', settings.voiceCoachLang);
    }
  }, [section, sessionRunning, settings.roundSeconds, settings.voiceCoachLang, logCompletedSession]);

  const handleResetSession = useCallback(() => {
    audioEngine.unlock();
    audioEngine.stopSpeech();
    setSessionRunning(false);
    setIsRestPhase(false);
    setCurrentRound(1);
    setSecondsLeft(settings.roundSeconds);
    setActiveComboMoves([]);
    setActiveStepIndex(0);
    setLiveStats({ strikes: 0, dodges: 0, hitsTaken: 0, bestReactionMs: null });
    setMittsHud({ combosCompleted: 0, hits: 0, required: 0 });
    setHeavyBagHud({ switches: 0, strikes: 0, combosCompleted: 0 });
    setTacticsHud({ activeSignal: null, correct: 0, streak: 0, points: 0 });
    setSparringHud({
      playerHp: 100,
      opponentHp: 100,
      score: 0,
      playerHits: 0,
      oppHits: 0,
      phase: 'idle',
      statusAr: 'تمت إعادة التصفير — جاهز للبدء',
      statusEn: 'Reset complete — ready',
    });
    setHeadFootHud({ activeMove: null, successCount: 0, streak: 0, points: 0, resolved: false });
    sceneRef.current?.setSparringVisualState('idle');
    showFlash(settings.lang === 'ar' ? 'تمت إعادة الجولة' : 'Round Reset', 'neutral');
  }, [settings.roundSeconds, settings.lang, showFlash]);

  const handleToggleTvMode = useCallback(() => {
    setTvMode((prev) => {
      const next = !prev;
      if (next) {
        if (section === 'studio') setSection('arena');
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  }, [section]);

  // Combo Lab Handlers
  const handlePlayLabCombo = useCallback(() => {
    audioEngine.unlock();
    if (labSequence.length === 0) return;
    setActiveComboMoves(labSequence);
    setActiveCueTitle(
      labName.trim() || (settings.lang === 'ar' ? 'معاينة الكومبو المخصص' : 'Custom Combo Preview')
    );

    const stepMs = Math.max(360, Math.round(700 / settings.tempoSpeed));
    labSequence.forEach((mv, idx) => {
      window.setTimeout(() => {
        setActiveStepIndex(idx);
        setActiveLabMove(mv);
        triggerFighterMove(mv);
        audioEngine.playWhoosh();
      }, idx * stepMs);
    });
  }, [labSequence, labName, settings.lang, settings.tempoSpeed, triggerFighterMove]);

  const handleSaveLabCombo = useCallback(() => {
    if (labSequence.length === 0) return;
    const title = labName.trim() || (settings.lang === 'ar' ? 'كومبو مخصص' : 'Custom Combo');
    const created: ComboDefinition = {
      id: `custom-${Date.now()}`,
      nameAr: title,
      nameEn: title,
      level: 'pro',
      moves: [...labSequence],
      isCustom: true,
    };
    setCustomCombos((prev) => {
      const next = [created, ...prev];
      try {
        localStorage.setItem(CUSTOM_COMBOS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setSelectedComboId(created.id);
    setLabName('');
    showFlash(settings.lang === 'ar' ? 'تم حفظ الكومبو بنجاح!' : 'Combo Saved!', 'success');
  }, [labSequence, labName, settings.lang, showFlash]);

  // Video Fighter Pack CRUD
  const handleCreatePack = useCallback(
    async (name: string) => {
      const created = await createFighterPack(name);
      setFighterPacks((prev) => [...prev, created]);
      updateSettings({ activeVideoPackId: created.id, fighterSource: 'video' });
      showFlash(settings.lang === 'ar' ? `تم إنشاء الحزمة: ${name}` : `Created: ${name}`, 'success');
    },
    [settings.lang, showFlash, updateSettings]
  );

  const handleDeletePack = useCallback(
    async (packId: string) => {
      await deleteFighterPack(packId);
      setFighterPacks((prev) => {
        const next = prev.filter((p) => p.id !== packId);
        if (settings.activeVideoPackId === packId && next.length > 0) {
          updateSettings({ activeVideoPackId: next[0].id });
        }
        return next;
      });
    },
    [settings.activeVideoPackId, updateSettings]
  );

  const handleUploadMoveClip = useCallback(
    async (moveId: MoveId, file: File) => {
      if (!activePack) return;
      const saved = await saveMoveVideoClip(activePack.id, moveId, file);
      setPackClips((prev) => {
        const old = prev[moveId];
        if (old?.url) URL.revokeObjectURL(old.url);
        return { ...prev, [moveId]: saved };
      });
      updateSettings({ fighterSource: 'video' });
      showFlash(
        settings.lang === 'ar' ? 'تم حفظ فيديو الحركة بنجاح!' : 'Move video saved!',
        'success'
      );
    },
    [activePack, settings.lang, showFlash, updateSettings]
  );

  const handleDeleteMoveClip = useCallback(
    async (moveId: MoveId) => {
      if (!activePack) return;
      await deleteMoveVideoClip(activePack.id, moveId);
      setPackClips((prev) => {
        const copy = { ...prev };
        if (copy[moveId]?.url) URL.revokeObjectURL(copy[moveId]!.url);
        delete copy[moveId];
        return copy;
      });
    },
    [activePack]
  );

  // Custom FBX / GLB Upload
  const handleUploadModel = useCallback(
    async (file: File) => {
      if (!sceneRef.current) return;
      setModelStatus(settings.lang === 'ar' ? 'جارٍ تحميل المجسم...' : 'Loading model...');
      try {
        const name = await sceneRef.current.loadCustomModel(file);
        setCustomModelName(name);
        updateSettings({ fighterSource: 'custom3d' });
        setModelStatus(settings.lang === 'ar' ? `تم تفعيل: ${name}` : `Active: ${name}`);
      } catch {
        setModelStatus(
          settings.lang === 'ar'
            ? 'تعذر قراءة الملف — اختر ملف .fbx أو .glb صالح'
            : 'Invalid .fbx or .glb file'
        );
      }
    },
    [settings.lang, updateSettings]
  );

  const handleResetModel = useCallback(() => {
    sceneRef.current?.clearCustomModel();
    setCustomModelName(null);
    setModelStatus(null);
    updateSettings({ fighterSource: '3d' });
  }, [updateSettings]);

  const mobileTabs: {
    id: MainSection;
    labelAr: string;
    labelEn: string;
    Icon: typeof Flame;
  }[] = [
    { id: 'arena', labelAr: 'الحلبة', labelEn: 'Arena', Icon: Flame },
    { id: 'interactive', labelAr: 'التفاعل', labelEn: 'Coach', Icon: Hand },
    { id: 'combos', labelAr: 'الكومبو', labelEn: 'Combos', Icon: PlusSquare },
    { id: 'sparring', labelAr: 'اسبارنج', labelEn: 'Spar', Icon: Swords },
    { id: 'headfoot', labelAr: 'الرأس', labelEn: 'Head', Icon: Brain },
    { id: 'studio', labelAr: 'الملاكم', labelEn: 'Studio', Icon: Sliders },
  ];

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#090B0E] text-[#F8FAFC] flex flex-col select-none">
      {!tvMode && (
        <TopBar
          lang={settings.lang}
          section={section}
          onSelectSection={setSection}
          sessionRunning={sessionRunning}
          onToggleSession={handleToggleSession}
          onResetSession={handleResetSession}
          onOpenGuide={() => setGuideOpen(true)}
          tvMode={tvMode}
          onToggleTvMode={handleToggleTvMode}
        />
      )}

      <main className="relative flex-1 flex flex-col overflow-hidden min-h-0">
        {/* Stage (WebGL 3D OR Custom Video Fighter) */}
        <div
          className={
            section === 'studio' && !tvMode
              ? 'hidden'
              : 'flex-1 flex flex-col relative min-h-0 overflow-y-auto md:overflow-hidden'
          }
        >
          <ArenaViewport
            canvasMountRef={canvasMountRef}
            videoRef={videoRef}
            overlayCanvasRef={overlayCanvasRef}
            lang={settings.lang}
            arenaTheme={settings.arena}
            mode={activeMode}
            sessionRunning={sessionRunning}
            onToggleSession={handleToggleSession}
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
            mittsHud={mittsHud}
            heavyBagHud={heavyBagHud}
            tacticsHud={tacticsHud}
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
            tvMode={tvMode}
            onExitTvMode={handleToggleTvMode}
            useVideoFighter={useVideoFighter}
            videoClips={packClips}
            videoActiveMove={videoActiveMove}
            videoMoveNonce={videoMoveNonce}
            videoPackName={activePack?.name ?? 'Video Fighter'}
            tempoSpeed={settings.tempoSpeed}
          />

          {!tvMode && (
            <ControlDock
              lang={settings.lang}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((c) => !c)}
              section={section}
              interactiveSubMode={interactiveSubMode}
              onSelectInteractiveSubMode={(m) => {
                setInteractiveSubMode(m);
                if (m === 'mitts') setNextMittTarget(false);
              }}
              headFootFocus={headFootFocus}
              onSelectHeadFootFocus={setHeadFootFocus}
              combos={allCombos}
              selectedComboId={selectedComboId}
              onSelectCombo={(id) => {
                setSelectedComboId(id);
                setDrillRepsDone(0);
              }}
              heavyBagPhase={heavyBagPhase}
              onSelectHeavyBagPhase={setHeavyBagPhase}
              settings={settings}
              onUpdateSettings={updateSettings}
              cameraActive={cameraState.active}
              onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
              onCalibrateCamera={calibrate}
              onTriggerManualStrike={(mv) => handleStrikeAction(mv)}
              onTriggerManualDodge={handleDodgeAction}
              onTriggerHeadFootAction={handleHeadFootButton}
              drillRepsDone={drillRepsDone}
              onResetDrillReps={() => setDrillRepsDone(0)}
              labSequence={labSequence}
              labName={labName}
              onChangeLabName={setLabName}
              onAddLabMove={(mv) => {
                setLabSequence((prev) => [...prev, mv]);
                setActiveLabMove(mv);
                triggerFighterMove(mv);
              }}
              onClearLab={() => setLabSequence([])}
              onPopLabMove={() => setLabSequence((prev) => prev.slice(0, -1))}
              onPlayLabCombo={handlePlayLabCombo}
              onSaveLabCombo={handleSaveLabCombo}
              activeLabMove={activeLabMove}
            />
          )}
        </div>

        {/* Studio & Settings Panel (WebGL paused automatically for instant speed!) */}
        {section === 'studio' && !tvMode && (
          <div className="flex-1 overflow-y-auto bg-[#090B0E] px-4 md:px-10 py-5">
            <div className="max-w-5xl mx-auto space-y-5">
              {/* Studio vs Settings Switcher */}
              <div className="flex items-center gap-2 p-1 bg-[#121722] border border-white/[0.08] rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setStudioSubTab('fighter')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    studioSubTab === 'fighter'
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Activity className="w-4 h-4" />
                  <span>
                    {settings.lang === 'ar' ? 'استوديو الملاكم (فيديو و3D)' : 'Fighter Video Studio'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudioSubTab('settings')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    studioSubTab === 'settings'
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Sliders className="w-4 h-4" />
                  <span>
                    {settings.lang === 'ar' ? 'الإعدادات، الصوت، والسجل' : 'Settings, Audio & Log'}
                  </span>
                </button>
              </div>

              {studioSubTab === 'fighter' ? (
                <FighterStudioPanel
                  lang={settings.lang}
                  fighterSource={settings.fighterSource}
                  onSelectFighterSource={(src: FighterSource) =>
                    updateSettings({ fighterSource: src })
                  }
                  packs={fighterPacks}
                  activePackId={activePack?.id ?? null}
                  onSelectPack={(packId) => updateSettings({ activeVideoPackId: packId })}
                  onCreatePack={handleCreatePack}
                  onDeletePack={handleDeletePack}
                  packClips={packClips}
                  onUploadMoveClip={handleUploadMoveClip}
                  onDeleteMoveClip={handleDeleteMoveClip}
                  customModelName={customModelName}
                  onUploadModel={handleUploadModel}
                  onResetModel={handleResetModel}
                  modelStatus={modelStatus}
                />
              ) : (
                <ProfileSetupPanel
                  settings={settings}
                  onUpdateSettings={updateSettings}
                  history={history}
                  onClearHistory={() => {
                    setHistory([]);
                    try {
                      localStorage.removeItem(HISTORY_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  cameraActive={cameraState.active}
                  cameraError={cameraState.error}
                  onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
                  onTestAudio={() =>
                    audioEngine.testAudio(settings.lang, settings.voiceCoachLang)
                  }
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile 6-Tab Bottom Navigation Bar */}
      {!tvMode && (
        <nav
          aria-label={settings.lang === 'ar' ? 'شريط التنقل السفلي' : 'Mobile Navigation'}
          className="lg:hidden shrink-0 h-16 bg-[#0B0E13] border-t border-white/[0.08] grid grid-cols-6 px-1 z-40"
        >
          {mobileTabs.map(({ id, labelAr, labelEn, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#EF4444]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {settings.lang === 'ar' ? labelAr : labelEn}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      <GuideModal lang={settings.lang} open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}

export default App;
