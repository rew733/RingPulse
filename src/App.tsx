import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  Flame,
  Home,
  Menu,
  Scissors,
  Shield,
  Sliders,
  User,
} from 'lucide-react';
import type {
  ActiveProgramRun,
  ActiveStickAttack,
  ChallengeId,
  ChallengeRecords,
  CobraHudState,
  ComboDefinition,
  ConditioningHudState,
  ConditioningPreset,
  DoubleEndBagHudState,
  DrillsSubTab,
  ExtrasSubTab,
  FightIqHudState,
  FightIqScenarioId,
  FightNightBoutResult,
  FightNightCareerRecord,
  FightNightOpponent,
  FighterProfile,
  FighterRadarMetrics,
  FighterSource,
  FormFaultEvent,
  HeadFootFocus,
  HeadFootHudState,
  HeavyBagHudState,
  HeavyBagPhase,
  InteractiveSubMode,
  MainSection,
  MittsHudState,
  MoveId,
  ProgramProgressMap,
  PunchBreakdown,
  PunchClass,
  ReactionHudState,
  SessionRecord,
  SlipBagHudState,
  SparringArchetype,
  SparringCornerAdvice,
  SparringHudState,
  SparringRange,
  SpeedBagHudState,
  StickAttackType,
  StructuredCamp,
  StudioSubTab,
  TacticsHudState,
  TacticsSignalType,
  TimingRopeHudState,
  TrainingMode,
  TrainingSettings,
  WarmupHudState,
  WarmupRoutineId,
} from './types/boxing';
import {
  BOXING_MOVES,
  FIGHTER_STYLE_PROFILES,
  FOOT_DRILL_MOVES,
  getCombosForStyle,
  HEAD_DRILL_MOVES,
  HEAVY_BAG_PHASES,
  PRESET_COMBOS,
  STICK_ATTACK_CATALOG,
  TACTICS_SIGNALS,
} from './data/boxingData';
import { FIGHT_IQ_SCENARIOS, WARMUP_ROUTINES } from './data/newDrillsData';
import {
  AUDIO_INTENSITY_CONFIG,
  pickNextAudioCue,
  type AudioCoachFocus,
  type AudioCoachIntensity,
} from './data/audioCoachCues';
import { BoxingSceneEngine } from './three/BoxingSceneEngine';
import { audioEngine } from './utils/audioEngine';
import {
  BAG_PHASE_ORDER,
  buildCustomFilteredMoves,
  CHALLENGE_RECORDS_KEY,
  CONDITIONING_PROGRAMS,
  CUSTOM_COMBOS_KEY,
  DEFAULT_CHALLENGE_RECORDS,
  DEFAULT_SETTINGS,
  getMoveMittSide,
  HISTORY_KEY,
  loadArray,
  loadJson,
  makeInitialSparringHud,
  PYRAMID_LADDER,
  SETTINGS_KEY,
  STICK_TYPES,
  TACTICS_SIGNAL_TYPES,
} from './data/appConfig';
import {
  applySessionToProfile,
  computeSessionRadar,
  getTierMeta,
  loadFighterProfile,
} from './utils/fighterProfile';
import {
  getLevelDefaults,
  loadOnboardingPrefs,
  saveOnboardingPrefs,
  type OnboardingPreferences,
} from './utils/onboardingPlan';
import { useCameraTracker } from './hooks/useCameraTracker';
import { useBagAccelerometer } from './hooks/useBagAccelerometer';
import { useMicPunchCounter } from './hooks/useMicPunchCounter';
import { useWakeLockAndAudioSync } from './hooks/useWakeLockAndAudioSync';
import { useVideoFighterPacks } from './hooks/useVideoFighterPacks';
import { useDrillEngines } from './hooks/useDrillEngines';
import { ActiveRoundHeader } from './components/ActiveRoundHeader';
import { TopBar } from './components/TopBar';
import { HomeHubView } from './components/HomeHubView';
import { ArenaViewport } from './components/ArenaViewport';
import { ControlDock } from './components/ControlDock';
import { FighterStudioPanel } from './components/FighterStudioPanel';
import { ProfileSetupPanel } from './components/ProfileSetupPanel';
import { ExtrasHubPanel } from './components/ExtrasHubPanel';
import { OfflineBanner } from './components/PWAInstallButton';
import { RestBreathingBar } from './components/RestBreathingBar';
import { GuideModal } from './components/GuideModal';
import {
  DEFAULT_CAREER_RECORD,
  loadFightNightCareer,
  loadWeeklyPlanDone,
  saveFightNightCareer,
  saveWeeklyPlanDone,
  type WeeklyPlanDay,
} from './data/extrasData';
import { FighterCardModal } from './components/FighterCardModal';
import { ReplayModal } from './components/ReplayModal';
import { CampsModal } from './components/CampsModal';
import { WorkoutBuilderModal } from './components/WorkoutBuilderModal';
import { ChallengesModal } from './components/ChallengesModal';
import { ProgramsModal } from './components/ProgramsModal';
import {
  computeCoachAnalysis,
  estimateCaloriesKcal,
  PostWorkoutReportModal,
} from './components/PostWorkoutReportModal';
import {
  getSuggestedResumeProgram,
  loadProgramProgress,
  markProgramDayCompleted,
} from './data/trainingPrograms';
import {
  computeTenPointScore,
  createSparringMemory,
  evaluatePlayerInitiativeStrike,
  getRangeDepthZ,
  getTopHabit,
  pickShadowComboForRange,
  planNextOpponentTurn,
  RANGE_PROFILES,
  SPARRING_ARCHETYPES,
  SPARRING_PACE_CONFIG,
  type SparringMemory,
} from './engine/sparringAI';
import { requestCornerCoachAdvice } from './services/aiCoachClient';
import type { LegendBlueprint } from './data/legendBlueprints';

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

  // Navigation (starts on clean editorial Home Hub)
  const [section, setSection] = useState<MainSection>('home');
  const [interactiveSubMode, setInteractiveSubMode] = useState<InteractiveSubMode>('mitts');
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>('fighter');
  const [extrasSubTab, setExtrasSubTab] = useState<ExtrasSubTab>('formcheck');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [tvMode, setTvMode] = useState(false);

  // Pro Suite (Extras) live states
  const [formFaults, setFormFaults] = useState<FormFaultEvent[]>([]);
  const [career, setCareer] = useState<FightNightCareerRecord>(() => loadFightNightCareer());
  const [activeFightNightBout, setActiveFightNightBout] = useState<FightNightOpponent | null>(null);
  const activeFightNightBoutRef = useRef<FightNightOpponent | null>(null);
  activeFightNightBoutRef.current = activeFightNightBout;
  const fightNightRoundScoresRef = useRef<{ round: number; player: number; opp: number }[]>([]);
  const recentPunchHistoryRef = useRef<Exclude<MoveId, 'idle'>[]>([]);
  const strikesSinceDodgeRef = useRef<number>(0);
  const lastFormFaultAtRef = useRef<number>(0);
  const [completedWeekDays, setCompletedWeekDays] = useState<number[]>(() => loadWeeklyPlanDone());
  const [onboardingPrefs, setOnboardingPrefs] = useState<OnboardingPreferences>(() =>
    loadOnboardingPrefs()
  );

  const pushFormFault = useCallback(
    (
      type: FormFaultEvent['type'],
      titleAr: string,
      titleEn: string,
      fixAr: string,
      fixEn: string
    ) => {
      const now = Date.now();
      if (type !== 'guard_drop' && now - lastFormFaultAtRef.current < 4200) return;
      lastFormFaultAtRef.current = now;
      setFormFaults((prev) => [
        {
          id: `${type}-${now}-${Math.random().toString(36).slice(2, 5)}`,
          type,
          timestamp: now,
          titleAr,
          titleEn,
          fixAr,
          fixEn,
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  // Active mode selections
  const [selectedComboId, setSelectedComboId] = useState<string>('auto');
  const [heavyBagPhase, setHeavyBagPhase] = useState<HeavyBagPhase>('power');
  const [headFootFocus, setHeadFootFocus] = useState<HeadFootFocus>('both');

  // Drill Repeat Mode counter
  const [drillRepsDone, setDrillRepsDone] = useState(0);

  // Video fighter playback cue state (packs/clips managed by useVideoFighterPacks)
  const [videoActiveMove, setVideoActiveMove] = useState<MoveId>('idle');
  const [videoMoveNonce, setVideoMoveNonce] = useState(0);
  const [videoMoveDurationMs, setVideoMoveDurationMs] = useState(760);

  // Session & Clock
  const [sessionRunning, setSessionRunning] = useState(false);
  const [isRestPhase, setIsRestPhase] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(settings.roundSeconds);
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;

  // Step 5: Live Rhythm BPM beat index & Final-30s Championship Speed Finisher
  const [metronomeBeat, setMetronomeBeat] = useState(-1);
  const [effectiveMetronomeBpm, setEffectiveMetronomeBpm] = useState(settings.metronomeBpm);
  const championshipFinisherEnabled = settings.championshipFinisherEnabled ?? true;
  const championshipFinisherBoost = settings.championshipFinisherBoost ?? 25;
  const isChampionshipFinisherActive =
    sessionRunning &&
    !isRestPhase &&
    championshipFinisherEnabled &&
    secondsLeft <= 30 &&
    secondsLeft > 0;
  const isChampionshipFinisherRef = useRef(isChampionshipFinisherActive);
  isChampionshipFinisherRef.current = isChampionshipFinisherActive;
  const handleMetronomeBeat = useCallback((beatIndex: number, effectiveBpm: number) => {
    setMetronomeBeat(beatIndex);
    setEffectiveMetronomeBpm(effectiveBpm);
  }, []);

  // Step 2: Eyes-Closed Audio Reaction Coach (Bas Rutten / Precision Striking style)
  const [audioCoachIntensity, setAudioCoachIntensity] = useState<AudioCoachIntensity>('sharp');
  const [audioCoachFocus, setAudioCoachFocus] = useState<AudioCoachFocus>('all');
  const [audioCoachPipEnabled, setAudioCoachPipEnabled] = useState(true);
  const [audioCoachCueCode, setAudioCoachCueCode] = useState('');
  const [audioCoachCount, setAudioCoachCount] = useState(0);
  const [audioPocketDim, setAudioPocketDim] = useState(false);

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
    guardDrops: 0,
    exactMatches: 0,
    bestReactionMs: null as number | null,
  });

  // Fighter Progression, Camps, Replay & Guard Alert states
  const [fighterProfile, setFighterProfile] = useState<FighterProfile>(() => loadFighterProfile());
  const [fighterCardOpen, setFighterCardOpen] = useState(false);
  const [cardSummary, setCardSummary] = useState<{
    radar: FighterRadarMetrics;
    xpEarned: number;
    newBadges: string[];
  } | null>(null);
  const [campsOpen, setCampsOpen] = useState(false);
  const [programsOpen, setProgramsOpen] = useState(false);
  const [programProgress, setProgramProgress] = useState<ProgramProgressMap>(() =>
    loadProgramProgress()
  );
  const [activeProgramRun, setActiveProgramRun] = useState<ActiveProgramRun | null>(null);
  const [reportRecord, setReportRecord] = useState<SessionRecord | null>(null);
  const [prepCountdown, setPrepCountdown] = useState<number | null>(null);
  const [activeCamp, setActiveCamp] = useState<StructuredCamp | null>(null);
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [customSlowMoUrl, setCustomSlowMoUrl] = useState<string | null>(null);
  const [campRefreshNonce, setCampRefreshNonce] = useState(0);
  const [guardAlertActive, setGuardAlertActive] = useState(false);
  const [shadowPaceDelta, setShadowPaceDelta] = useState<number | null>(null);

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

  const [sparringHud, setSparringHud] = useState<SparringHudState>(() =>
    makeInitialSparringHud('outboxer', false)
  );
  const [shadowActiveRange, setShadowActiveRange] = useState<SparringRange>('mid');
  const shadowActiveRangeRef = useRef<SparringRange>('mid');
  const shadowRangeCycleRef = useRef(0);
  const [cornerCoachAdvice, setCornerCoachAdvice] = useState<SparringCornerAdvice | null>(null);
  const [cornerCoachLoading, setCornerCoachLoading] = useState(false);

  const [headFootHud, setHeadFootHud] = useState<HeadFootHudState>({
    activeMove: null,
    successCount: 0,
    streak: 0,
    points: 0,
    resolved: false,
  });

  // New Feature States: Cobra Reflex Bag, Reaction Burst, Conditioning HIIT/Rope, Workout Builder, Challenges
  const [conditioningActive, setConditioningActive] = useState(false);
  const [conditioningPreset, setConditioningPreset] = useState<ConditioningPreset>('jumprope');
  const [conditioningHud, setConditioningHud] = useState<ConditioningHudState>(() => {
    const first = CONDITIONING_PROGRAMS.jumprope[0];
    return {
      preset: 'jumprope',
      exerciseAr: first.exerciseAr,
      exerciseEn: first.exerciseEn,
      subCueAr: first.subCueAr,
      subCueEn: first.subCueEn,
      isWork: first.isWork,
      intervalLeft: first.durationSec,
      intervalTotal: first.durationSec,
      stepIndex: 0,
      totalSteps: CONDITIONING_PROGRAMS.jumprope.length,
      caloriesKcal: 0,
    };
  });

  const [cobraHud, setCobraHud] = useState<CobraHudState>({
    hits: 0,
    slips: 0,
    streak: 0,
    phase: 'ready',
  });

  const [doubleEndHud, setDoubleEndHud] = useState<DoubleEndBagHudState>({
    hits: 0,
    cleanSnaps: 0,
    slips: 0,
    streak: 0,
    bestStreak: 0,
    phase: 'ready',
  });

  // New Drills Hub & 3D SpeedBag / SlipBag States
  const [drillsSubTab, setDrillsSubTab] = useState<DrillsSubTab>('warmup');
  const [warmupRoutineId, setWarmupRoutineId] = useState<WarmupRoutineId>('prefight');
  const [warmupHud, setWarmupHud] = useState<WarmupHudState>(() => {
    const first = WARMUP_ROUTINES.prefight.steps[0];
    return {
      routineId: 'prefight',
      stepIndex: 0,
      totalSteps: WARMUP_ROUTINES.prefight.steps.length,
      titleAr: first.titleAr,
      titleEn: first.titleEn,
      cueAr: first.cueAr,
      cueEn: first.cueEn,
      bpm: first.bpm,
      stepTimeLeft: first.durationSec,
      stepDuration: first.durationSec,
    };
  });

  const [fightIqScenarioId, setFightIqScenarioId] = useState<FightIqScenarioId>('corner_escape');
  const [fightIqHud, setFightIqHud] = useState<FightIqHudState>(() => {
    const sc = FIGHT_IQ_SCENARIOS.corner_escape;
    return {
      scenarioId: 'corner_escape',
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
    };
  });

  const [speedBagHud, setSpeedBagHud] = useState<SpeedBagHudState>({
    hits: 0,
    streak: 0,
    bestStreak: 0,
    bpm: 0,
    rhythmQuality: 'ready',
  });

  const [slipBagHud, setSlipBagHud] = useState<SlipBagHudState>({
    slips: 0,
    counters: 0,
    streak: 0,
    swingSide: 'center',
  });

  const [timingRopeHud, setTimingRopeHud] = useState<TimingRopeHudState>({
    cleanHits: 0,
    ropeBreaks: 0,
    stickDodges: 0,
    stickHits: 0,
    goldenCounters: 0,
    streak: 0,
    score: 0,
    ropeState: 'open',
    counterReady: false,
  });
  const timingRopeCounterUntilRef = useRef<number>(0);

  const [reactionHud, setReactionHud] = useState<ReactionHudState>({
    phase: 'idle',
    tone: 'green',
    promptAr: 'اضرب 1-2 الآن!',
    promptEn: 'STRIKE 1-2 NOW!',
    actionType: 'strike',
    burstsDone: 0,
    lastReactionMs: null,
    bestReactionMs: null,
    avgReactionMs: null,
  });

  const [workoutBuilderOpen, setWorkoutBuilderOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [activeChallenge, setActiveChallenge] = useState<ChallengeId | null>(null);
  const [pyramidStep, setPyramidStep] = useState(0);
  const [ironGuardCleanSec, setIronGuardCleanSec] = useState(0);
  const [challengeRecords, setChallengeRecords] = useState<ChallengeRecords>(() =>
    loadJson(CHALLENGE_RECORDS_KEY, DEFAULT_CHALLENGE_RECORDS)
  );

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
  const mittStepResolvedRef = useRef<boolean>(false);
  const mittStepSpawnedAtRef = useRef<number>(0);
  const cameraActiveRef = useRef<boolean>(false);

  const cobraPhaseRef = useRef<'ready' | 'rebound' | 'counter'>('ready');
  const cobraReboundTimerRef = useRef<number>(0);
  const cobraSettleTimerRef = useRef<number>(0);
  const doubleEndPhaseRef = useRef<'ready' | 'rebound' | 'sweetspot'>('ready');
  const doubleEndReboundTimerRef = useRef<number>(0);
  const doubleEndSettleTimerRef = useRef<number>(0);
  const doubleEndLastSideRef = useRef<'left' | 'right'>('right');
  const reactionStateRef = useRef<{
    phase: 'idle' | 'waiting' | 'burst';
    actionType: 'strike' | 'dodge';
    burstAt: number;
    resolved: boolean;
    samples: number[];
  }>({
    phase: 'idle',
    actionType: 'strike',
    burstAt: 0,
    resolved: false,
    samples: [],
  });
  const activeChallengeRef = useRef<ChallengeId | null>(null);
  activeChallengeRef.current = activeChallenge;
  const pyramidStepRef = useRef<number>(0);
  const ironGuardCleanSecRef = useRef<number>(0);
  const challengeRecordsRef = useRef<ChallengeRecords>(challengeRecords);
  challengeRecordsRef.current = challengeRecords;

  const tacticsSignalRef = useRef<TacticsSignalType | null>(null);
  const tacticsResolvedRef = useRef<boolean>(false);

  const sparringMemoryRef = useRef<SparringMemory>(createSparringMemory('outboxer'));
  const cameraGuardRef = useRef<'high' | 'low' | 'unknown'>('unknown');
  const playerManualBlockUntilRef = useRef<number>(0);
  const isRestPhaseRef = useRef<boolean>(false);
  isRestPhaseRef.current = isRestPhase;
  const lastSparringStrikeAtRef = useRef<number>(0);

  const speedBagLastHitAtRef = useRef<number>(0);
  const speedBagLastSideRef = useRef<'left' | 'right' | null>(null);
  const fightIqActiveCueRef = useRef<{
    allowedActions: string[];
    expectedKind: 'dodge' | 'strike' | 'block' | 'footwork';
    resolved: boolean;
  } | null>(null);

  const sparringAttackRef = useRef<{
    requiredDodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back';
    phase:
      | 'guard'
      | 'shell_guard'
      | 'footwork'
      | 'telegraph'
      | 'feint'
      | 'counter_window'
      | 'stunned'
      | 'opp_block'
      | 'opp_evade';
    spawnedAt: number;
    dodged: boolean;
    blocked: boolean;
    isFeint: boolean;
    stepDamage: number;
    counterExpiresAt: number;
  }>({
    requiredDodge: 'slip_right',
    phase: 'guard',
    spawnedAt: 0,
    dodged: false,
    blocked: false,
    isFeint: false,
    stepDamage: 10,
    counterExpiresAt: 0,
  });

  const headFootTargetRef = useRef<{ move: Exclude<MoveId, 'idle'> | null; resolved: boolean }>({
    move: null,
    resolved: false,
  });

  const bagSwitchCounterRef = useRef<number>(0);
  const roundElapsedRef = useRef<number>(0);
  const guardAlertTimerRef = useRef<number>(0);

  const allCombos = useMemo(() => [...PRESET_COMBOS, ...customCombos], [customCombos]);
  const styledCombos = useMemo(
    () => getCombosForStyle(allCombos, settings.fighterStyle),
    [allCombos, settings.fighterStyle]
  );
  const activeCampRef = useRef<StructuredCamp | null>(null);
  activeCampRef.current = activeCamp;
  const activeProgramRunRef = useRef<ActiveProgramRun | null>(null);
  activeProgramRunRef.current = activeProgramRun;
  const currentRoundRef = useRef<number>(1);
  currentRoundRef.current = currentRound;
  const punchBreakdownRef = useRef<PunchBreakdown>({
    jab: 0,
    cross: 0,
    hook: 0,
    uppercut: 0,
    body: 0,
  });
  const roundStrikesRef = useRef<number[]>([0]);
  const prepTimerRef = useRef<number>(0);
  const prepStartCallbackRef = useRef<(() => void) | null>(null);
  const liveStatsRef = useRef(liveStats);
  liveStatsRef.current = liveStats;
  const fighterProfileRef = useRef(fighterProfile);
  fighterProfileRef.current = fighterProfile;

  const resumeProgram = useMemo(
    () => getSuggestedResumeProgram(programProgress),
    [programProgress]
  );

  const resetSessionAnalytics = useCallback(() => {
    punchBreakdownRef.current = { jab: 0, cross: 0, hook: 0, uppercut: 0, body: 0 };
    roundStrikesRef.current = [0];
  }, []);

  const recordPunchMetric = useCallback((move: Exclude<MoveId, 'idle'>) => {
    const pb = punchBreakdownRef.current;
    if (move === 'jab') pb.jab += 1;
    else if (move === 'cross') pb.cross += 1;
    else if (move === 'lead_hook' || move === 'rear_hook') pb.hook += 1;
    else if (move === 'lead_uppercut' || move === 'rear_uppercut') pb.uppercut += 1;
    else if (move === 'body_left' || move === 'body_right') pb.body += 1;

    const rIdx = Math.max(0, currentRoundRef.current - 1);
    while (roundStrikesRef.current.length <= rIdx) {
      roundStrikesRef.current.push(0);
    }
    roundStrikesRef.current[rIdx] += 1;
  }, []);

  // Keep screen awake, sync HTML dir/lang, sync WebAudio/TTS & unlock audio on first tap
  useWakeLockAndAudioSync(sessionRunning, settings);

  const cancelPrepCountdown = useCallback(() => {
    clearInterval(prepTimerRef.current);
    prepStartCallbackRef.current = null;
    setPrepCountdown(null);
  }, []);

  const triggerSkipPrepCountdown = useCallback(() => {
    clearInterval(prepTimerRef.current);
    const fn = prepStartCallbackRef.current;
    prepStartCallbackRef.current = null;
    setPrepCountdown(null);
    fn?.();
  }, []);

  const startWithOptionalPrep = useCallback(
    (beginFn: () => void) => {
      if (!cameraActiveRef.current) {
        beginFn();
        return;
      }
      clearInterval(prepTimerRef.current);
      prepStartCallbackRef.current = beginFn;
      let count = 5;
      setPrepCountdown(count);
      audioEngine.playClapper();
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speak(
          'خذ وضع القتال أمام الكاميرا! خمس ثوانٍ!',
          'Take your stance in front of camera! Five seconds!',
          settingsRef.current.voiceCoachLang,
          true
        );
      }
      prepTimerRef.current = window.setInterval(() => {
        count -= 1;
        if (count <= 0) {
          clearInterval(prepTimerRef.current);
          const fn = prepStartCallbackRef.current;
          prepStartCallbackRef.current = null;
          setPrepCountdown(null);
          fn?.();
        } else {
          setPrepCountdown(count);
          if (count <= 3) audioEngine.playClapper();
        }
      }, 1000);
    },
    []
  );

  const activeMode: TrainingMode = useMemo(() => {
    if (section === 'arena') return conditioningActive ? 'conditioning' : 'shadow';
    if (section === 'interactive') return interactiveSubMode;
    if (section === 'combos') return 'combos';
    if (section === 'sparring') return 'sparring';
    if (section === 'headfoot') return 'headfoot';
    if (section === 'drills') {
      return drillsSubTab === 'warmup'
        ? 'warmup'
        : drillsSubTab === 'fightiq'
        ? 'fightiq'
        : 'shadow';
    }
    return 'shadow';
  }, [section, interactiveSubMode, conditioningActive, drillsSubTab]);

  const isPovInteractive =
    activeMode === 'mitts' ||
    activeMode === 'heavybag' ||
    activeMode === 'cobra' ||
    activeMode === 'doubleend' ||
    activeMode === 'speedbag' ||
    activeMode === 'slipbag' ||
    activeMode === 'sticks' ||
    activeMode === 'timingrope' ||
    activeMode === 'counter' ||
    activeMode === 'tactics' ||
    activeMode === 'reaction' ||
    activeMode === 'conditioning';

  const useVideoFighter = settings.fighterSource === 'video' && !isPovInteractive;

  const updateChallengeRecord = useCallback((patch: Partial<ChallengeRecords>) => {
    setChallengeRecords((prev) => {
      const next: ChallengeRecords = {
        pyramidBestStep: Math.max(prev.pyramidBestStep, patch.pyramidBestStep ?? 0),
        burnout60BestStrikes: Math.max(prev.burnout60BestStrikes, patch.burnout60BestStrikes ?? 0),
        ironGuardBestSec: Math.max(prev.ironGuardBestSec, patch.ironGuardBestSec ?? 0),
      };
      try {
        localStorage.setItem(CHALLENGE_RECORDS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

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

  const showFlash = useCallback((text: string, tone: 'success' | 'danger' | 'neutral') => {
    setFeedbackFlash({ text, tone });
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFeedbackFlash(null), 1100);
  }, []);

  // Custom Video Fighter Packs (IndexedDB CRUD, clip URL lifecycle, .rpbox import/export, splitter save)
  const {
    fighterPacks,
    activePack,
    packClips,
    packTransferStatus,
    handleCreatePack,
    handleDeletePack,
    handleUploadMoveClip,
    handleDeleteMoveClip,
    handleUpdateMoveClipTrim,
    handleExportPack,
    handleImportPack,
    handleSaveSplitSegments,
  } = useVideoFighterPacks({
    settings,
    settingsRef,
    updateSettings,
    showFlash,
    onActivateArenaSection: setSection,
  });

  /** Unified trigger: animates 3D Boxer OR plays uploaded Video Fighter clip synced to exact callout window */
  const triggerFighterMove = useCallback((move: MoveId, windowMs?: number) => {
    sceneRef.current?.triggerMove(move);
    const resolvedWindow =
      windowMs ?? Math.max(340, Math.round(760 / Math.max(0.5, settingsRef.current.tempoSpeed)));
    setVideoMoveDurationMs(resolvedWindow);
    setVideoActiveMove(move);
    setVideoMoveNonce((n) => n + 1);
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
            const pick = styledCombos[Math.floor(Math.random() * styledCombos.length)];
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
      if (s.voiceCoachEnabled) {
        if (s.shadowVoiceStyle === 'combo_first' && idx === 0 && moves.length > 1) {
          audioEngine.speakCombo(moves, s.voiceCoachLang);
        } else {
          audioEngine.speakMove(target, s.voiceCoachLang);
        }
      }
    },
    [styledCombos, selectedComboId]
  );

  // Unified handler for striking (buttons, keys, 3D mitt tap, camera punch impulse)
  const handleStrikeAction = useCallback(
    (
      move: Exclude<MoveId, 'idle'>,
      forcedSide?: 'left' | 'right',
      source: 'manual' | 'camera' = 'manual'
    ) => {
      audioEngine.unlock();
      const mode = activeModeRef.current;
      const s = settingsRef.current;
      const def = BOXING_MOVES[move];
      const side = forcedSide ?? getMoveMittSide(move, s.stance);

      // In Sparring mode, only score punches during an active round with realistic cadence cooldown
      if (mode === 'sparring') {
        if (!sessionRunningRef.current || isRestPhaseRef.current) {
          if (source === 'manual') {
            showFlash(
              s.lang === 'ar'
                ? 'اضغط "ابدأ" لبدء الجولة وحساب الإصابات'
                : 'Press Start to begin the round',
              'neutral'
            );
          }
          return;
        }
        const nowMs = performance.now();
        if (nowMs - lastSparringStrikeAtRef.current < 140) {
          return;
        }
        lastSparringStrikeAtRef.current = nowMs;
      }

      triggerFighterMove(move);
      recordPunchMetric(move);

      // Real-time Form Check: detect repeated single-punch spam & static head after combos
      if (sessionRunningRef.current && !isRestPhaseRef.current) {
        const hist = recentPunchHistoryRef.current;
        hist.push(move);
        if (hist.length > 5) hist.shift();
        strikesSinceDodgeRef.current += 1;

        if (
          settingsRef.current.formCheckAlertsEnabled &&
          hist.length >= 3 &&
          hist[hist.length - 1] === hist[hist.length - 2] &&
          hist[hist.length - 2] === hist[hist.length - 3]
        ) {
          pushFormFault(
            'repeat_punch',
            `تكرار نفس اللكمة (${def.nameAr}) 3 مرات متتالية`,
            `Repeated ${def.nameEn} 3 times in a row`,
            'نوّع بين الرأس والجسم أو أضف انزلاقاً بعد اللكمة الثانية لتجنب الكاونتر.',
            'Mix head-to-body levels or add a slip after the second strike to avoid counters.'
          );
          hist.length = 0;
        } else if (
          settingsRef.current.formCheckAlertsEnabled &&
          strikesSinceDodgeRef.current >= 7 &&
          (mode === 'sparring' || mode === 'shadow' || mode === 'heavybag')
        ) {
          pushFormFault(
            'no_head_movement',
            'ثبات الرأس بعد 7 لكمات متواصلة',
            'Static head after 7 consecutive punches',
            'حرّك رأسك يميناً أو يساراً (Slip / Roll) فور انتهاء كل كومبو.',
            'Move your head off the centerline (Slip / Roll) immediately after finishing a combo.'
          );
          strikesSinceDodgeRef.current = 0;
        }
      }

      const isExactMittMatch = mode === 'mitts' && move === mittTargetMoveRef.current;
      setLiveStats((prev) => ({
        ...prev,
        strikes: prev.strikes + 1,
        exactMatches: prev.exactMatches + (isExactMittMatch ? 1 : 0),
      }));

      if (mode === 'mitts') {
        // Always animate mitt recoil & play soft glove impact right when the user actually lands a punch!
        const firstHitForStep = !mittStepResolvedRef.current;
        mittStepResolvedRef.current = true;
        const reactionMs =
          firstHitForStep && mittStepSpawnedAtRef.current > 0
            ? Math.round(performance.now() - mittStepSpawnedAtRef.current)
            : null;
        const isPowerMitt =
          move === 'cross' ||
          move === 'rear_hook' ||
          move === 'lead_hook' ||
          move === 'rear_uppercut' ||
          move === 'body_right';
        sceneRef.current?.triggerMittHit(side);
        audioEngine.playSoftPunchImpact(isPowerMitt);
        setMittsHud((prev) => ({ ...prev, hits: prev.hits + 1 }));
        if (reactionMs !== null && reactionMs > 60 && reactionMs < 2500) {
          setLiveStats((prev) => ({
            ...prev,
            bestReactionMs:
              prev.bestReactionMs === null
                ? reactionMs
                : Math.min(prev.bestReactionMs, reactionMs),
          }));
        }
        showFlash(
          isExactMittMatch
            ? s.lang === 'ar'
              ? `إصابة مطابقة! ${def.code}${reactionMs ? ` (${reactionMs}ms)` : ''}`
              : `Exact Match! ${def.code}${reactionMs ? ` (${reactionMs}ms)` : ''}`
            : s.lang === 'ar'
            ? `إصابة ناجحة! ${def.code}`
            : `Clean Hit! ${def.code}`,
          'success'
        );
        return;
      }

      if (mode === 'cobra') {
        const isPower =
          move === 'cross' ||
          move === 'rear_hook' ||
          move === 'lead_hook' ||
          move === 'rear_uppercut';
        const power = isPower ? 1.32 : 0.98;
        const lateral =
          move === 'lead_hook'
            ? 1.15
            : move === 'rear_hook'
            ? -1.15
            : side === 'left'
            ? 0.65
            : -0.65;
        sceneRef.current?.strikeCobraBag(power, lateral);
        audioEngine.playSoftPunchImpact(isPower);
        const isCounter = cobraPhaseRef.current === 'counter';
        if (isCounter) {
          cobraPhaseRef.current = 'ready';
          audioEngine.playSuccessChime();
        }
        setCobraHud((prev) => ({
          ...prev,
          hits: prev.hits + 1,
          streak: prev.streak + 1,
          phase: isCounter ? 'ready' : prev.phase,
        }));

        // In live camera mode, the Cobra Bag ONLY rebounds because of YOUR real punch!
        if (cameraActiveRef.current) {
          clearTimeout(cobraReboundTimerRef.current);
          clearTimeout(cobraSettleTimerRef.current);
          sceneRef.current?.setCobraReboundWarning(false);
          cobraPhaseRef.current = 'ready';
          setActiveCueTitle(
            s.lang === 'ar' ? `إصابة كوبرا ${def.code} — استعد للارتداد!` : `Cobra Hit ${def.code} — Watch Rebound!`
          );
          cobraReboundTimerRef.current = window.setTimeout(() => {
            if (!sessionRunningRef.current || activeModeRef.current !== 'cobra') return;
            const curS = settingsRef.current;
            cobraPhaseRef.current = 'rebound';
            sceneRef.current?.setCobraReboundWarning(true);
            setCobraHud((prev) => ({ ...prev, phase: 'rebound' }));
            setActiveCueTitle(
              curS.lang === 'ar' ? 'ارتداد الكوبرا — انزلق برأسك!' : 'Cobra Rebound — SLIP!'
            );
            cobraSettleTimerRef.current = window.setTimeout(() => {
              if (!sessionRunningRef.current || activeModeRef.current !== 'cobra') return;
              sceneRef.current?.setCobraReboundWarning(false);
              if (cobraPhaseRef.current === 'rebound') {
                cobraPhaseRef.current = 'ready';
                setCobraHud((prev) => ({ ...prev, phase: 'ready' }));
                setActiveCueTitle(
                  settingsRef.current.lang === 'ar'
                    ? 'الكوبرا جاهزة — سدد لكمتك!'
                    : 'Cobra Ready — Snap Your Punch!'
                );
              }
            }, 900);
          }, 480);
        }

        showFlash(
          isCounter
            ? s.lang === 'ar'
              ? 'كاونتر كوبرا خاطف!'
              : 'Lightning Cobra Counter!'
            : s.lang === 'ar'
            ? `إصابة كوبرا! ${def.code}`
            : `Cobra Snap! ${def.code}`,
          'success'
        );
        return;
      }

      if (mode === 'doubleend') {
        const isPower = move === 'cross' || move === 'rear_hook' || move === 'lead_hook';
        const power = isPower ? 1.25 : 0.98;
        const lateral =
          move === 'lead_hook'
            ? 0.95
            : move === 'rear_hook'
            ? -0.95
            : side === 'left'
            ? 0.48
            : -0.48;
        const vertical = move === 'lead_uppercut' || move === 'rear_uppercut' ? 0.85 : 0.14;
        const sweet =
          (sceneRef.current?.isDoubleEndSweetSpot() ?? true) ||
          doubleEndPhaseRef.current === 'sweetspot';
        sceneRef.current?.strikeDoubleEndBag(power, lateral, vertical);
        audioEngine.playSoftPunchImpact(isPower);
        if (sweet) {
          audioEngine.playSuccessChime();
          if (doubleEndPhaseRef.current === 'sweetspot') {
            doubleEndPhaseRef.current = 'ready';
          }
        }
        setDoubleEndHud((prev) => {
          const nextStreak = prev.streak + 1;
          return {
            ...prev,
            hits: prev.hits + 1,
            cleanSnaps: prev.cleanSnaps + (sweet ? 1 : 0),
            streak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            phase: sweet ? 'ready' : prev.phase,
          };
        });

        // In live camera mode, rapid 1-2-3 flurries chain freely; rebound slip window opens after your combo!
        if (cameraActiveRef.current) {
          clearTimeout(doubleEndReboundTimerRef.current);
          clearTimeout(doubleEndSettleTimerRef.current);
          sceneRef.current?.setDoubleEndReboundCue(false);
          doubleEndPhaseRef.current = 'ready';
          setActiveCueTitle(
            s.lang === 'ar' ? `إصابة مزدوجة ${def.code} — تابع الإيقاع!` : `Double-End Hit ${def.code} — Keep Snapping!`
          );
          doubleEndReboundTimerRef.current = window.setTimeout(() => {
            if (!sessionRunningRef.current || activeModeRef.current !== 'doubleend') return;
            const curS = settingsRef.current;
            doubleEndPhaseRef.current = 'rebound';
            sceneRef.current?.setDoubleEndReboundCue(true);
            setDoubleEndHud((prev) => ({ ...prev, phase: 'rebound' }));
            setActiveCueTitle(
              curS.lang === 'ar' ? 'ارتداد الحبلين — تملّص سريع!' : 'Dual-Cord Rebound — SLIP!'
            );
            doubleEndSettleTimerRef.current = window.setTimeout(() => {
              if (!sessionRunningRef.current || activeModeRef.current !== 'doubleend') return;
              sceneRef.current?.setDoubleEndReboundCue(false);
              if (doubleEndPhaseRef.current === 'rebound') {
                doubleEndPhaseRef.current = 'ready';
                setDoubleEndHud((prev) => ({ ...prev, phase: 'ready' }));
                setActiveCueTitle(
                  settingsRef.current.lang === 'ar'
                    ? 'الكرة المزدوجة جاهزة — اضربها بإيقاعك الحر!'
                    : 'Double-End Ready — Strike at Your Own Rhythm!'
                );
              }
            }, 880);
          }, 520);
        }

        showFlash(
          sweet
            ? s.lang === 'ar'
              ? `إصابة دقيقة في المنتصف! ${def.code}`
              : `Sweet-Spot Snap! ${def.code}`
            : s.lang === 'ar'
            ? `إصابة مزدوجة! ${def.code}`
            : `Double-End Snap! ${def.code}`,
          'success'
        );
        return;
      }

      if (mode === 'speedbag') {
        const nowMs = performance.now();
        const dtMs = speedBagLastHitAtRef.current > 0 ? nowMs - speedBagLastHitAtRef.current : 0;
        const bpm = dtMs >= 130 && dtMs <= 1400 ? Math.min(260, Math.round(60000 / dtMs)) : 0;
        const inRhythm = dtMs >= 160 && dtMs <= 780;
        const alternated = speedBagLastSideRef.current !== side;
        speedBagLastHitAtRef.current = nowMs;
        speedBagLastSideRef.current = side;
        sceneRef.current?.strikeSpeedBag(side, 1.0);
        audioEngine.playCobraSnap();
        setSpeedBagHud((prev) => {
          const nextStreak = inRhythm ? prev.streak + 1 : 1;
          return {
            hits: prev.hits + 1,
            streak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            bpm: bpm || prev.bpm,
            rhythmQuality: inRhythm && alternated ? 'perfect' : 'good',
          };
        });
        return;
      }

      if (mode === 'slipbag') {
        const bagSide = sceneRef.current?.getSlipBagSide() ?? 'center';
        const isPower =
          move === 'cross' ||
          move === 'rear_hook' ||
          move === 'lead_hook' ||
          move === 'rear_uppercut';
        const lateralDir = side === 'left' ? 1 : -1;
        sceneRef.current?.strikeSlipBag(isPower ? 1.25 : 0.95, lateralDir);
        audioEngine.playSoftPunchImpact(isPower);
        setSlipBagHud((prev) => ({
          ...prev,
          counters: prev.counters + 1,
          streak: prev.streak + 1,
          swingSide: bagSide,
        }));
        showFlash(
          s.lang === 'ar' ? `كاونتر نظيف! ${def.code}` : `Clean Slip Counter! ${def.code}`,
          'success'
        );
        return;
      }

      if (mode === 'fightiq') {
        const cue = fightIqActiveCueRef.current;
        if (cue && !cue.resolved) {
          const matched =
            cue.allowedActions.includes(move) || cue.allowedActions.includes('strike');
          cue.resolved = true;
          if (matched) {
            sceneRef.current?.setSparringAction('hit_react');
            audioEngine.playMittPop();
            audioEngine.playSuccessChime();
            setFightIqHud((prev) => ({
              ...prev,
              score: prev.score + 30 + prev.streak * 5,
              streak: prev.streak + 1,
              promptsDone: prev.promptsDone + 1,
              phase: 'success',
              feedbackAr: 'قراءة قتالية ممتازة! +30',
              feedbackEn: 'Elite Fight IQ Read! +30',
            }));
            showFlash(s.lang === 'ar' ? 'قرار مثالي! +30' : 'Perfect Fight IQ! +30', 'success');
          } else {
            audioEngine.playMissThud();
            setFightIqHud((prev) => ({
              ...prev,
              streak: 0,
              promptsDone: prev.promptsDone + 1,
              phase: 'miss',
              feedbackAr: 'توقيت خاطئ — راقب الإشارة التكتيكية المطلوبة!',
              feedbackEn: 'Wrong read — follow the tactical cue!',
            }));
            showFlash(s.lang === 'ar' ? 'قراءة خاطئة!' : 'Missed Read!', 'danger');
          }
        }
        return;
      }

      if (mode === 'reaction') {
        const rs = reactionStateRef.current;
        if (rs.phase === 'burst' && !rs.resolved && rs.actionType === 'strike') {
          rs.resolved = true;
          const ms = Math.max(90, Math.round(performance.now() - rs.burstAt));
          rs.samples.push(ms);
          const avg = Math.round(rs.samples.reduce((a, b) => a + b, 0) / rs.samples.length);
          const best = Math.min(...rs.samples);
          audioEngine.playSuccessChime();
          setReactionHud((prev) => ({
            ...prev,
            burstsDone: prev.burstsDone + 1,
            lastReactionMs: ms,
            bestReactionMs: best,
            avgReactionMs: avg,
          }));
          setLiveStats((prev) => ({
            ...prev,
            bestReactionMs: prev.bestReactionMs === null ? ms : Math.min(prev.bestReactionMs, ms),
          }));
          showFlash(
            s.lang === 'ar' ? `انفجار رائع! ${ms} ms` : `Explosive Hit! ${ms} ms`,
            'success'
          );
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

      if (mode === 'timingrope') {
        const blocked = sceneRef.current?.isTimingRopeBlocked() ?? false;
        if (blocked) {
          sceneRef.current?.triggerTimingRopeBreak();
          audioEngine.playRopeSnap();
          timingRopeCounterUntilRef.current = 0;
          setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
          setTimingRopeHud((prev) => ({
            ...prev,
            ropeBreaks: prev.ropeBreaks + 1,
            streak: 0,
            score: Math.max(0, prev.score - 10),
            ropeState: 'broken',
            counterReady: false,
          }));
          showFlash(
            s.lang === 'ar'
              ? 'كسر دوران الحبل! انتظر ابتعاد الحبل عن الكيس'
              : 'Rope Broken! Wait for the open window',
            'danger'
          );
          if (s.voiceCoachEnabled) {
            audioEngine.speak('كسرت الحبل! انتظر التوقيت', 'Rope broken! Watch timing!', s.voiceCoachLang, true);
          }
          return;
        }

        const power = move === 'cross' || move === 'rear_hook' || move === 'body_left' ? 1.25 : 0.95;
        const lateral = side === 'left' ? 0.45 : -0.45;
        sceneRef.current?.strikeHeavyBag(power, lateral);
        sceneRef.current?.triggerTimingRopeClean();
        audioEngine.playBagThud();

        const isGoldenCounter = performance.now() <= timingRopeCounterUntilRef.current;
        if (isGoldenCounter) {
          timingRopeCounterUntilRef.current = 0;
          audioEngine.playSuccessChime();
          setTimingRopeHud((prev) => ({
            ...prev,
            cleanHits: prev.cleanHits + 1,
            goldenCounters: prev.goldenCounters + 1,
            streak: prev.streak + 1,
            score: prev.score + 45,
            counterReady: false,
          }));
          showFlash(
            s.lang === 'ar' ? 'توقيت ذهبي! تفادي + لكمة نظيفة +45' : 'Golden Timing Counter! +45',
            'success'
          );
        } else {
          setTimingRopeHud((prev) => ({
            ...prev,
            cleanHits: prev.cleanHits + 1,
            streak: prev.streak + 1,
            score: prev.score + 20,
          }));
          showFlash(
            s.lang === 'ar' ? 'لكمة نظيفة بين دوران الحبل! +20' : 'Clean Window Hit! +20',
            'success'
          );
        }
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
        const mem = sparringMemoryRef.current;
        const now = performance.now();
        const evalRes = evaluatePlayerInitiativeStrike(mem, move, sp.phase, now);
        const judges = computeTenPointScore(mem);
        const rangeAccuracy =
          mem.rangeTotalStrikes > 0
            ? Math.round((mem.rangeOptimalHits / mem.rangeTotalStrikes) * 100)
            : 100;

        const isPowerShot =
          move === 'cross' ||
          move === 'rear_hook' ||
          move === 'lead_hook' ||
          move === 'rear_uppercut' ||
          move === 'body_right';

        if (evalRes.outcome === 'opp_blocked') {
          sp.phase = 'opp_block';
          sceneRef.current?.setSparringAction(evalRes.visualAction);
          audioEngine.playSoftPunchImpact(false);
          setSparringHud((prev) => ({
            ...prev,
            opponentHp: Math.max(5, prev.opponentHp - evalRes.damage),
            oppBlocks: mem.oppBlocks,
            score: prev.score + evalRes.points,
            playerRoundScore: judges.player,
            oppRoundScore: judges.opp,
            rangeAccuracy,
            rangeOptimalHits: mem.rangeOptimalHits,
            rangeTotalStrikes: mem.rangeTotalStrikes,
            lastRangeQuality: evalRes.rangeQuality,
            phase: 'opp_block',
            adaptNoteAr: evalRes.adaptNoteAr ?? prev.adaptNoteAr,
            adaptNoteEn: evalRes.adaptNoteEn ?? prev.adaptNoteEn,
            statusAr: evalRes.statusAr,
            statusEn: evalRes.statusEn,
          }));
          showFlash(s.lang === 'ar' ? evalRes.flashAr : evalRes.flashEn, 'neutral');
        } else if (evalRes.outcome === 'opp_slipped_counter') {
          sp.phase = 'opp_evade';
          sceneRef.current?.setSparringAction(evalRes.visualAction);
          audioEngine.playWhoosh();
          setSparringHud((prev) => ({
            ...prev,
            comboChain: 0,
            phase: 'opp_evade',
            playerRoundScore: judges.player,
            oppRoundScore: judges.opp,
            rangeAccuracy,
            rangeOptimalHits: mem.rangeOptimalHits,
            rangeTotalStrikes: mem.rangeTotalStrikes,
            lastRangeQuality: evalRes.rangeQuality,
            adaptNoteAr: evalRes.adaptNoteAr ?? prev.adaptNoteAr,
            adaptNoteEn: evalRes.adaptNoteEn ?? prev.adaptNoteEn,
            statusAr: evalRes.statusAr,
            statusEn: evalRes.statusEn,
          }));
          showFlash(s.lang === 'ar' ? evalRes.flashAr : evalRes.flashEn, 'danger');
        } else {
          // Clean hit, Counter combo hit, or Stunned!
          const isStun = evalRes.outcome === 'stun_hit' || now < mem.stunnedUntil;
          if (isStun) {
            sp.phase = 'stunned';
            sceneRef.current?.setSparringAction('stunned');
          } else {
            sceneRef.current?.setSparringAction('hit_react');
            if (sp.phase === 'counter_window' && mem.comboHitsInWindow >= 3) {
              sp.phase = 'guard';
              mem.comboHitsInWindow = 0;
            } else if (sp.phase === 'telegraph' || sp.phase === 'feint') {
              sp.dodged = true;
              sp.phase = 'counter_window';
              mem.comboHitsInWindow = 1;
            }
          }

          // Soft realistic glove impact sound when user's punch lands on the opponent
          audioEngine.playSoftPunchImpact(isPowerShot || isStun);
          if (source !== 'camera' && (evalRes.outcome === 'stun_hit' || evalRes.outcome === 'counter_hit')) {
            audioEngine.playSuccessChime();
          }
          if (evalRes.outcome === 'stun_hit' && s.voiceCoachEnabled && source !== 'camera') {
            audioEngine.speak('هزّيت الخصم! واصل الكومبو!', 'He is rocked! Pour it on!', s.voiceCoachLang, true);
          }

          setSparringHud((prev) => {
            const rawNextOpp = prev.opponentHp - evalRes.damage;
            const knockdown = rawNextOpp <= 0;
            return {
              ...prev,
              opponentHp: knockdown ? 65 : rawNextOpp,
              playerHits: mem.playerCleanHits,
              score: Math.round(prev.score + evalRes.points + (knockdown ? 50 : 0)),
              comboChain: evalRes.comboChain,
              playerRoundScore: knockdown ? 10 : judges.player,
              oppRoundScore: knockdown ? 8 : judges.opp,
              rangeAccuracy,
              rangeOptimalHits: mem.rangeOptimalHits,
              rangeTotalStrikes: mem.rangeTotalStrikes,
              lastRangeQuality: evalRes.rangeQuality,
              phase: isStun && mem.stunnedUntil > now ? 'stunned' : 'guard',
              statusAr: knockdown
                ? 'سقوط فني! (10-8) — الخصم ينهض ويعود للجولة!'
                : evalRes.statusAr,
              statusEn: knockdown
                ? 'KNOCKDOWN (10-8)! Opponent rises back up!'
                : evalRes.statusEn,
            };
          });
          showFlash(s.lang === 'ar' ? evalRes.flashAr : evalRes.flashEn, 'success');
        }
        return;
      }

      const isPowerMove =
        move === 'cross' ||
        move === 'rear_hook' ||
        move === 'lead_hook' ||
        move === 'rear_uppercut' ||
        move === 'body_right';
      if (source === 'camera') {
        audioEngine.playSoftPunchImpact(isPowerMove);
      } else {
        audioEngine.playSoftPunchImpact(isPowerMove);
        if (s.voiceCoachEnabled) {
          audioEngine.speakMove(move, s.voiceCoachLang);
        }
      }
    },
    [recordPunchMetric, setNextMittTarget, showFlash, triggerFighterMove]
  );

  // Unified handler for defensive dodges (buttons, keys, camera head movement)
  const handleDodgeAction = useCallback(
    (
      dodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back',
      source: 'manual' | 'camera' = 'manual'
    ) => {
      audioEngine.unlock();
      const mode = activeModeRef.current;
      const s = settingsRef.current;
      if (source === 'camera' && (!sessionRunningRef.current || isRestPhaseRef.current)) {
        return;
      }
      triggerFighterMove(dodge);
      strikesSinceDodgeRef.current = 0;

      // Cobra Reflex Bag Rebound Slip
      if (mode === 'cobra') {
        if (cobraPhaseRef.current === 'rebound') {
          cobraPhaseRef.current = 'counter';
          sceneRef.current?.setCobraReboundWarning(false);
          audioEngine.playSuccessChime();
          setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
          setCobraHud((prev) => ({
            ...prev,
            slips: prev.slips + 1,
            streak: prev.streak + 1,
            phase: 'counter',
          }));
          showFlash(
            s.lang === 'ar' ? 'تفادي مثالي للارتداد — رد الآن!' : 'Clean Slip — Counter Now!',
            'success'
          );
        }
        return;
      }

      // 3D Double-End Bag Rebound Slip -> Open Sweet-Spot Counter
      if (mode === 'doubleend') {
        const wasRebound = doubleEndPhaseRef.current === 'rebound';
        doubleEndPhaseRef.current = 'sweetspot';
        sceneRef.current?.setDoubleEndReboundCue(false);
        audioEngine.playSuccessChime();
        setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
        setDoubleEndHud((prev) => {
          const nextStreak = prev.streak + 1;
          return {
            ...prev,
            slips: prev.slips + 1,
            streak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            phase: 'sweetspot',
          };
        });
        showFlash(
          wasRebound
            ? s.lang === 'ar'
              ? 'تفادي مثالي — اضرب المنتصف الآن!'
              : 'Clean Slip — Snap Sweet Spot!'
            : s.lang === 'ar'
            ? 'حركة رأس سلسة — أطلق 1-2!'
            : 'Smooth Slip — Fire 1-2!',
          'success'
        );
        return;
      }

      // Slip / Maize Bag Pendulum Dodge
      if (mode === 'slipbag') {
        const bagSide = sceneRef.current?.getSlipBagSide() ?? 'center';
        audioEngine.playSuccessChime();
        setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
        setSlipBagHud((prev) => ({
          ...prev,
          slips: prev.slips + 1,
          streak: prev.streak + 1,
          swingSide: bagSide,
        }));
        showFlash(
          s.lang === 'ar' ? 'تفادي انسيابي نظيف — رد بكاونتر!' : 'Smooth Slip — Fire Counter!',
          'success'
        );
        return;
      }

      // Fight IQ Scenario Tactical Dodge Resolution (Touch & Live Camera)
      if (mode === 'fightiq') {
        const cue = fightIqActiveCueRef.current;
        if (cue && !cue.resolved) {
          const matched =
            cue.allowedActions.includes(dodge) ||
            (dodge === 'roll_left' && cue.allowedActions.includes('roll_right')) ||
            (dodge === 'pull_back' && cue.allowedActions.includes('step_back'));
          cue.resolved = true;
          if (matched) {
            audioEngine.playSuccessChime();
            setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
            setFightIqHud((prev) => ({
              ...prev,
              score: prev.score + 30 + prev.streak * 5,
              streak: prev.streak + 1,
              promptsDone: prev.promptsDone + 1,
              phase: 'success',
              feedbackAr: 'قراءة دفاعية ذكية! +30',
              feedbackEn: 'Smart Defensive Read! +30',
            }));
            showFlash(s.lang === 'ar' ? 'تفادي تكتيكي مثالي! +30' : 'Clean Tactical Evade! +30', 'success');
          } else {
            audioEngine.playMissThud();
            setFightIqHud((prev) => ({
              ...prev,
              streak: 0,
              promptsDone: prev.promptsDone + 1,
              phase: 'miss',
              feedbackAr: 'تحرك غير مناسب للموقف — تابع التوجيه!',
              feedbackEn: 'Wrong defensive read — follow the cue!',
            }));
            showFlash(s.lang === 'ar' ? 'توجيه مختلف!' : 'Wrong Read!', 'danger');
          }
        }
        return;
      }

      // Reaction Burst Dodge Resolution
      if (mode === 'reaction') {
        const rs = reactionStateRef.current;
        if (rs.phase === 'burst' && !rs.resolved && rs.actionType === 'dodge') {
          rs.resolved = true;
          const ms = Math.max(90, Math.round(performance.now() - rs.burstAt));
          rs.samples.push(ms);
          const avg = Math.round(rs.samples.reduce((a, b) => a + b, 0) / rs.samples.length);
          const best = Math.min(...rs.samples);
          audioEngine.playSuccessChime();
          setReactionHud((prev) => ({
            ...prev,
            burstsDone: prev.burstsDone + 1,
            lastReactionMs: ms,
            bestReactionMs: best,
            avgReactionMs: avg,
          }));
          setLiveStats((prev) => ({
            ...prev,
            dodges: prev.dodges + 1,
            bestReactionMs: prev.bestReactionMs === null ? ms : Math.min(prev.bestReactionMs, ms),
          }));
          showFlash(
            s.lang === 'ar' ? `تفادي فوري! ${ms} ms` : `Instant Evade! ${ms} ms`,
            'success'
          );
        }
        return;
      }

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

      // Live Hybrid AI Sparring Mode (Pattern Learning + Feint Composure + Multi-Punch Counter Window)
      if (mode === 'sparring') {
        const sp = sparringAttackRef.current;
        const mem = sparringMemoryRef.current;
        mem.dodgeCounts[dodge] = (mem.dodgeCounts[dodge] ?? 0) + 1;

        if (sp.phase === 'feint' && !sp.dodged) {
          sp.dodged = true;
          mem.feintsFallen += 1;
          const judges = computeTenPointScore(mem);
          setSparringHud((prev) => ({
            ...prev,
            playerRoundScore: judges.player,
            oppRoundScore: judges.opp,
            adaptNoteAr: 'وقعت في الخدعة! راقب الكتف لا تندفع مبكراً',
            adaptNoteEn: 'You bit on the feint! Stay composed!',
            statusAr: 'خدعة ذكية من الخصم — انتبه للضربة الحقيقية!',
            statusEn: 'Feint caught you biting — watch the real shot!',
          }));
          showFlash(s.lang === 'ar' ? 'خدعة! لا تتسرع!' : 'Feint! Stay calm!', 'neutral');
          return;
        }

        if (sp.phase === 'telegraph' && !sp.dodged) {
          const reactionMs = Math.round(performance.now() - sp.spawnedAt);
          const matched = sp.requiredDodge === dodge || dodge === 'roll_left' || dodge === 'pull_back';
          if (matched) {
            sp.dodged = true;
            sp.phase = 'counter_window';
            sp.counterExpiresAt = performance.now() + 1450;
            mem.playerDodges += 1;
            mem.comboHitsInWindow = 0;
            const judges = computeTenPointScore(mem);
            sceneRef.current?.setSparringAction('counter_open');
            if (source !== 'camera') {
              audioEngine.playSuccessChime();
            }
            if (s.voiceCoachEnabled && s.sparringVoiceHint) {
              audioEngine.speak('رد بكومبو!', 'Counter combo!', s.voiceCoachLang, true);
            }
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
              score: prev.score + 18,
              playerRoundScore: judges.player,
              oppRoundScore: judges.opp,
              statusAr: 'تفادي نظيف! نافذة الكاونتر مفتوحة — رد بكومبو 2–3 لكمات!',
              statusEn: 'Clean evade! Counter window OPEN — fire 2-3 punches!',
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
            audioEngine.speak(`رد ${cDef.nameAr}`, `Counter ${cDef.nameEn}`, s.voiceCoachLang, true);
          }
          showFlash(
            s.lang === 'ar' ? `تفادي (${reactionMs}ms) ← اضرب الكف!` : `Evaded (${reactionMs}ms) -> Counter!`,
            'success'
          );
        } else if (mode === 'timingrope') {
          timingRopeCounterUntilRef.current = performance.now() + 2400;
          setTimingRopeHud((prev) => ({
            ...prev,
            stickDodges: prev.stickDodges + 1,
            streak: prev.streak + 1,
            score: prev.score + 25,
            counterReady: true,
          }));
          setActiveCueTitle(
            s.lang === 'ar'
              ? 'تفادي ممتاز! اقتنص فتحة الحبل والكم الكيس!'
              : 'Clean Evade! Time the rope and punch the bag!'
          );
          showFlash(
            s.lang === 'ar'
              ? `تفادي (${reactionMs}ms) ← الكم الكيس مع فتحة الحبل!`
              : `Evaded (${reactionMs}ms) -> Hit the open window!`,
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

  // Manual High-Guard Block handler for Sparring (works alongside automatic Camera High-Guard detection!)
  const handleSparringBlock = useCallback(() => {
    audioEngine.unlock();
    const s = settingsRef.current;
    playerManualBlockUntilRef.current = performance.now() + 950;
    if (activeModeRef.current !== 'sparring') return;

    const sp = sparringAttackRef.current;
    const mem = sparringMemoryRef.current;
    if (sp.phase === 'telegraph' && !sp.dodged && !sp.blocked) {
      sp.blocked = true;
      sp.phase = 'counter_window';
      sp.counterExpiresAt = performance.now() + 1150;
      mem.playerBlocks += 1;
      mem.comboHitsInWindow = 0;
      const judges = computeTenPointScore(mem);
      audioEngine.playBagThud();
      sceneRef.current?.setSparringAction('counter_open');
      setSparringHud((prev) => ({
        ...prev,
        playerHp: Math.max(5, prev.playerHp - 2),
        playerBlocks: mem.playerBlocks,
        score: prev.score + 10,
        playerRoundScore: judges.player,
        oppRoundScore: judges.opp,
        phase: 'counter_window',
        statusAr: 'صدّ صلب بالحراسة العالية! رد سريع الآن!',
        statusEn: 'Tight High-Guard Block! Fire back!',
      }));
      showFlash(s.lang === 'ar' ? 'صدّ ممتاز! (-2)' : 'Clean Block!', 'success');
    } else {
      showFlash(s.lang === 'ar' ? 'حراسة عالية مفعّلة' : 'High Guard Shell Up', 'neutral');
    }
  }, [showFlash]);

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
        if (s.voiceCoachEnabled) {
          audioEngine.speakMove(move, s.voiceCoachLang);
        }
      }
    },
    [showFlash, triggerFighterMove]
  );

  // Camera Pose Tracker (active across ALL tabs — with Punch Classification, Guard Drop Alert & 15s Slow-Mo Replay!)
  const {
    videoRef,
    overlayCanvasRef,
    cameraState,
    replayUrl,
    startCamera,
    stopCamera,
    calibrate,
    setSensitivity,
    setCaptureSpeed,
    setPunchEngine,
    startReplayRecording,
    stopReplayRecording,
    clearReplayClip,
  } = useCameraTracker({
    onPunchImpulse: (side, punchType: PunchClass) => {
      // Never trigger punches or camera noises when session is paused or resting!
      if (!sessionRunningRef.current || isRestPhaseRef.current) return;
      let move: Exclude<MoveId, 'idle'>;
      if (punchType === 'hook') {
        move = side === 'left' ? 'lead_hook' : 'rear_hook';
      } else if (punchType === 'uppercut') {
        move = side === 'left' ? 'lead_uppercut' : 'rear_uppercut';
      } else {
        move = side === 'left' ? 'jab' : 'cross';
      }
      handleStrikeAction(move, side, 'camera');
    },
    onHeadZoneChange: (zone) => {
      if (!sessionRunningRef.current || isRestPhaseRef.current) return;
      if (zone === 'left') handleDodgeAction('slip_left', 'camera');
      else if (zone === 'right') handleDodgeAction('slip_right', 'camera');
      else if (zone === 'duck') handleDodgeAction('roll_left', 'camera');
      else if (zone === 'pull') handleDodgeAction('pull_back', 'camera');
    },
    onGuardDropAlert: () => {
      const s = settingsRef.current;
      if (!s.guardAlertEnabled || !sessionRunningRef.current || isRestPhaseRef.current) return;
      setLiveStats((prev) => ({ ...prev, guardDrops: prev.guardDrops + 1 }));
      pushFormFault(
        'guard_drop',
        'هبوط اليد الحامية (Guard Drop)',
        'Low Guard Detected (Guard Drop)',
        'أعد قفازيك فوراً لحماية الذقن والصدغين بعد كل لكمة.',
        'Snap both gloves back to your cheekbones immediately after every strike.'
      );
      if (activeChallengeRef.current === 'ironguard') {
        ironGuardCleanSecRef.current = 0;
        setIronGuardCleanSec(0);
      }
      setGuardAlertActive(true);
      clearTimeout(guardAlertTimerRef.current);
      guardAlertTimerRef.current = window.setTimeout(() => setGuardAlertActive(false), 1400);
      showFlash(s.lang === 'ar' ? 'ارفع يديك! دفاعك منخفض!' : 'Hands Up! Guard Dropped!', 'danger');
      if (s.voiceCoachEnabled) {
        audioEngine.speak('ارفع يديك!', 'Hands up!', s.voiceCoachLang, true);
      }
    },
  });
  cameraActiveRef.current = cameraState.active;
  cameraGuardRef.current = cameraState.guardStatus;

  // Smart Heavy Bag Accelerometer (PunchLab-style phone motion impact sensor without camera)
  const { bagSensor, startBagSensor, stopBagSensor, resetBagSensorStats } = useBagAccelerometer({
    onBagImpact: (forceG) => {
      if (activeModeRef.current === 'timingrope') {
        handleStrikeAction('cross');
        return;
      }
      const s = settingsRef.current;
      const power = Math.min(1.65, 0.7 + forceG * 0.14);
      sceneRef.current?.strikeHeavyBag(power, Math.random() > 0.5 ? 0.45 : -0.45);
      audioEngine.playBagThud();
      recordPunchMetric('cross');
      setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));
      setHeavyBagHud((prev) => ({ ...prev, strikes: prev.strikes + 1 }));
      showFlash(
        s.lang === 'ar' ? `ارتطام قوي! ${forceG}G` : `Heavy Impact! ${forceG}G`,
        forceG >= 4 ? 'success' : 'neutral'
      );
    },
  });

  // Audio Punch Impact Counter (Heavy Bag microphone mode — FightCamp-style Output without camera/wearables)
  const micActiveRef = useRef(false);
  const {
    micCounter,
    startMicCounter,
    stopMicCounter,
    calibrateMicNoise,
    setMicSensitivity,
    setMicRoundGoal,
    resetMicRound,
    resetMicStats,
  } = useMicPunchCounter({
    onMicImpact: (powerPct, goalJustReached) => {
      const s = settingsRef.current;
      const power = Math.min(1.75, 0.55 + (powerPct / 100) * 1.15);
      // Animate 3D heavy bag recoil silently (avoid speaker bag thud so mic never double-counts its own speaker!)
      sceneRef.current?.strikeHeavyBag(power, Math.random() > 0.5 ? 0.45 : -0.45);
      recordPunchMetric(powerPct >= 75 ? 'cross' : 'jab');
      setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));
      setHeavyBagHud((prev) => ({ ...prev, strikes: prev.strikes + 1 }));

      if (goalJustReached) {
        audioEngine.playSuccessChime();
        showFlash(
          s.lang === 'ar' ? 'تم تحقيق هدف الجولة! واصل 🔥' : 'Round Output Goal Reached! 🔥',
          'success'
        );
      } else {
        showFlash(
          s.lang === 'ar' ? `ضربة كيس! القوة ${powerPct}%` : `Bag Impact! ${powerPct}% Power`,
          powerPct >= 75 ? 'success' : 'neutral'
        );
      }
    },
  });
  micActiveRef.current = micCounter.active;

  // Reset per-round microphone Output Goal counter when moving to a new round
  useEffect(() => {
    resetMicRound();
  }, [currentRound, resetMicRound]);

  // Mount Three.js BoxingSceneEngine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    // Real-world training: touching/tapping the 3D screen must NEVER count as a punch!
    const engine = new BoxingSceneEngine(mount, {});
    sceneRef.current = engine;

    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync Three.js settings & pause WebGL whenever hidden/Audio-Only/Video-Fighter-active (ZERO LAG!)
  useEffect(() => {
    const engine = sceneRef.current;
    if (!engine) return;
    engine.setArenaTheme(settings.arena);
    engine.setStance(settings.stance);
    engine.setSkin(settings.skin);
    const liveSpeedMult = isChampionshipFinisherActive
      ? 1 + championshipFinisherBoost / 100
      : 1;
    engine.setSpeed(Math.min(1.85, settings.tempoSpeed * liveSpeedMult));
    engine.setTimingRopeSpeed(settings.timingRopeSpeed);
    engine.setDoubleEndTension(settings.doubleEndTension ?? 'standard');
    engine.setMirrorView(settings.mirrorView);
    engine.setTrainingMode(activeMode, settings.cameraPreset);

    const shouldPauseWebGl =
      settings.audioOnlyMode ||
      section === 'home' ||
      section === 'studio' ||
      section === 'extras' ||
      useVideoFighter;
    engine.setExternalPause(shouldPauseWebGl);

    if (!shouldPauseWebGl) {
      requestAnimationFrame(() => engine.handleResize());
    }
  }, [
    settings.arena,
    settings.stance,
    settings.skin,
    settings.tempoSpeed,
    isChampionshipFinisherActive,
    championshipFinisherBoost,
    settings.timingRopeSpeed,
    settings.doubleEndTension,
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

  // Switch active section/submode cleanly (used by Structured Camps, Quick Builder & Challenges)
  const activateTrainingMode = useCallback((mode: TrainingMode, bagPhase?: HeavyBagPhase) => {
    if (mode === 'conditioning') {
      setConditioningActive(true);
      setSection('arena');
    } else if (mode === 'shadow') {
      setConditioningActive(false);
      setSection('arena');
    } else if (mode === 'combos') {
      setConditioningActive(false);
      setSection('combos');
    } else if (mode === 'sparring') {
      setConditioningActive(false);
      setSection('sparring');
    } else if (mode === 'headfoot') {
      setConditioningActive(false);
      setSection('headfoot');
    } else if (mode === 'warmup' || mode === 'fightiq') {
      setConditioningActive(false);
      setSection('drills');
      setDrillsSubTab(mode);
    } else {
      setConditioningActive(false);
      setSection('interactive');
      setInteractiveSubMode(mode);
      if (mode === 'heavybag' && bagPhase) {
        setHeavyBagPhase(bagPhase);
      }
    }
  }, []);

  // Save completed session + update Fighter Profile XP/Rank + Program Progress + Open Post-Workout Breakdown Report
  const logCompletedSession = useCallback((completedCamp = false) => {
    const stats = liveStatsRef.current;
    const durationSec = Math.max(10, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const totalReflex = stats.dodges + stats.hitsTaken;
    const acc = totalReflex > 0 ? Math.round((stats.dodges / totalReflex) * 100) : 100;

    const radar = computeSessionRadar({
      durationSec,
      strikes: stats.strikes,
      dodges: stats.dodges,
      hitsTaken: stats.hitsTaken,
      bestReactionMs: stats.bestReactionMs,
      guardDrops: stats.guardDrops,
      exactMatches: stats.exactMatches,
    });

    const progRun = activeProgramRunRef.current;
    const breakdownCopy: PunchBreakdown = { ...punchBreakdownRef.current };
    const roundsCopy = [...roundStrikesRef.current];
    const caloriesKcal = estimateCaloriesKcal(
      activeModeRef.current,
      durationSec,
      stats.strikes,
      settingsRef.current.weightKg
    );

    const record: SessionRecord = {
      id: `sess-${Date.now()}`,
      dateIso: new Date().toISOString(),
      mode: activeModeRef.current,
      durationSec,
      strikes: stats.strikes,
      dodges: stats.dodges,
      hitsTaken: stats.hitsTaken,
      bestReactionMs: stats.bestReactionMs,
      accuracy: acc,
      guardDrops: stats.guardDrops,
      exactMatches: stats.exactMatches,
      radar,
      punchBreakdown: breakdownCopy,
      roundStrikes: roundsCopy,
      caloriesKcal,
      programTitleAr: progRun?.programTitleAr,
      programTitleEn: progRun?.programTitleEn,
      programDayNumber: progRun?.dayNumber,
    };

    const coachAnalysis = computeCoachAnalysis(record);
    record.scoreOutOf10 = coachAnalysis.scoreOutOf10;
    record.coachTipAr = coachAnalysis.tipAr;
    record.coachTipEn = coachAnalysis.tipEn;

    if (progRun && (completedCamp || durationSec >= 45)) {
      setProgramProgress((prev) =>
        markProgramDayCompleted(prev, progRun.programId, progRun.dayNumber)
      );
    }
    setActiveProgramRun(null);

    const result = applySessionToProfile(fighterProfileRef.current, record, { completedCamp });
    record.xpEarned = result.xpEarned;
    setFighterProfile(result.profile);
    setCardSummary({
      radar: result.radar,
      xpEarned: result.xpEarned,
      newBadges: result.newBadges,
    });
    showFlash(
      settingsRef.current.lang === 'ar'
        ? `تم حفظ الجلسة! +${result.xpEarned} نقطة خبرة (XP)`
        : `Session Saved! +${result.xpEarned} XP`,
      'success'
    );
    if (durationSec >= 8 || stats.strikes >= 3 || stats.dodges >= 2 || completedCamp) {
      setReportRecord(record);
    }

    setHistory((prev) => {
      const next = [record, ...prev].slice(0, 30);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Round Timer + Heavy Bag Auto-Switch + Beat Your Shadow + Structured Camp Progression
  useEffect(() => {
    if (!sessionRunning) return;

    const id = window.setInterval(() => {
      // Track live Beat Your Shadow pace delta & Iron Guard clean streak
      if (!isRestPhase) {
        roundElapsedRef.current += 1;
        if (activeChallengeRef.current === 'ironguard') {
          ironGuardCleanSecRef.current += 1;
          const cleanSec = ironGuardCleanSecRef.current;
          setIronGuardCleanSec(cleanSec);
          if (cleanSec > challengeRecordsRef.current.ironGuardBestSec) {
            updateChallengeRecord({ ironGuardBestSec: cleanSec });
          }
        }
        if (settingsRef.current.beatShadowEnabled && roundElapsedRef.current >= 10) {
          const livePace = Math.round(
            (liveStatsRef.current.strikes / roundElapsedRef.current) * 60
          );
          const targetPace = Math.max(20, fighterProfileRef.current.bestRoundPace);
          const delta = livePace - targetPace;
          setShadowPaceDelta(delta);

          if (roundElapsedRef.current % 30 === 0 && settingsRef.current.voiceCoachEnabled) {
            if (delta >= 0) {
              audioEngine.speak(
                'أنت متقدم على رقمك القياسي! واصل الإيقاع!',
                'Ahead of your shadow! Keep pushing!',
                settingsRef.current.voiceCoachLang,
                true
              );
            } else {
              audioEngine.speak(
                'ارفع سرعتك! أنت خلف رقمك القياسي!',
                'Pick up the pace! Catch your shadow!',
                settingsRef.current.voiceCoachLang,
                true
              );
            }
          }
        } else if (!settingsRef.current.beatShadowEnabled) {
          setShadowPaceDelta(null);
        }
      }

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
        if (prev === 31 && !isRestPhase && (settingsRef.current.championshipFinisherEnabled ?? true)) {
          const boostPct = settingsRef.current.championshipFinisherBoost ?? 25;
          audioEngine.playFinisherSurgeCue();
          if (settingsRef.current.voiceCoachEnabled && !settingsRef.current.audioOnlyMode) {
            audioEngine.speak(
              'آخر ثلاثين ثانية! انفجار الأبطال — ارفع السرعة!',
              'Final thirty seconds! Championship speed finisher!',
              settingsRef.current.voiceCoachLang,
              true
            );
          }
          showFlash(
            settingsRef.current.lang === 'ar'
              ? `انفجار آخر 30 ثانية! +${boostPct}% سرعة`
              : `FINAL 30s SURGE! +${boostPct}% Speed`,
            'danger'
          );
        }

        if (prev === 11 && !isRestPhase) {
          if (settingsRef.current.tenSecondClapperEnabled) {
            audioEngine.playClapper();
          }
          audioEngine.speak('آخر عشر ثواني!', 'Ten seconds left!', settingsRef.current.voiceCoachLang);
        }

        if (prev <= 1) {
          const camp = activeCampRef.current;
          const challenge = activeChallengeRef.current;
          const fightBout = activeFightNightBoutRef.current;
          const totalR = challenge
            ? 1
            : fightBout
            ? fightBout.rounds
            : camp
            ? camp.rounds.length
            : settings.totalRounds;

          if (!isRestPhase) {
            audioEngine.playBell(3);

            // Record official 10-point judge scorecard for Fight Night Career rounds
            if (fightBout) {
              const j = computeTenPointScore(sparringMemoryRef.current);
              fightNightRoundScoresRef.current = [
                ...fightNightRoundScoresRef.current.filter((r) => r.round !== currentRound),
                { round: currentRound, player: j.player, opp: j.opp },
              ];
            }

            if (currentRound >= totalR) {
              if (fightBout) {
                const roundScores =
                  fightNightRoundScoresRef.current.length > 0
                    ? fightNightRoundScoresRef.current
                    : [{ round: 1, player: 10, opp: 9 }];
                const pTot = roundScores.reduce((acc, r) => acc + r.player, 0);
                const oTot = roundScores.reduce((acc, r) => acc + r.opp, 0);
                const isKo = sparringMemoryRef.current.playerCleanHits >= fightBout.rounds * 12 && pTot > oTot;
                const outcome: FightNightBoutResult['outcome'] =
                  pTot > oTot ? 'win' : pTot < oTot ? 'loss' : 'draw';
                const result: FightNightBoutResult = {
                  id: `bout-${Date.now()}`,
                  dateIso: new Date().toISOString(),
                  opponentId: fightBout.id,
                  opponentNameAr: fightBout.nameAr,
                  opponentNameEn: fightBout.nameEn,
                  outcome,
                  methodAr:
                    outcome === 'win'
                      ? isKo
                        ? 'فوز بالضربة القاضية الفنية (TKO)'
                        : 'فوز بقرار الحكّام'
                      : outcome === 'loss'
                      ? 'خسارة بالنقاط'
                      : 'تعادل رسمي',
                  methodEn:
                    outcome === 'win'
                      ? isKo
                        ? 'Win by TKO'
                        : 'Win by Decision'
                      : outcome === 'loss'
                      ? 'Loss by Decision'
                      : 'Official Draw',
                  playerTotal: pTot,
                  oppTotal: oTot,
                  roundScores,
                  playerHits: sparringMemoryRef.current.playerCleanHits,
                  oppHits: sparringMemoryRef.current.oppCleanHits,
                };
                setCareer((prevCareer) => {
                  const next: FightNightCareerRecord = {
                    wins: prevCareer.wins + (outcome === 'win' ? 1 : 0),
                    losses: prevCareer.losses + (outcome === 'loss' ? 1 : 0),
                    draws: prevCareer.draws + (outcome === 'draw' ? 1 : 0),
                    knockouts: prevCareer.knockouts + (outcome === 'win' && isKo ? 1 : 0),
                    defeatedIds:
                      outcome === 'win' && !prevCareer.defeatedIds.includes(fightBout.id)
                        ? [...prevCareer.defeatedIds, fightBout.id]
                        : prevCareer.defeatedIds,
                    history: [result, ...prevCareer.history].slice(0, 20),
                  };
                  saveFightNightCareer(next);
                  return next;
                });
                setActiveFightNightBout(null);
                fightNightRoundScoresRef.current = [];
              }

              if (challenge === 'burnout60') {
                updateChallengeRecord({ burnout60BestStrikes: liveStatsRef.current.strikes });
              } else if (challenge === 'ironguard') {
                updateChallengeRecord({ ironGuardBestSec: ironGuardCleanSecRef.current });
              }
              setSessionRunning(false);
              setActiveCamp(null);
              setActiveChallenge(null);
              setShadowPaceDelta(null);
              logCompletedSession(Boolean(camp));
              audioEngine.speak(
                fightBout
                  ? 'انتهى النزال! راجع بطاقة الحكّام في تبويب إضافات جديدة!'
                  : challenge
                  ? 'أحسنت يا بطل! أتممت التحدي!'
                  : camp
                  ? 'أحسنت يا بطل! أتممت المعسكر بالكامل!'
                  : 'انتهت الجلسة! أداء رائع يا بطل.',
                fightBout
                  ? 'Fight complete! Check your official judge scorecard in Pro Suite!'
                  : challenge
                  ? 'Challenge complete! Incredible effort!'
                  : camp
                  ? 'Camp complete! Champion performance!'
                  : 'Session complete! Great work champ.',
                settingsRef.current.voiceCoachLang
              );
              return settings.roundSeconds;
            }
            setIsRestPhase(true);
            const campRound = camp?.rounds[currentRound - 1];
            if (campRound) {
              audioEngine.speak(
                campRound.restDrillAr,
                campRound.restDrillEn,
                settingsRef.current.voiceCoachLang
              );
            } else {
              audioEngine.speak(
                'وقت الاستراحة، تنفس بعمق.',
                'Rest period, catch your breath.',
                settingsRef.current.voiceCoachLang
              );
            }
            return settings.restSeconds;
          } else {
            audioEngine.playBell(1);
            setIsRestPhase(false);
            const nextRoundNum = currentRound + 1;
            setCurrentRound(nextRoundNum);
            roundElapsedRef.current = 0;

            const nextCampRound = camp?.rounds[nextRoundNum - 1];
            if (nextCampRound) {
              activateTrainingMode(nextCampRound.mode, nextCampRound.heavyBagPhase);
              audioEngine.speak(
                `${nextCampRound.titleAr}! ابدأ!`,
                `${nextCampRound.titleEn}! Fight!`,
                settingsRef.current.voiceCoachLang
              );
              return nextCampRound.durationSec;
            }

            audioEngine.speak(
              `بداية الجولة ${nextRoundNum}!`,
              `Round ${nextRoundNum}, fight!`,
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
    activateTrainingMode,
    logCompletedSession,
    updateChallengeRecord,
  ]);

  // Step 2: Eyes-Closed Audio Reaction Coach Driver (unpredictable Bas Rutten / Precision Striking callouts)
  useEffect(() => {
    if (!sessionRunning || isRestPhase || !settings.audioOnlyMode) return;

    let cancelled = false;
    let timerId = 0;
    let lastCueId = '';
    let announcedFinal30 = false;

    const scheduleNext = (initialDelayMs?: number) => {
      if (cancelled) return;
      const cfg = AUDIO_INTENSITY_CONFIG[audioCoachIntensity];
      const tempo = Math.max(0.65, Math.min(1.6, settingsRef.current.tempoSpeed));
      const isFinal30 = secondsLeftRef.current <= 30;
      const scale = (isFinal30 ? cfg.flurryScale : 1) / tempo;
      const minMs = Math.max(650, Math.round(cfg.minGapMs * scale));
      const maxMs = Math.max(minMs + 350, Math.round(cfg.maxGapMs * scale));
      const waitMs =
        initialDelayMs ?? Math.round(minMs + Math.random() * (maxMs - minMs));

      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const s = settingsRef.current;
        const secLeft = secondsLeftRef.current;

        if (secLeft <= 30 && !announcedFinal30) {
          announcedFinal30 = true;
          if (audioCoachPipEnabled) audioEngine.playReactionPip(true);
          setAudioCoachCueCode('30s 🔥');
          setActiveCueTitle(
            s.lang === 'ar'
              ? 'آخر ثلاثين ثانية! ارفع الإيقاع!'
              : 'Final 30 seconds! Pick up the pace!'
          );
          audioEngine.speak(
            'آخر ثلاثين ثانية! ارفع الإيقاع!',
            'Final thirty seconds! Pick it up!',
            s.voiceCoachLang,
            true
          );
          scheduleNext(1500);
          return;
        }

        const cue = pickNextAudioCue(audioCoachFocus, secLeft <= 30, lastCueId);
        lastCueId = cue.id;

        if (audioCoachPipEnabled) {
          audioEngine.playReactionPip(Boolean(cue.urgent));
        }
        setAudioCoachCueCode(cue.code);
        setActiveCueTitle(s.lang === 'ar' ? cue.titleAr : cue.titleEn);
        setAudioCoachCount((prev) => prev + 1);

        if (s.voiceCoachEnabled) {
          audioEngine.speak(cue.speakAr, cue.speakEn, s.voiceCoachLang, true);
        }

        scheduleNext();
      }, waitMs);
    };

    scheduleNext(550);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [
    sessionRunning,
    isRestPhase,
    settings.audioOnlyMode,
    audioCoachIntensity,
    audioCoachFocus,
    audioCoachPipEnabled,
  ]);

  // Choreography Driver: Shadowboxing, Combos (+ Drill Repeat Mode), Heavy Bag, Mitts
  useEffect(() => {
    if (!sessionRunning || isRestPhase || settings.audioOnlyMode) return;
    if (
      activeMode !== 'shadow' &&
      activeMode !== 'combos' &&
      activeMode !== 'heavybag' &&
      activeMode !== 'mitts'
    ) {
      return;
    }

    if (activeMode === 'mitts') {
      let cancelled = false;
      let timerId = 0;
      let popTimerId = 0;
      let fixedComboMoves: Exclude<MoveId, 'idle'>[] | null = null;

      const pickMittCombo = (): { titleAr: string; titleEn: string; moves: Exclude<MoveId, 'idle'>[] } => {
        const s = settingsRef.current;
        if (s.mittRepeatMode === 'repeat' && fixedComboMoves) {
          return {
            titleAr: 'تكرار الكومبو على الكف',
            titleEn: 'Repeat Mitt Combo',
            moves: fixedComboMoves,
          };
        }
        if (s.calloutFilterEnabled && selectedComboId === 'auto') {
          const customMoves = buildCustomFilteredMoves(s.calloutAllowedMoves, true);
          if (s.mittRepeatMode === 'repeat') {
            fixedComboMoves = customMoves;
          }
          return {
            titleAr: 'نداء مخصص على الكف',
            titleEn: 'Custom Callout Mitts',
            moves: customMoves,
          };
        }
        const chosen =
          selectedComboId !== 'auto'
            ? allCombos.find((c) => c.id === selectedComboId) ?? styledCombos[0]
            : styledCombos[Math.floor(Math.random() * styledCombos.length)];
        const punchMoves = chosen.moves.filter(
          (m) => BOXING_MOVES[m].category === 'punch' || BOXING_MOVES[m].category === 'body'
        );
        const moves: Exclude<MoveId, 'idle'>[] =
          punchMoves.length > 0 ? punchMoves : ['jab', 'cross', 'lead_hook'];
        if (s.mittRepeatMode === 'repeat') {
          fixedComboMoves = moves;
        }
        return {
          titleAr: chosen.nameAr,
          titleEn: chosen.nameEn,
          moves,
        };
      };

      const runMittCombo = () => {
        if (cancelled) return;
        const s = settingsRef.current;
        const seq = pickMittCombo();
        const callEachMove = s.shadowVoiceStyle !== 'combo_first';
        const styleMult = FIGHTER_STYLE_PROFILES[s.fighterStyle].tempoMultiplier;

        mittComboMovesRef.current = seq.moves;
        setActiveComboMoves(seq.moves);

        if (!callEachMove && s.voiceCoachEnabled) {
          audioEngine.speakCombo(seq.moves, s.voiceCoachLang);
        }

        let step = 0;
        const runStep = () => {
          if (cancelled) return;
          clearTimeout(timerId);
          clearTimeout(popTimerId);

          if (step >= seq.moves.length) {
            setMittsHud((prev) => ({ ...prev, combosCompleted: prev.combosCompleted + 1 }));
            sceneRef.current?.resetMittsToGuard();
            const restBetweenCombos = Math.max(
              820,
              Math.round(1200 / (settingsRef.current.tempoSpeed * styleMult))
            );
            timerId = window.setTimeout(runMittCombo, restBetweenCombos);
            return;
          }

          const curSettings = settingsRef.current;
          const mv = seq.moves[step];
          const def = BOXING_MOVES[mv];
          const side = getMoveMittSide(mv, curSettings.stance);
          const camOn = cameraActiveRef.current;

          mittComboIdxRef.current = step;
          mittTargetMoveRef.current = mv;
          mittStepResolvedRef.current = false;
          mittStepSpawnedAtRef.current = performance.now();

          setActiveStepIndex(step);
          setActiveCueTitle(
            curSettings.lang === 'ar'
              ? `${side === 'left' ? 'الكف الأيسر' : 'الكف الأيمن'}: ${def.code} ${def.nameAr}`
              : `${side === 'left' ? 'Left Mitt' : 'Right Mitt'}: ${def.code} ${def.nameEn}`
          );
          setActiveCueSub(
            camOn
              ? curSettings.lang === 'ar'
                ? 'الكاميرا تقيّم لكماتك بهدوء — إيقاع المدرب ثابت على سرعتك'
                : 'Camera scoring live — coach keeps your steady pace'
              : curSettings.lang === 'ar'
              ? `${def.code} • ${def.nameAr} (${def.nameEn})`
              : `${def.code} • ${def.nameEn}`
          );
          setMittsHud((prev) => ({ ...prev, required: prev.required + 1 }));
          sceneRef.current?.setMittPrompt(mv, def.code, side, 'default');

          if (callEachMove && curSettings.voiceCoachEnabled) {
            audioEngine.speakMove(mv, curSettings.voiceCoachLang);
          }
          if (curSettings.breathCueEnabled) {
            audioEngine.playBreathCue();
          }

          // Coach pace is 100% independent of camera detections — steady rhythm governed strictly by tempoSpeed (+ Final-30s surge).
          // Never play fake impact sounds or add fake punches when the mitt moves into position!
          const finisherMult = isChampionshipFinisherRef.current
            ? 1 + (curSettings.championshipFinisherBoost ?? 25) / 100
            : 1;
          const stepDelay = Math.max(
            420,
            Math.round(920 / (curSettings.tempoSpeed * styleMult * finisherMult))
          );

          timerId = window.setTimeout(() => {
            if (cancelled) return;
            step += 1;
            runStep();
          }, stepDelay);
        };

        timerId = window.setTimeout(runStep, callEachMove ? 180 : 480);
      };

      runMittCombo();
      return () => {
        cancelled = true;
        clearTimeout(timerId);
        clearTimeout(popTimerId);
      };
    }

    let cancelled = false;
    let timerId = 0;

    const pickSequence = (): { titleAr: string; titleEn: string; moves: Exclude<MoveId, 'idle'>[] } => {
      if (activeChallengeRef.current === 'pyramid') {
        const idx = pyramidStepRef.current % PYRAMID_LADDER.length;
        const moves = PYRAMID_LADDER[idx];
        const stepNum = idx + 1;
        pyramidStepRef.current = (idx + 1) % PYRAMID_LADDER.length;
        setPyramidStep(stepNum);
        updateChallengeRecord({ pyramidBestStep: stepNum });
        return {
          titleAr: `هرم الكومبو — مرحلة ${stepNum} / ${PYRAMID_LADDER.length}`,
          titleEn: `Pyramid Ladder — Step ${stepNum} / ${PYRAMID_LADDER.length}`,
          moves,
        };
      }

      const curS = settingsRef.current;
      if (activeMode === 'heavybag') {
        const phase = HEAVY_BAG_PHASES[heavyBagPhaseRef.current];
        if (curS.calloutFilterEnabled) {
          return {
            titleAr: `${phase.nameAr} · نداء مخصص`,
            titleEn: `${phase.nameEn} · Custom Callouts`,
            moves: buildCustomFilteredMoves(curS.calloutAllowedMoves, true),
          };
        }
        const moves = phase.combos[Math.floor(Math.random() * phase.combos.length)];
        return { titleAr: phase.nameAr, titleEn: phase.nameEn, moves };
      }

      if (activeMode === 'combos' && curS.drillEnabled) {
        const chosen =
          allCombos.find((c) => c.id === selectedComboId) ?? allCombos[0];
        return { titleAr: chosen.nameAr, titleEn: chosen.nameEn, moves: chosen.moves };
      }

      if (selectedComboId !== 'auto') {
        const chosen = allCombos.find((c) => c.id === selectedComboId);
        if (chosen) return { titleAr: chosen.nameAr, titleEn: chosen.nameEn, moves: chosen.moves };
      }

      if (curS.calloutFilterEnabled) {
        return {
          titleAr: 'نداء مخصص حسب اختيارك',
          titleEn: 'Custom Callout Flow',
          moves: buildCustomFilteredMoves(curS.calloutAllowedMoves, false),
        };
      }

      if (activeMode === 'shadow' && curS.shadowRangeMastery && selectedComboId === 'auto') {
        const cycle = shadowRangeCycleRef.current;
        shadowRangeCycleRef.current += 1;
        let activeR = shadowActiveRangeRef.current;
        if (cycle === 0 || cycle % 2 === 0) {
          const order: SparringRange[] = ['long', 'mid', 'close'];
          const others = order.filter((r) => r !== activeR);
          activeR = cycle === 0 ? 'long' : others[Math.floor(Math.random() * others.length)];
          shadowActiveRangeRef.current = activeR;
          setShadowActiveRange(activeR);
          sceneRef.current?.setSparringRangeDepth(getRangeDepthZ(activeR));
          sceneRef.current?.setTacticalRangeZone(activeR);
          if (curS.voiceCoachEnabled) {
            const rp = RANGE_PROFILES[activeR];
            audioEngine.speak(rp.voiceAr, rp.voiceEn, curS.voiceCoachLang, true);
          }
        }
        return pickShadowComboForRange(activeR);
      }

      const pick = styledCombos[Math.floor(Math.random() * styledCombos.length)];
      return { titleAr: pick.nameAr, titleEn: pick.nameEn, moves: pick.moves };
    };

    const runCycle = () => {
      if (cancelled) return;
      const seq = pickSequence();
      const s = settingsRef.current;
      const callEachMove = s.shadowVoiceStyle !== 'combo_first';
      const styleMult = FIGHTER_STYLE_PROFILES[s.fighterStyle].tempoMultiplier;
      setActiveComboMoves(seq.moves);
      setActiveCueTitle(s.lang === 'ar' ? seq.titleAr : seq.titleEn);

      if (!callEachMove && s.voiceCoachEnabled) {
        audioEngine.speakCombo(seq.moves, s.voiceCoachLang);
      }

      const baseMs = callEachMove ? 760 : 620;
      const finisherMult = isChampionshipFinisherRef.current
        ? 1 + (s.championshipFinisherBoost ?? 25) / 100
        : 1;
      const stepDelay = Math.max(
        callEachMove ? 370 : 270,
        Math.round(
          baseMs /
            (s.tempoSpeed *
              styleMult *
              finisherMult *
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
          timerId = window.setTimeout(runCycle, Math.max(760, stepDelay * 1.55));
          return;
        }

        const mv = seq.moves[step];
        const mvDef = BOXING_MOVES[mv];
        setActiveStepIndex(step);
        setActiveCueSub(
          settingsRef.current.lang === 'ar'
            ? `${mvDef.code} • ${mvDef.nameAr} (${mvDef.nameEn})`
            : `${mvDef.code} • ${mvDef.nameEn}`
        );
        const syncOffset =
          settingsRef.current.fighterSource === 'video'
            ? settingsRef.current.videoSyncOffsetMs ?? 0
            : 0;

        if (syncOffset < 0 && callEachMove && settingsRef.current.voiceCoachEnabled) {
          audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
          window.setTimeout(() => {
            if (!cancelled) triggerFighterMove(mv, stepDelay);
          }, Math.min(280, Math.abs(syncOffset)));
        } else {
          triggerFighterMove(mv, stepDelay);
          if (callEachMove && settingsRef.current.voiceCoachEnabled) {
            if (syncOffset > 0) {
              window.setTimeout(() => {
                if (!cancelled) audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
              }, Math.min(280, syncOffset));
            } else {
              audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
            }
          }
        }
        // Only the user's real punches (camera / accelerometer) count strikes and play impact sounds.
        // Coach timer only animates visual cues and plays optional breath/voice callouts.
        if (settingsRef.current.breathCueEnabled) {
          audioEngine.playBreathCue();
        }
        if (activeMode === 'heavybag' && !cameraActiveRef.current && !micActiveRef.current) {
          sceneRef.current?.strikeHeavyBag(0.65, step % 2 === 0 ? 0.28 : -0.28);
        }

        step++;
        timerId = window.setTimeout(nextStep, stepDelay);
      };

      timerId = window.setTimeout(nextStep, callEachMove ? 180 : 480);
    };

    runCycle();
    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [
    sessionRunning,
    isRestPhase,
    settings.audioOnlyMode,
    activeMode,
    selectedComboId,
    allCombos,
    styledCombos,
    setNextMittTarget,
    showFlash,
    triggerFighterMove,
    updateChallengeRecord,
    recordPunchMetric,
  ]);

  // 3D Sparring Sticks, Counter & Timing Rope Loop (5 real punch trajectories + orbiting rope timing!)
  useEffect(() => {
    if (!sessionRunning || isRestPhase) return;
    if (activeMode !== 'sticks' && activeMode !== 'counter' && activeMode !== 'timingrope') return;

    let cancelled = false;
    let rafId = 0;
    let spawnTimer = 0;
    let ropeStateTimer = 0;

    if (activeMode === 'timingrope') {
      sceneRef.current?.resetTimingRope();
      sceneRef.current?.setTimingRopeSpeed(settingsRef.current.timingRopeSpeed);
      setActiveCueTitle(
        settingsRef.current.lang === 'ar'
          ? 'راقب دوران الحبل والكم الكيس عند الفتحة — وتفادَ العصي!'
          : 'Watch the orbiting rope, punch the open window & dodge sticks!'
      );
      ropeStateTimer = window.setInterval(() => {
        if (cancelled) return;
        const ropeState = sceneRef.current?.getTimingRopeState() ?? 'open';
        const counterReady = performance.now() <= timingRopeCounterUntilRef.current;
        setTimingRopeHud((prev) =>
          prev.ropeState === ropeState && prev.counterReady === counterReady
            ? prev
            : { ...prev, ropeState, counterReady }
        );
      }, 110);
    }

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
          : activeMode === 'timingrope'
          ? s.lang === 'ar'
            ? 'تفادَ العصا واقتنص فتحة الحبل للكم الكيس!'
            : 'Evade stick & hit the bag through the rope gap!'
          : s.lang === 'ar'
          ? 'تفادَ بالكاميرا أو بالأزرار A / S / D / W'
          : 'Evade with Camera or A / S / D / W keys'
      );

      audioEngine.playWhoosh();
      if (s.voiceCoachEnabled && s.stickAudioMode !== 'silent') {
        if (s.stickAudioMode === 'strike') {
          audioEngine.speak(meta.speakStrikeAr, meta.speakStrikeEn, s.voiceCoachLang, true);
        } else {
          audioEngine.speak(meta.speakDodgeAr, meta.dodgeEn, s.voiceCoachLang, true);
        }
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
          const camOn = cameraActiveRef.current;
          if (activeStickRef.current.resolved === 'pending') {
            if (camOn || activeMode === 'timingrope') {
              activeStickRef.current.resolved = 'hit';
              audioEngine.playMissThud();
              setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
              if (activeMode === 'timingrope') {
                setTimingRopeHud((prev) => ({
                  ...prev,
                  stickHits: prev.stickHits + 1,
                  streak: 0,
                  score: Math.max(0, prev.score - 10),
                }));
              }
              showFlash(
                settingsRef.current.lang === 'ar' ? 'أصابتك العصا!' : 'Stick Hit!',
                'danger'
              );
            } else {
              // Hands-free real-world mode without camera: flow naturally without fake screen-tap penalties
              activeStickRef.current.resolved = 'dodged';
              if (activeMode === 'counter' && activeStickRef.current.counterMove) {
                activeStickRef.current.counterWindowOpen = true;
                const cDef = BOXING_MOVES[activeStickRef.current.counterMove];
                const cSide = getMoveMittSide(
                  activeStickRef.current.counterMove,
                  settingsRef.current.stance
                );
                sceneRef.current?.setMittPrompt(
                  activeStickRef.current.counterMove,
                  cDef.code,
                  cSide,
                  'green'
                );
                setActiveCueTitle(
                  settingsRef.current.lang === 'ar'
                    ? `رد الآن: ${cDef.code} ${cDef.nameAr}!`
                    : `Counter Now: ${cDef.code} ${cDef.nameEn}!`
                );
                if (settingsRef.current.voiceCoachEnabled) {
                  audioEngine.speak(
                    `رد ${cDef.nameAr}`,
                    `Counter ${cDef.nameEn}`,
                    settingsRef.current.voiceCoachLang,
                    true
                  );
                }
                // Mitt stays positioned silently for the counter window without fake timer pop sounds
              }
            }
          }
          sceneRef.current?.setStickAttack(null, 0);

          const hasMoreInWave = stickQueueRef.current.length > 0;
          const nextDelay =
            activeMode === 'counter' && activeStickRef.current.counterWindowOpen
              ? 1450
              : activeMode === 'timingrope'
              ? Math.max(1150, Math.round(1850 / speedMult))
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

    spawnTimer = window.setTimeout(spawnWaveOrNext, activeMode === 'timingrope' ? 1100 : 550);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(spawnTimer);
      clearInterval(ropeStateTimer);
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
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speak(info.speakAr, info.speakEn, settingsRef.current.voiceCoachLang, true);
      }

      const windowMs = Math.max(1100, Math.round(1850 / settingsRef.current.tempoSpeed));
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (!tacticsResolvedRef.current && cameraActiveRef.current) {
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

  // Sync selected opponent archetype & range lock to HUD and 3D floor zones immediately when changed
  useEffect(() => {
    const prof = SPARRING_ARCHETYPES[settings.sparringArchetype];
    const rangeLock = settings.sparringRangeMode ?? 'auto';
    const initialRange: SparringRange = rangeLock === 'auto' ? prof.preferredRange : rangeLock;
    sparringMemoryRef.current.archetype = settings.sparringArchetype;
    if (!sessionRunning || rangeLock !== 'auto') {
      sparringMemoryRef.current.range = initialRange;
    }
    setSparringHud((prev) => ({
      ...prev,
      archetype: settings.sparringArchetype,
      range: sessionRunning && rangeLock === 'auto' ? prev.range : initialRange,
      adaptNoteAr: sessionRunning ? prev.adaptNoteAr : `${prof.nameAr}: ${prof.tagAr}`,
      adaptNoteEn: sessionRunning ? prev.adaptNoteEn : `${prof.nameEn}: ${prof.tagEn}`,
    }));
  }, [settings.sparringArchetype, settings.sparringRangeMode, sessionRunning]);

  // Keep 3D Tactical Floor Range Zones & Boxer Depth cleanly synced for Sparring & Shadowboxing Range Mastery
  useEffect(() => {
    if (activeMode === 'sparring') {
      sceneRef.current?.setTacticalRangeZone(sparringHud.range);
      sceneRef.current?.setSparringRangeDepth(getRangeDepthZ(sparringHud.range));
    } else if (activeMode === 'shadow' && settings.shadowRangeMastery) {
      sceneRef.current?.setTacticalRangeZone(shadowActiveRange);
      sceneRef.current?.setSparringRangeDepth(getRangeDepthZ(shadowActiveRange));
    } else {
      sceneRef.current?.setTacticalRangeZone(null);
      sceneRef.current?.setSparringRangeDepth(0);
    }
  }, [activeMode, sparringHud.range, settings.shadowRangeMastery, shadowActiveRange]);

  // Live Hybrid Adaptive AI Sparring Loop (0ms local tactics + close-up POV combos, feints, range & high-guard blocks)
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'sparring') return;

    let cancelled = false;
    const timers: number[] = [];
    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
      return id;
    };

    const mem = sparringMemoryRef.current;
    mem.archetype = settings.sparringArchetype;
    mem.roundNumber = currentRound;

    const runAdaptiveSequence = () => {
      if (cancelled) return;
      const now = performance.now();

      // If opponent is currently rocked/stunned by player combo, let player pour it on!
      if (now < mem.stunnedUntil) {
        sceneRef.current?.setSparringAction('stunned');
        schedule(runAdaptiveSequence, Math.max(350, mem.stunnedUntil - now + 180));
        return;
      }

      // Regenerate opponent guard integrity gradually between exchanges
      mem.oppGuardIntegrity = Math.min(100, mem.oppGuardIntegrity + 14);
      mem.consecutiveHitsOnOpp = 0;

      const pace = settingsRef.current.sparringPace ?? 'realistic';
      const paceCfg = SPARRING_PACE_CONFIG[pace];
      const rangeLock = settingsRef.current.sparringRangeMode ?? 'auto';
      const turn = planNextOpponentTurn(
        mem,
        cameraGuardRef.current,
        settingsRef.current.tempoSpeed,
        pace,
        rangeLock
      );

      // REALISTIC HUMAN RING BEHAVIOR: Footwork, Pivots, Retreats, High Shell Guard & Feints!
      if (turn.kind === 'maneuver') {
        const mv = turn.maneuver;
        mem.range = mv.targetRange;
        sceneRef.current?.setSparringRangeDepth(getRangeDepthZ(mv.targetRange));
        sceneRef.current?.setTacticalRangeZone(mv.targetRange);
        sceneRef.current?.setSparringAction(mv.action);
        const phaseKind =
          mv.action === 'shell_guard'
            ? 'shell_guard'
            : mv.action === 'feint'
            ? 'feint'
            : 'footwork';

        sparringAttackRef.current = {
          requiredDodge: 'slip_right',
          phase: phaseKind,
          spawnedAt: performance.now(),
          dodged: false,
          blocked: false,
          isFeint: mv.action === 'feint',
          stepDamage: 0,
          counterExpiresAt: 0,
        };

        setActiveCueTitle(settingsRef.current.lang === 'ar' ? mv.statusAr : mv.statusEn);
        setSparringHud((prev) => ({
          ...prev,
          archetype: mem.archetype,
          range: mv.targetRange,
          phase: phaseKind,
          adaptNoteAr: mv.adaptNoteAr,
          adaptNoteEn: mv.adaptNoteEn,
          statusAr: mv.statusAr,
          statusEn: mv.statusEn,
        }));

        schedule(() => {
          if (performance.now() < mem.stunnedUntil) {
            runAdaptiveSequence();
            return;
          }
          sparringAttackRef.current.phase = 'guard';
          sceneRef.current?.setSparringAction('idle');
          const nextWait = Math.round(
            (paceCfg.restMinMs * 0.72 + Math.random() * 480) /
              Math.max(0.65, settingsRef.current.tempoSpeed)
          );
          schedule(runAdaptiveSequence, nextWait);
        }, mv.durationMs);
        return;
      }

      const plan = turn.plan;
      mem.range = plan.targetRange;
      sceneRef.current?.setSparringRangeDepth(getRangeDepthZ(plan.targetRange));
      sceneRef.current?.setTacticalRangeZone(plan.targetRange);

      // Corner coach tactical warning (real corner cue, NOT spoiling every attack!)
      if (
        plan.cornerTipAr &&
        settingsRef.current.voiceCoachEnabled &&
        !settingsRef.current.sparringVoiceHint
      ) {
        audioEngine.speak(
          plan.cornerTipAr,
          plan.cornerTipEn ?? plan.cornerTipAr,
          settingsRef.current.voiceCoachLang,
          true
        );
      }

      setSparringHud((prev) => ({
        ...prev,
        archetype: mem.archetype,
        range: plan.targetRange,
        adaptNoteAr: plan.adaptNoteAr,
        adaptNoteEn: plan.adaptNoteEn,
      }));

      const executeStep = (idx: number) => {
        if (cancelled) return;
        if (performance.now() < mem.stunnedUntil) {
          schedule(runAdaptiveSequence, 600);
          return;
        }
        if (idx >= plan.steps.length) {
          // End of opponent combination -> brief counter window if they overcommitted!
          const sp = sparringAttackRef.current;
          if (sp.phase !== 'stunned') {
            sp.phase = 'counter_window';
            sp.counterExpiresAt = performance.now() + 1250;
            mem.comboHitsInWindow = 0;
            sceneRef.current?.setSparringAction('counter_open');
            setSparringHud((prev) => ({
              ...prev,
              phase: 'counter_window',
              statusAr: 'الخصم أنهى سلسلته — بادر الآن بكومبو سريع!',
              statusEn: 'Combination finished — fire back now!',
            }));
          }

          schedule(() => {
            if (performance.now() < mem.stunnedUntil) {
              runAdaptiveSequence();
              return;
            }
            sparringAttackRef.current.phase = 'guard';
            sceneRef.current?.setSparringAction('idle');
            setSparringHud((prev) => ({
              ...prev,
              phase: 'guard',
              statusAr: 'حراسة حيّة — اقرأ قدميه أو بادر بالهجوم!',
              statusEn: 'Live Guard — read his footwork or initiate!',
            }));
            const restBetweenMs = Math.max(
              760,
              Math.round(
                (paceCfg.restMinMs + Math.random() * (paceCfg.restMaxMs - paceCfg.restMinMs)) /
                  Math.max(0.65, settingsRef.current.tempoSpeed)
              )
            );
            schedule(runAdaptiveSequence, restBetweenMs);
          }, 1250);
          return;
        }

        const step = plan.steps[idx];
        sparringAttackRef.current = {
          requiredDodge: step.requiredDodge,
          phase: step.isFeint ? 'feint' : 'telegraph',
          spawnedAt: performance.now(),
          dodged: false,
          blocked: false,
          isFeint: Boolean(step.isFeint),
          stepDamage: step.damage,
          counterExpiresAt: 0,
        };

        // Visual Telegraph (shoulder wind-up & glowing attacking glove!)
        if (step.isFeint) {
          sceneRef.current?.setSparringAction('feint');
          audioEngine.playWhoosh();
        } else {
          sceneRef.current?.setSparringAction(
            step.side === 'left' ? 'telegraph_left' : 'telegraph_right'
          );
          // 220ms authentic visual shoulder wind-up before launching the 3D strike!
          schedule(() => {
            if (sparringAttackRef.current.dodged || performance.now() < mem.stunnedUntil) return;
            triggerFighterMove(step.move, Math.max(400, step.windupMs - 140));
            audioEngine.playWhoosh();
          }, 220);
        }

        // Only speak punch spoiler if user explicitly enabled beginner voice hints
        if (settingsRef.current.sparringVoiceHint && settingsRef.current.voiceCoachEnabled) {
          audioEngine.speak(step.cueAr, step.cueEn, settingsRef.current.voiceCoachLang, true);
        }

        const comboTag =
          plan.steps.length > 1 && !step.isFeint ? ` (${idx + 1}/${plan.steps.length})` : '';
        setActiveCueTitle(
          settingsRef.current.lang === 'ar'
            ? `${step.cueAr}${comboTag}`
            : `${step.cueEn}${comboTag}`
        );
        setSparringHud((prev) => ({
          ...prev,
          phase: step.isFeint ? 'feint' : 'telegraph',
          statusAr: `${step.cueAr}${comboTag}`,
          statusEn: `${step.cueEn}${comboTag}`,
        }));

        schedule(() => {
          const sp = sparringAttackRef.current;
          if (performance.now() < mem.stunnedUntil) {
            schedule(runAdaptiveSequence, 450);
            return;
          }

          if (step.isFeint) {
            sceneRef.current?.setSparringAction('idle');
            schedule(() => executeStep(idx + 1), 240);
            return;
          }

          if (!sp.dodged && !sp.blocked) {
            const hasHighGuard =
              performance.now() < playerManualBlockUntilRef.current ||
              (cameraActiveRef.current && cameraGuardRef.current === 'high');

            if (hasHighGuard) {
              sp.blocked = true;
              mem.playerBlocks += 1;
              const judges = computeTenPointScore(mem);
              audioEngine.playBagThud();
              setSparringHud((prev) => ({
                ...prev,
                playerHp: Math.max(5, prev.playerHp - 2),
                playerBlocks: mem.playerBlocks,
                score: prev.score + 8,
                playerRoundScore: judges.player,
                oppRoundScore: judges.opp,
                statusAr: 'صدّ بالحراسة العالية! حافظ على تماسكك!',
                statusEn: 'Blocked cleanly on your high guard!',
              }));
              showFlash(
                settingsRef.current.lang === 'ar' ? 'صدّ بالحراسة!' : 'Guard Blocked!',
                'neutral'
              );
            } else {
              mem.oppCleanHits += 1;
              mem.consecutiveHitsOnOpp = 0;
              const judges = computeTenPointScore(mem);
              audioEngine.playMissThud();
              setLiveStats((prev) => ({ ...prev, hitsTaken: prev.hitsTaken + 1 }));
              setSparringHud((prev) => ({
                ...prev,
                playerHp: Math.max(0, prev.playerHp - step.damage),
                oppHits: mem.oppCleanHits,
                comboChain: 0,
                playerRoundScore: judges.player,
                oppRoundScore: judges.opp,
                statusAr: `أصابتك لكمة (-${step.damage}) — ارفع يديك أو انزلق!`,
                statusEn: `Clean hit taken (-${step.damage}) — guard up or slip!`,
              }));
              showFlash(
                settingsRef.current.lang === 'ar'
                  ? `إصابة عليك! -${step.damage}`
                  : `Hit Taken! -${step.damage}`,
                'danger'
              );
            }
          }

          if (sp.dodged && idx === plan.steps.length - 1) {
            schedule(() => {
              if (performance.now() < mem.stunnedUntil) {
                runAdaptiveSequence();
                return;
              }
              sparringAttackRef.current.phase = 'guard';
              sceneRef.current?.setSparringAction('idle');
              schedule(runAdaptiveSequence, Math.round(paceCfg.restMinMs * 0.85));
            }, 1350);
          } else {
            const gapMs = idx < plan.steps.length - 1 ? 340 : 160;
            schedule(() => executeStep(idx + 1), gapMs);
          }
        }, step.windupMs);
      };

      executeStep(0);
    };

    schedule(runAdaptiveSequence, 750);
    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
      sceneRef.current?.setSparringAction('idle');
    };
  }, [
    sessionRunning,
    isRestPhase,
    activeMode,
    currentRound,
    settings.sparringArchetype,
    showFlash,
    triggerFighterMove,
  ]);

  // Between-Rounds Hybrid AI Corner Coach (Gemini 4 Hydrogen online / Offline Local Engine when offline)
  useEffect(() => {
    if (!sessionRunning || !isRestPhase) {
      if (!isRestPhase) {
        setCornerCoachAdvice(null);
        setCornerCoachLoading(false);
      }
      return;
    }

    let cancelled = false;
    const mem = sparringMemoryRef.current;
    const stats = liveStatsRef.current;
    const judges = computeTenPointScore(mem);
    const topDodge = getTopHabit(mem.dodgeCounts);
    const topPunch = getTopHabit(mem.punchCounts);

    setCornerCoachLoading(true);
    requestCornerCoachAdvice({
      roundNumber: currentRound,
      archetype: settingsRef.current.sparringArchetype,
      playerHits: activeModeRef.current === 'sparring' ? mem.playerCleanHits : stats.strikes,
      oppHits: activeModeRef.current === 'sparring' ? mem.oppCleanHits : stats.hitsTaken,
      blocks: mem.playerBlocks,
      dodges: stats.dodges,
      guardDrops: stats.guardDrops,
      playerRoundScore: judges.player,
      oppRoundScore: judges.opp,
      topDodgeHabit: topDodge?.key ?? 'balanced',
      topPunchHabit: topPunch?.key ?? 'balanced',
      feintsFallen: mem.feintsFallen,
    }).then(({ advice }) => {
      if (cancelled) return;
      setCornerCoachLoading(false);
      setCornerCoachAdvice(advice);
      mem.aggressionBonus = Math.max(
        -0.15,
        Math.min(0.28, mem.aggressionBonus + advice.nextAggressionDelta)
      );
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speak(
          advice.adviceAr,
          advice.adviceEn,
          settingsRef.current.voiceCoachLang,
          false
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sessionRunning, isRestPhase, currentRound]);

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

      const windowMs = Math.max(1250, Math.round(2150 / settingsRef.current.tempoSpeed));
      triggerFighterMove(mv, Math.min(1300, windowMs));
      setActiveCueTitle(
        settingsRef.current.lang === 'ar' ? `${def.nameAr} (${def.code})` : `${def.nameEn} (${def.code})`
      );
      setHeadFootHud((prev) => ({ ...prev, activeMove: mv, resolved: false }));
      if (settingsRef.current.voiceCoachEnabled) {
        audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
      }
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

  // 3D Cobra / Double-End Reflex Bag Loop
  // Camera ON -> 100% reactive physics (stays still until YOU punch, no scripted speech/auto-swings).
  // Camera OFF -> Coach-led rhythm & rebound cycle.
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'cobra') return;

    if (cameraState.active) {
      const s = settingsRef.current;
      cobraPhaseRef.current = 'ready';
      sceneRef.current?.setCobraReboundWarning(false);
      setCobraHud((prev) => ({ ...prev, phase: 'ready' }));
      setActiveComboMoves([]);
      setActiveStepIndex(-1);
      setActiveCueTitle(
        s.lang === 'ar'
          ? 'الكوبرا جاهزة — سدد لكمتك لتبدأ الحركة والارتداد!'
          : 'Cobra Ready — Strike to Launch & Rebound!'
      );
      setActiveCueSub(
        s.lang === 'ar'
          ? 'تتحرك الكرة حسب لكماتك الحقيقية فقط، ثم انزلق عند الارتداد'
          : 'Ball reacts strictly to your real punches, then slip the rebound'
      );
      return () => {
        clearTimeout(cobraReboundTimerRef.current);
        clearTimeout(cobraSettleTimerRef.current);
        cobraPhaseRef.current = 'ready';
        sceneRef.current?.setCobraReboundWarning(false);
      };
    }

    let cancelled = false;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    const cobraCombos: { moves: Exclude<MoveId, 'idle'>[]; labelAr: string; labelEn: string }[] = [
      { moves: ['jab', 'cross'], labelAr: 'كوبرا 1-2 سريعة!', labelEn: 'Fast Cobra 1-2!' },
      { moves: ['jab', 'jab', 'cross'], labelAr: 'كوبرا 1-1-2 مزدوجة!', labelEn: 'Double Cobra 1-1-2!' },
      { moves: ['cross', 'lead_hook'], labelAr: 'كروس وهوك 2-3!', labelEn: 'Snap 2-3 Cobra!' },
    ];

    const runCobraCycle = () => {
      if (cancelled) return;
      const s = settingsRef.current;
      const seq = cobraCombos[Math.floor(Math.random() * cobraCombos.length)];
      cobraPhaseRef.current = 'ready';
      sceneRef.current?.setCobraReboundWarning(false);
      setCobraHud((prev) => ({ ...prev, phase: 'ready' }));
      setActiveComboMoves(seq.moves);
      setActiveStepIndex(0);
      setActiveCueTitle(s.lang === 'ar' ? seq.labelAr : seq.labelEn);
      setActiveCueSub(
        s.lang === 'ar'
          ? 'اضرب الكوبرا الآن — استعد للارتداد!'
          : 'Snap the Cobra Bag — get ready for the whip rebound!'
      );

      if (s.voiceCoachEnabled) {
        audioEngine.speakCombo(seq.moves, s.voiceCoachLang);
      }

      const strikeWindow = Math.max(950, Math.round(1450 / s.tempoSpeed));

      t2 = window.setTimeout(() => {
        if (cancelled) return;
        const curS = settingsRef.current;
        cobraPhaseRef.current = 'rebound';
        sceneRef.current?.strikeCobraBag(1.35, 0);
        sceneRef.current?.setCobraReboundWarning(true);
        setCobraHud((prev) => ({ ...prev, phase: 'rebound' }));
        setActiveCueTitle(
          curS.lang === 'ar' ? 'ارتداد الكوبرا — انزلق أو انخفض!' : 'Cobra Rebound — SLIP / DUCK!'
        );
        if (curS.voiceCoachEnabled) {
          audioEngine.speak('انزلق الآن!', 'Slip! Duck!', curS.voiceCoachLang, true);
        }

        const reboundWindow = Math.max(850, Math.round(1250 / curS.tempoSpeed));
        t3 = window.setTimeout(() => {
          if (cancelled) return;
          sceneRef.current?.setCobraReboundWarning(false);
          setCobraHud((prev) => ({ ...prev, slips: prev.slips + 1, phase: 'counter' }));
          cobraPhaseRef.current = 'counter';
          if (settingsRef.current.voiceCoachEnabled) {
            audioEngine.speak('كاونتر كروس!', 'Counter cross!', settingsRef.current.voiceCoachLang, true);
          }
          setActiveCueTitle(
            settingsRef.current.lang === 'ar' ? 'كاونتر فوري: 2 كروس!' : 'Snap Counter: 2 Cross!'
          );
          t1 = window.setTimeout(runCobraCycle, Math.max(780, Math.round(1100 / settingsRef.current.tempoSpeed)));
        }, reboundWindow);
      }, strikeWindow);
    };

    t1 = window.setTimeout(runCobraCycle, 550);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(cobraReboundTimerRef.current);
      clearTimeout(cobraSettleTimerRef.current);
      cobraPhaseRef.current = 'ready';
      sceneRef.current?.setCobraReboundWarning(false);
    };
  }, [sessionRunning, isRestPhase, activeMode, cameraState.active, showFlash]);

  // 3D Double-End Bag Loop
  // Camera ON -> 100% reactive physics (stays still until YOU punch, no scripted speech/auto-swings).
  // Camera OFF -> Coach-led dual-cord rhythm cycle.
  useEffect(() => {
    if (!sessionRunning || isRestPhase || activeMode !== 'doubleend') return;

    if (cameraState.active) {
      const s = settingsRef.current;
      doubleEndPhaseRef.current = 'ready';
      sceneRef.current?.setDoubleEndReboundCue(false);
      setDoubleEndHud((prev) => ({ ...prev, phase: 'ready' }));
      setActiveComboMoves([]);
      setActiveStepIndex(-1);
      setActiveCueTitle(
        s.lang === 'ar'
          ? 'الكرة المزدوجة جاهزة — اضربها بإيقاعك الحر!'
          : 'Double-End Ready — Strike at Your Own Rhythm!'
      );
      setActiveCueSub(
        s.lang === 'ar'
          ? 'الكرة تتحرك استجابةً للكماتك الحقيقية فقط — تابع ارتداد الحبلين وتملّص'
          : 'Ball moves strictly in response to your real strikes — track and slip the rebound'
      );
      return () => {
        clearTimeout(doubleEndReboundTimerRef.current);
        clearTimeout(doubleEndSettleTimerRef.current);
        doubleEndPhaseRef.current = 'ready';
        sceneRef.current?.setDoubleEndReboundCue(false);
      };
    }

    let cancelled = false;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    const doubleEndDrills: {
      moves: Exclude<MoveId, 'idle'>[];
      labelAr: string;
      labelEn: string;
    }[] = [
      { moves: ['jab', 'cross'], labelAr: 'إيقاع 1-2 خاطف!', labelEn: 'Crisp 1-2 Double-End!' },
      { moves: ['jab', 'jab', 'cross'], labelAr: 'جاب مزدوج ثم كروس 1-1-2!', labelEn: 'Double Jab Cross 1-1-2!' },
      { moves: ['jab', 'cross', 'lead_hook'], labelAr: 'كومبو 1-2-3 على الارتداد!', labelEn: 'Catch the Bounce 1-2-3!' },
      { moves: ['cross', 'lead_hook', 'cross'], labelAr: 'كروس هوك كروس 2-3-2!', labelEn: 'Snap Rhythm 2-3-2!' },
    ];

    const tensionScale = (t: 'loose' | 'standard' | 'tight' | undefined) =>
      t === 'tight' ? 0.78 : t === 'loose' ? 1.18 : 1.0;

    const runCycle = () => {
      if (cancelled) return;
      const s = settingsRef.current;
      const scale = tensionScale(s.doubleEndTension);
      const seq = doubleEndDrills[Math.floor(Math.random() * doubleEndDrills.length)];
      doubleEndPhaseRef.current = 'ready';
      sceneRef.current?.setDoubleEndReboundCue(false);
      setDoubleEndHud((prev) => ({ ...prev, phase: 'ready' }));
      setActiveComboMoves(seq.moves);
      setActiveStepIndex(0);
      setActiveCueTitle(s.lang === 'ar' ? seq.labelAr : seq.labelEn);
      setActiveCueSub(
        s.lang === 'ar'
          ? 'اضرب الكرة في المنتصف وتابع ارتداد الحبلين!'
          : 'Snap the center target and track the dual-cord rebound!'
      );

      if (s.voiceCoachEnabled) {
        audioEngine.speakCombo(seq.moves, s.voiceCoachLang);
      }

      const strikeWindow = Math.max(820, Math.round((1350 * scale) / s.tempoSpeed));

      t2 = window.setTimeout(() => {
        if (cancelled) return;
        const curS = settingsRef.current;
        const curScale = tensionScale(curS.doubleEndTension);
        doubleEndPhaseRef.current = 'rebound';
        sceneRef.current?.strikeDoubleEndBag(1.28, (Math.random() - 0.5) * 1.1, 0.1);
        sceneRef.current?.setDoubleEndReboundCue(true);
        setDoubleEndHud((prev) => ({ ...prev, phase: 'rebound' }));
        setActiveCueTitle(
          curS.lang === 'ar' ? 'ارتداد الحبلين — تملّص سريع!' : 'Dual-Cord Rebound — SLIP!'
        );
        if (curS.voiceCoachEnabled) {
          audioEngine.speak('تفادي سريع!', 'Slip!', curS.voiceCoachLang, true);
        }

        const reboundWindow = Math.max(760, Math.round((1150 * curScale) / curS.tempoSpeed));
        t3 = window.setTimeout(() => {
          if (cancelled) return;
          sceneRef.current?.setDoubleEndReboundCue(false);
          setDoubleEndHud((prev) => ({
            ...prev,
            slips: prev.slips + 1,
            phase: 'sweetspot',
          }));
          doubleEndPhaseRef.current = 'sweetspot';
          setActiveCueTitle(
            settingsRef.current.lang === 'ar'
              ? 'نافذة المنتصف — اضرب 1-2!'
              : 'Sweet Spot Open — Snap 1-2!'
          );
          t1 = window.setTimeout(
            runCycle,
            Math.max(700, Math.round((1020 * curScale) / settingsRef.current.tempoSpeed))
          );
        }, reboundWindow);
      }, strikeWindow);
    };

    t1 = window.setTimeout(runCycle, 500);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(doubleEndReboundTimerRef.current);
      clearTimeout(doubleEndSettleTimerRef.current);
      doubleEndPhaseRef.current = 'ready';
      sceneRef.current?.setDoubleEndReboundCue(false);
    };
  }, [sessionRunning, isRestPhase, activeMode, cameraState.active, showFlash]);

  // Standalone Timed Drill Engines (Reaction Burst, Conditioning HIIT/Rope, BPM Metronome, Warmup & Fight IQ)
  useDrillEngines({
    sessionRunning,
    isRestPhase,
    activeMode,
    settings,
    isChampionshipFinisher: isChampionshipFinisherActive,
    onMetronomeBeat: handleMetronomeBeat,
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
  });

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
      if (e.key === ' ' && activeModeRef.current === 'timingrope') {
        e.preventDefault();
        handleStrikeAction('cross');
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

  const handleStartCamp = useCallback(
    (camp: StructuredCamp, programRun: ActiveProgramRun | null = null) => {
      audioEngine.unlock();
      const firstRound = camp.rounds[0];
      if (!firstRound) return;
      cancelPrepCountdown();
      setActiveChallenge(null);
      setActiveCamp(camp);
      setActiveProgramRun(programRun);
      activateTrainingMode(firstRound.mode, firstRound.heavyBagPhase);

      const beginCamp = () => {
        sessionStartRef.current = Date.now();
        bagSwitchCounterRef.current = 0;
        roundElapsedRef.current = 0;
        resetBagSensorStats();
        resetSessionAnalytics();
        setShadowPaceDelta(null);
        setIsRestPhase(false);
        setCurrentRound(1);
        setSecondsLeft(firstRound.durationSec);
        setLiveStats({
          strikes: 0,
          dodges: 0,
          hitsTaken: 0,
          guardDrops: 0,
          exactMatches: 0,
          bestReactionMs: null,
        });
        setMittsHud({ combosCompleted: 0, hits: 0, required: 0 });
        setHeavyBagHud({ switches: 0, strikes: 0, combosCompleted: 0 });
        setCobraHud({ hits: 0, slips: 0, streak: 0, phase: 'ready' });
        setDoubleEndHud({
          hits: 0,
          cleanSnaps: 0,
          slips: 0,
          streak: 0,
          bestStreak: 0,
          phase: 'ready',
        });
        setReactionHud((prev) => ({
          ...prev,
          phase: 'idle',
          burstsDone: 0,
          lastReactionMs: null,
          avgReactionMs: null,
        }));
        reactionStateRef.current.samples = [];
        setTacticsHud({ activeSignal: null, correct: 0, streak: 0, points: 0 });
        sparringMemoryRef.current = createSparringMemory(settingsRef.current.sparringArchetype);
        setCornerCoachAdvice(null);
        setSparringHud(makeInitialSparringHud(settingsRef.current.sparringArchetype, true));
        setHeadFootHud({ activeMove: null, successCount: 0, streak: 0, points: 0, resolved: false });
        setSessionRunning(true);
        audioEngine.playBell(1);
        audioEngine.speak(
          `${camp.nameAr}! ${firstRound.titleAr}!`,
          `${camp.nameEn}! ${firstRound.titleEn}! Fight!`,
          settings.voiceCoachLang
        );
      };

      startWithOptionalPrep(beginCamp);
    },
    [
      activateTrainingMode,
      cancelPrepCountdown,
      resetBagSensorStats,
      resetSessionAnalytics,
      settings.voiceCoachLang,
      startWithOptionalPrep,
    ]
  );

  const handleLaunchProgramDay = useCallback(
    (camp: StructuredCamp, run: ActiveProgramRun) => {
      handleStartCamp(camp, run);
    },
    [handleStartCamp]
  );

  const handleStartChallenge = useCallback(
    (id: ChallengeId) => {
      audioEngine.unlock();
      setActiveCamp(null);
      setActiveChallenge(id);
      pyramidStepRef.current = 0;
      setPyramidStep(0);
      ironGuardCleanSecRef.current = 0;
      setIronGuardCleanSec(0);

      if (id === 'burnout60') {
        if (activeModeRef.current !== 'heavybag') {
          activateTrainingMode('shadow');
        }
        updateSettings({ tempoSpeed: 1.25 });
        setSecondsLeft(60);
      } else if (id === 'ironguard') {
        activateTrainingMode('shadow');
        updateSettings({ guardAlertEnabled: true });
        if (!cameraActiveRef.current) {
          startCamera();
        }
        setSecondsLeft(120);
      } else {
        activateTrainingMode('shadow');
        setSecondsLeft(180);
      }

      sessionStartRef.current = Date.now();
      bagSwitchCounterRef.current = 0;
      roundElapsedRef.current = 0;
      resetBagSensorStats();
      setShadowPaceDelta(null);
      setIsRestPhase(false);
      setCurrentRound(1);
      setLiveStats({
        strikes: 0,
        dodges: 0,
        hitsTaken: 0,
        guardDrops: 0,
        exactMatches: 0,
        bestReactionMs: null,
      });
      setSessionRunning(true);
      audioEngine.playBell(1);
      if (id === 'pyramid') {
        audioEngine.speak(
          'تحدي الهرم المتصاعد! ابدأ بلكمة واحدة!',
          'Pyramid ladder challenge! Start with one punch!',
          settings.voiceCoachLang
        );
      } else if (id === 'burnout60') {
        audioEngine.speak(
          'تحدي الستين ثانية! أقصى سرعة الآن!',
          'Sixty second burnout! Max speed go!',
          settings.voiceCoachLang
        );
      } else {
        audioEngine.speak(
          'تحدي الحارس الحديدي! لا تُنزل يديك أبداً!',
          'Iron guard challenge! Keep your hands high!',
          settings.voiceCoachLang
        );
      }
    },
    [activateTrainingMode, resetBagSensorStats, settings.voiceCoachLang, startCamera, updateSettings]
  );

  const handleToggleSession = useCallback(() => {
    audioEngine.unlock();
    if (section === 'home' || section === 'studio' || section === 'extras') setSection('arena');

    if (prepCountdown !== null) {
      cancelPrepCountdown();
      return;
    }

    if (sessionRunning) {
      if (activeChallengeRef.current === 'burnout60') {
        updateChallengeRecord({ burnout60BestStrikes: liveStatsRef.current.strikes });
      } else if (activeChallengeRef.current === 'ironguard') {
        updateChallengeRecord({ ironGuardBestSec: ironGuardCleanSecRef.current });
      }
      setSessionRunning(false);
      setActiveCamp(null);
      setActiveChallenge(null);
      setShadowPaceDelta(null);
      audioEngine.stopSpeech();
      logCompletedSession(false);
    } else {
      const beginRegularSession = () => {
        sessionStartRef.current = Date.now();
        bagSwitchCounterRef.current = 0;
        roundElapsedRef.current = 0;
        resetBagSensorStats();
        resetSessionAnalytics();
        setShadowPaceDelta(null);
        setIsRestPhase(false);
        setCurrentRound(1);
        setSecondsLeft(settings.roundSeconds);
        setLiveStats({
          strikes: 0,
          dodges: 0,
          hitsTaken: 0,
          guardDrops: 0,
          exactMatches: 0,
          bestReactionMs: null,
        });
        setMittsHud({ combosCompleted: 0, hits: 0, required: 0 });
        setHeavyBagHud({ switches: 0, strikes: 0, combosCompleted: 0 });
        setTimingRopeHud({
          cleanHits: 0,
          ropeBreaks: 0,
          stickDodges: 0,
          stickHits: 0,
          goldenCounters: 0,
          streak: 0,
          score: 0,
          ropeState: 'open',
          counterReady: false,
        });
        timingRopeCounterUntilRef.current = 0;
        setCobraHud({ hits: 0, slips: 0, streak: 0, phase: 'ready' });
        setDoubleEndHud({
          hits: 0,
          cleanSnaps: 0,
          slips: 0,
          streak: 0,
          bestStreak: 0,
          phase: 'ready',
        });
        setReactionHud((prev) => ({
          ...prev,
          phase: 'idle',
          burstsDone: 0,
          lastReactionMs: null,
          avgReactionMs: null,
        }));
        reactionStateRef.current.samples = [];
        setTacticsHud({ activeSignal: null, correct: 0, streak: 0, points: 0 });
        sparringMemoryRef.current = createSparringMemory(settingsRef.current.sparringArchetype);
        setCornerCoachAdvice(null);
        setSparringHud(makeInitialSparringHud(settingsRef.current.sparringArchetype, true));
        setHeadFootHud({ activeMove: null, successCount: 0, streak: 0, points: 0, resolved: false });
        setSessionRunning(true);
        audioEngine.playBell(1);
        audioEngine.speak('بداية الجولة الأولى! استعد!', 'Round one, fight!', settings.voiceCoachLang);
      };

      startWithOptionalPrep(beginRegularSession);
    }
  }, [
    section,
    prepCountdown,
    cancelPrepCountdown,
    sessionRunning,
    settings.roundSeconds,
    settings.voiceCoachLang,
    logCompletedSession,
    resetBagSensorStats,
    resetSessionAnalytics,
    startWithOptionalPrep,
    updateChallengeRecord,
  ]);

  const handleResetSession = useCallback(() => {
    audioEngine.unlock();
    audioEngine.stopSpeech();
    cancelPrepCountdown();
    setSessionRunning(false);
    setActiveCamp(null);
    setActiveProgramRun(null);
    setActiveChallenge(null);
    setShadowPaceDelta(null);
    setIsRestPhase(false);
    setCurrentRound(1);
    roundElapsedRef.current = 0;
    pyramidStepRef.current = 0;
    setPyramidStep(0);
    ironGuardCleanSecRef.current = 0;
    setIronGuardCleanSec(0);
    resetBagSensorStats();
    resetMicRound();
    setAudioCoachCount(0);
    setAudioCoachCueCode('');
    resetSessionAnalytics();
    setSecondsLeft(settings.roundSeconds);
    setActiveComboMoves([]);
    setActiveStepIndex(0);
    setLiveStats({
      strikes: 0,
      dodges: 0,
      hitsTaken: 0,
      guardDrops: 0,
      exactMatches: 0,
      bestReactionMs: null,
    });
    setMittsHud({ combosCompleted: 0, hits: 0, required: 0 });
    setHeavyBagHud({ switches: 0, strikes: 0, combosCompleted: 0 });
    setTimingRopeHud({
      cleanHits: 0,
      ropeBreaks: 0,
      stickDodges: 0,
      stickHits: 0,
      goldenCounters: 0,
      streak: 0,
      score: 0,
      ropeState: 'open',
      counterReady: false,
    });
    timingRopeCounterUntilRef.current = 0;
    setCobraHud({ hits: 0, slips: 0, streak: 0, phase: 'ready' });
    setDoubleEndHud({
      hits: 0,
      cleanSnaps: 0,
      slips: 0,
      streak: 0,
      bestStreak: 0,
      phase: 'ready',
    });
    setReactionHud({
      phase: 'idle',
      tone: 'green',
      promptAr: 'اضرب 1-2 الآن!',
      promptEn: 'STRIKE 1-2 NOW!',
      actionType: 'strike',
      burstsDone: 0,
      lastReactionMs: null,
      bestReactionMs: null,
      avgReactionMs: null,
    });
    reactionStateRef.current.samples = [];
    setTacticsHud({ activeSignal: null, correct: 0, streak: 0, points: 0 });
    sparringMemoryRef.current = createSparringMemory(settingsRef.current.sparringArchetype);
    shadowRangeCycleRef.current = 0;
    shadowActiveRangeRef.current = 'mid';
    setShadowActiveRange('mid');
    setCornerCoachAdvice(null);
    setSparringHud(makeInitialSparringHud(settingsRef.current.sparringArchetype, false));
    setHeadFootHud({ activeMove: null, successCount: 0, streak: 0, points: 0, resolved: false });
    sceneRef.current?.setSparringAction('idle');
    sceneRef.current?.setSparringRangeDepth(0);
    sceneRef.current?.setCobraReboundWarning(false);
    showFlash(settings.lang === 'ar' ? 'تمت إعادة الجولة' : 'Round Reset', 'neutral');
  }, [
    settings.roundSeconds,
    settings.lang,
    showFlash,
    resetBagSensorStats,
    resetSessionAnalytics,
    cancelPrepCountdown,
  ]);

  const handleOpenFighterCard = useCallback(() => {
    const radar =
      fighterProfile.lastRadar ??
      computeSessionRadar({
        durationSec: 120,
        strikes: Math.max(20, liveStats.strikes),
        dodges: liveStats.dodges,
        hitsTaken: liveStats.hitsTaken,
        bestReactionMs: fighterProfile.bestReactionMs,
        guardDrops: liveStats.guardDrops,
        exactMatches: liveStats.exactMatches,
      });
    setCardSummary((prev) => prev ?? { radar, xpEarned: 0, newBadges: [] });
    setFighterCardOpen(true);
  }, [fighterProfile, liveStats]);

  const handleToggleTvMode = useCallback(() => {
    setTvMode((prev) => {
      const next = !prev;
      if (next) {
        if (section === 'home' || section === 'studio' || section === 'extras') setSection('arena');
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

    const stepMs = Math.max(460, Math.round(760 / settings.tempoSpeed));
    labSequence.forEach((mv, idx) => {
      window.setTimeout(() => {
        setActiveStepIndex(idx);
        setActiveLabMove(mv);
        triggerFighterMove(mv, stepMs);
        audioEngine.playWhoosh();
        if (settingsRef.current.voiceCoachEnabled) {
          audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
        }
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

  // Unified Fight IQ Action Handler (supports all Defense, Footwork, Block, and Strike buttons)
  const handleFightIqAction = useCallback(
    (action: string) => {
      audioEngine.unlock();
      const s = settingsRef.current;
      const cue = fightIqActiveCueRef.current;
      if (!cue || cue.resolved) {
        if (!sessionRunningRef.current) {
          showFlash(
            s.lang === 'ar' ? 'اضغط «ابدأ» لتشغيل السيناريو' : 'Press Start to run scenario',
            'neutral'
          );
        }
        return;
      }

      const isStrikeAction =
        action === 'jab' ||
        action === 'cross' ||
        action === 'lead_hook' ||
        action === 'rear_hook' ||
        action === 'body_left' ||
        action === 'body_right';
      const matched =
        cue.allowedActions.includes(action) ||
        (isStrikeAction && cue.allowedActions.includes('strike'));

      cue.resolved = true;
      if (matched) {
        if (isStrikeAction) {
          sceneRef.current?.setSparringAction('hit_react');
          audioEngine.playMittPop();
          setLiveStats((prev) => ({ ...prev, strikes: prev.strikes + 1 }));
        } else {
          sceneRef.current?.setSparringAction('idle');
          audioEngine.playSuccessChime();
          setLiveStats((prev) => ({ ...prev, dodges: prev.dodges + 1 }));
        }
        setFightIqHud((prev) => ({
          ...prev,
          score: prev.score + 30 + prev.streak * 5,
          streak: prev.streak + 1,
          promptsDone: prev.promptsDone + 1,
          phase: 'success',
          feedbackAr: 'استجابة تكتيكية مثالية! +30',
          feedbackEn: 'Sharp Tactical Read! +30',
        }));
        showFlash(s.lang === 'ar' ? 'ذكاء قتالي! +30' : 'Fight IQ +30!', 'success');
      } else {
        audioEngine.playMissThud();
        setFightIqHud((prev) => ({
          ...prev,
          streak: 0,
          promptsDone: prev.promptsDone + 1,
          phase: 'miss',
          feedbackAr: 'حركة غير مطابقة للسيناريو!',
          feedbackEn: 'Action did not match scenario cue!',
        }));
        showFlash(s.lang === 'ar' ? 'اختر الرد الصحيح!' : 'Wrong Response!', 'danger');
      }
    },
    [showFlash]
  );

  // Technique Academy Live 0.5x Slow-Mo / 1.0x Normal 3D & Video Preview
  const handlePreviewAcademyMove = useCallback(
    (move: Exclude<MoveId, 'idle'>, speed: number) => {
      audioEngine.unlock();
      const s = settingsRef.current;
      const mv = BOXING_MOVES[move];
      sceneRef.current?.setSpeed(speed);
      const durationMs = Math.round(mv.durationMs / Math.max(0.35, speed));
      triggerFighterMove(move, durationMs);
      setActiveCueTitle(
        s.lang === 'ar'
          ? `${mv.code} · ${mv.nameAr} (${speed}x)`
          : `${mv.code} · ${mv.nameEn} (${speed}x)`
      );
      setActiveCueSub(s.lang === 'ar' ? mv.tipAr : mv.tipEn);
      audioEngine.playWhoosh();
      if (s.voiceCoachEnabled) {
        audioEngine.speakMove(move, s.voiceCoachLang);
      }
      window.setTimeout(() => {
        sceneRef.current?.setSpeed(settingsRef.current.tempoSpeed);
      }, durationMs + 160);
    },
    [triggerFighterMove]
  );

  // Legend Style Blueprints: Live multi-move 3D sequence preview + Style Activation + 4-Round Camp Launcher
  const legendPreviewTimersRef = useRef<number[]>([]);
  const clearLegendPreviewTimers = useCallback(() => {
    legendPreviewTimersRef.current.forEach((id) => clearTimeout(id));
    legendPreviewTimersRef.current = [];
  }, []);

  useEffect(() => () => clearLegendPreviewTimers(), [clearLegendPreviewTimers]);

  const handlePreviewLegendCombo = useCallback(
    (moves: Exclude<MoveId, 'idle'>[], title: string, speed: number) => {
      audioEngine.unlock();
      clearLegendPreviewTimers();
      const s = settingsRef.current;
      sceneRef.current?.setSpeed(speed);
      setActiveComboMoves(moves);
      setActiveCueTitle(`${title} (${speed}x)`);

      let elapsedMs = 0;
      moves.forEach((mv, idx) => {
        const def = BOXING_MOVES[mv];
        const stepMs = Math.max(280, Math.round(def.durationMs / Math.max(0.4, speed)));
        const tId = window.setTimeout(() => {
          setActiveStepIndex(idx);
          setActiveCueSub(
            s.lang === 'ar'
              ? `${def.code} · ${def.nameAr} (${def.nameEn})`
              : `${def.code} · ${def.nameEn}`
          );
          triggerFighterMove(mv, stepMs);
          audioEngine.playWhoosh();
          if (s.voiceCoachEnabled) {
            audioEngine.speakMove(mv, s.voiceCoachLang);
          }
        }, elapsedMs);
        legendPreviewTimersRef.current.push(tId);
        elapsedMs += stepMs + 110;
      });

      const restoreId = window.setTimeout(() => {
        sceneRef.current?.setSpeed(settingsRef.current.tempoSpeed);
      }, elapsedMs + 160);
      legendPreviewTimersRef.current.push(restoreId);
    },
    [clearLegendPreviewTimers, triggerFighterMove]
  );

  const handleApplyLegendStyle = useCallback(
    (blueprint: LegendBlueprint) => {
      updateSettings({
        fighterStyle: blueprint.id,
        sparringArchetype: blueprint.sparringArchetype,
        sparringRangeMode: blueprint.preferredRange,
        tempoSpeed: blueprint.recommendedTempo,
      });
      showFlash(
        settingsRef.current.lang === 'ar'
          ? `تم تفعيل أسلوب ${blueprint.nameAr}!`
          : `${blueprint.nameEn} Style Activated!`,
        'success'
      );
    },
    [updateSettings, showFlash]
  );

  const handleLaunchLegendBlueprint = useCallback(
    (blueprint: LegendBlueprint) => {
      clearLegendPreviewTimers();
      updateSettings({
        fighterStyle: blueprint.id,
        sparringArchetype: blueprint.sparringArchetype,
        sparringRangeMode: blueprint.preferredRange,
        tempoSpeed: blueprint.recommendedTempo,
      });
      handleStartCamp(blueprint.camp, null);
    },
    [clearLegendPreviewTimers, updateSettings, handleStartCamp]
  );

  const handleSpeedBagHit = useCallback(
    (side: 'left' | 'right') => {
      handleStrikeAction(side === 'left' ? 'jab' : 'cross', side, 'manual');
    },
    [handleStrikeAction]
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

  // --- Pro Suite (إضافات جديدة) Handlers ---
  const handleLaunchFormCheckSession = useCallback(() => {
    audioEngine.unlock();
    updateSettings({ guardAlertEnabled: true, formCheckAlertsEnabled: true });
    if (!cameraState.active) {
      startCamera();
    }
    setSection('arena');
    if (!sessionRunningRef.current) {
      setCurrentRound(1);
      setIsRestPhase(false);
      setSecondsLeft(settingsRef.current.roundSeconds);
      sessionStartRef.current = Date.now();
      setSessionRunning(true);
      audioEngine.playBell(1);
    }
  }, [cameraState.active, startCamera, updateSettings]);

  const handleStartFightNightBout = useCallback(
    (opp: FightNightOpponent) => {
      audioEngine.unlock();
      fightNightRoundScoresRef.current = [];
      setActiveFightNightBout(opp);
      setActiveCamp(null);
      setActiveChallenge(null);
      updateSettings({
        sparringArchetype: opp.archetype,
        sparringPace: opp.pace,
        totalRounds: opp.rounds,
        roundSeconds: opp.roundSeconds,
      });
      setSection('sparring');
      setCurrentRound(1);
      setIsRestPhase(false);
      setSecondsLeft(opp.roundSeconds);
      sessionStartRef.current = Date.now();
      resetSessionAnalytics();
      setSessionRunning(true);
      audioEngine.playBell(1);
      audioEngine.speak(
        `بداية النزال ضد ${opp.nameAr}!`,
        `Fight night begins against ${opp.nameEn}!`,
        settingsRef.current.voiceCoachLang
      );
    },
    [resetSessionAnalytics, updateSettings]
  );

  const handleToggleWeekDay = useCallback((dayIdx: number) => {
    setCompletedWeekDays((prev) => {
      const next = prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b);
      saveWeeklyPlanDone(next);
      return next;
    });
  }, []);

  const handleLaunchWeeklyDay = useCallback(
    (day: WeeklyPlanDay) => {
      audioEngine.unlock();
      setCompletedWeekDays((prev) => {
        if (prev.includes(day.dayIndex)) return prev;
        const next = [...prev, day.dayIndex].sort((a, b) => a - b);
        saveWeeklyPlanDone(next);
        return next;
      });
      updateSettings({
        totalRounds: day.recommendedRounds,
        roundSeconds: day.recommendedSec,
      });
      activateTrainingMode(day.mode);
      setCurrentRound(1);
      setIsRestPhase(false);
      setSecondsLeft(day.recommendedSec);
      sessionStartRef.current = Date.now();
      setSessionRunning(true);
      audioEngine.playBell(1);
    },
    [activateTrainingMode, updateSettings]
  );

  const handleApplyTimerPresetAndStart = useCallback(
    (totalRounds: number, roundSeconds: number, restSeconds: number, startNow: boolean) => {
      audioEngine.unlock();
      updateSettings({ totalRounds, roundSeconds, restSeconds });
      setSecondsLeft(roundSeconds);
      setCurrentRound(1);
      setIsRestPhase(false);
      if (startNow) {
        setSection('arena');
        sessionStartRef.current = Date.now();
        setSessionRunning(true);
        audioEngine.playBell(1);
      } else {
        showFlash(
          settingsRef.current.lang === 'ar'
            ? `تم ضبط الجولات: ${totalRounds} × ${Math.floor(roundSeconds / 60)}:${String(
                roundSeconds % 60
              ).padStart(2, '0')}`
            : `Timer Applied: ${totalRounds} × ${Math.floor(roundSeconds / 60)}:${String(
                roundSeconds % 60
              ).padStart(2, '0')}`,
          'success'
        );
      }
    },
    [showFlash, updateSettings]
  );

  const isWorkoutRoom =
    section === 'arena' ||
    section === 'interactive' ||
    section === 'combos' ||
    section === 'sparring' ||
    section === 'headfoot' ||
    section === 'drills';

  // Full-screen distraction-free mode whenever a round is running (or 5s prep countdown is active)
  const isImmersiveRound = (sessionRunning || prepCountdown !== null) && isWorkoutRoom && !tvMode;

  useEffect(() => {
    const raf = requestAnimationFrame(() => sceneRef.current?.handleResize());
    return () => cancelAnimationFrame(raf);
  }, [isImmersiveRound]);

  const activeRoundTotal = activeChallenge
    ? 1
    : activeFightNightBout
    ? activeFightNightBout.rounds
    : activeCamp
    ? activeCamp.rounds.length
    : settings.totalRounds;

  const handleSelectHome = useCallback(() => setSection('home'), []);
  const handleSelectWorkouts = useCallback(() => {
    if (!isWorkoutRoom) setSection('arena');
  }, [isWorkoutRoom]);
  const handleSelectCalendar = useCallback(() => {
    setExtrasSubTab('analytics');
    setSection('extras');
  }, []);
  const handleSelectMe = useCallback(() => {
    setExtrasSubTab('fightnight');
    setSection('extras');
  }, []);
  const handleSelectMore = useCallback(() => {
    setSection('studio');
  }, []);

  const workoutRoomTabs: { id: MainSection; labelAr: string; labelEn: string }[] = [
    { id: 'arena', labelAr: 'الحلبة', labelEn: 'Arena' },
    { id: 'interactive', labelAr: 'التفاعل والأكياس', labelEn: 'Bags & Props' },
    { id: 'combos', labelAr: 'الكومبو', labelEn: 'Combos' },
    { id: 'sparring', labelAr: 'اسبارنج', labelEn: 'Sparring' },
    { id: 'headfoot', labelAr: 'الرأس والقدمين', labelEn: 'Head & Foot' },
    { id: 'drills', labelAr: 'التدريبات والأكاديمية', labelEn: 'Drills & Academy' },
  ];

  const mobileTabs: {
    id: string;
    labelAr: string;
    labelEn: string;
    Icon: typeof Home;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'home',
      labelAr: 'الرئيسية',
      labelEn: 'Home',
      Icon: Home,
      active: section === 'home',
      onClick: handleSelectHome,
    },
    {
      id: 'workouts',
      labelAr: 'التدريبات',
      labelEn: 'Workouts',
      Icon: Flame,
      active: isWorkoutRoom,
      onClick: handleSelectWorkouts,
    },
    {
      id: 'calendar',
      labelAr: 'الجدول',
      labelEn: 'Calendar',
      Icon: Calendar,
      active: section === 'extras' && extrasSubTab === 'analytics',
      onClick: handleSelectCalendar,
    },
    {
      id: 'me',
      labelAr: 'ملفي',
      labelEn: 'Me',
      Icon: User,
      active:
        section === 'extras' && (extrasSubTab === 'fightnight' || extrasSubTab === 'formcheck'),
      onClick: handleSelectMe,
    },
    {
      id: 'more',
      labelAr: 'المزيد',
      labelEn: 'More',
      Icon: Menu,
      active:
        section === 'studio' ||
        (section === 'extras' &&
          (extrasSubTab === 'splitter' ||
            extrasSubTab === 'protimer' ||
            extrasSubTab === 'fightcamp')),
      onClick: handleSelectMore,
    },
  ];

  const tierMeta = getTierMeta(fighterProfile.tier);
  const liveSessionXp = sessionRunning
    ? Math.max(
        0,
        Math.round(
          liveStats.strikes * 1.4 +
            liveStats.dodges * 4 +
            sparringHud.playerBlocks * 2
        )
      )
    : 0;

  return (
    <div
      className={`h-[100dvh] w-screen overflow-hidden flex flex-col select-none ${
        tvMode || isImmersiveRound ? 'bg-black text-white' : 'bg-white text-[#0B0D11]'
      }`}
    >
      {!tvMode && !isImmersiveRound && (
        <TopBar
          lang={settings.lang}
          section={section}
          extrasSubTab={extrasSubTab}
          onSelectHome={handleSelectHome}
          onSelectWorkouts={handleSelectWorkouts}
          onSelectCalendar={handleSelectCalendar}
          onSelectMe={handleSelectMe}
          onSelectMore={handleSelectMore}
          sessionRunning={sessionRunning}
          onToggleSession={handleToggleSession}
          onResetSession={handleResetSession}
          onOpenGuide={() => setGuideOpen(true)}
          tvMode={tvMode}
          onToggleTvMode={handleToggleTvMode}
          xp={fighterProfile.xp}
          liveSessionXp={liveSessionXp}
          tierColor={tierMeta.color}
        />
      )}

      <main className="relative flex-1 flex flex-col overflow-hidden min-h-0">
        {/* Clean Editorial White Home Hub */}
        {section === 'home' && !tvMode && (
          <HomeHubView
            lang={settings.lang}
            settings={settings}
            profile={fighterProfile}
            career={career}
            completedWeekDaysCount={completedWeekDays.length}
            onboardingPrefs={onboardingPrefs}
            onSaveOnboarding={({ stance, level, goal }) => {
              const defaults = getLevelDefaults(level);
              const nextPrefs: OnboardingPreferences = {
                completed: true,
                level,
                goal,
                updatedAt: Date.now(),
              };
              setOnboardingPrefs(nextPrefs);
              saveOnboardingPrefs(nextPrefs);
              updateSettings({
                stance,
                tempoSpeed: defaults.speed,
                roundSeconds: defaults.roundSeconds,
              });
            }}
            onStartDailyWorkout={(workout) => {
              updateSettings({
                stance: workout.stance,
                tempoSpeed: workout.recommendedSpeed,
                roundSeconds: workout.roundSeconds,
              });
              handleStartCamp(workout.camp);
            }}
            onStartHeavyBag={() => {
              setInteractiveSubMode('heavybag');
              setSection('interactive');
            }}
            onStartSparring={() => setSection('sparring')}
            onStartShadowboxing={() => setSection('arena')}
            onOpenAllWorkouts={() => setSection('interactive')}
            onOpenCustomBuilder={() => setWorkoutBuilderOpen(true)}
            onOpenCalendarPlan={() => {
              setExtrasSubTab('analytics');
              setSection('extras');
            }}
            onOpenLearnAcademy={() => {
              setDrillsSubTab('academy');
              setSection('drills');
            }}
            onOpenFreestyleTimer={() => {
              setExtrasSubTab('protimer');
              setSection('extras');
            }}
            onOpenFightNight={() => {
              setExtrasSubTab('fightnight');
              setSection('extras');
            }}
            onOpenFormCheck={() => {
              setExtrasSubTab('formcheck');
              setSection('extras');
            }}
            onOpenVideoSplitter={() => {
              setExtrasSubTab('splitter');
              setSection('extras');
            }}
            onOpenVideoStudio={() => {
              setStudioSubTab('fighter');
              setSection('studio');
            }}
          />
        )}

        {/* Stage (WebGL 3D OR Custom Video Fighter) */}
        <div
          className={
            (section === 'home' || section === 'studio' || section === 'extras') && !tvMode
              ? 'hidden'
              : 'flex-1 flex flex-col relative min-h-0 overflow-hidden'
          }
        >
          {/* Dedicated Non-Overlapping Active-Round Top Bar (Hits + Timer + Instructions + Stop/Cancel — ZERO fighter obstruction!) */}
          {isImmersiveRound && (
            <ActiveRoundHeader
              lang={settings.lang}
              activeMode={activeMode}
              isRestPhase={isRestPhase}
              currentRound={currentRound}
              activeRoundTotal={activeRoundTotal}
              secondsLeft={secondsLeft}
              feedbackFlash={feedbackFlash}
              activeCueTitle={activeCueTitle}
              activeComboMoves={activeComboMoves}
              activeStepIndex={activeStepIndex}
              liveStats={liveStats}
              sparringHud={sparringHud}
              mittsHud={mittsHud}
              cobraHud={cobraHud}
              doubleEndHud={doubleEndHud}
              speedBagHud={speedBagHud}
              slipBagHud={slipBagHud}
              timingRopeHud={timingRopeHud}
              fightIqHud={fightIqHud}
              warmupHud={warmupHud}
              micCounter={micCounter}
              shadowRangeMastery={settings.shadowRangeMastery}
              shadowActiveRange={shadowActiveRange}
              metronomeEnabled={settings.metronomeEnabled}
              metronomeBeat={metronomeBeat}
              metronomeBeatsPerBar={settings.metronomeBeatsPerBar}
              effectiveMetronomeBpm={effectiveMetronomeBpm}
              isChampionshipFinisherActive={isChampionshipFinisherActive}
              championshipFinisherBoost={championshipFinisherBoost}
              onStop={handleToggleSession}
              onCancel={handleResetSession}
            />
          )}

          {/* Sleek Editorial White Underline Tab Strip inside Workout Room (hidden during active round!) */}
          {!tvMode && isWorkoutRoom && !isImmersiveRound && (
            <div className="shrink-0 bg-white border-b border-[#E5E7EB] px-3 sm:px-5 flex items-center gap-1 sm:gap-2 overflow-x-auto">
              {workoutRoomTabs.map((tab) => {
                const active = section === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSection(tab.id)}
                    className={`relative min-h-[42px] px-2.5 sm:px-3.5 py-2 text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'text-[#0B0D11]'
                        : 'text-[#64748B] hover:text-[#0B0D11]'
                    }`}
                  >
                    {settings.lang === 'ar' ? tab.labelAr : tab.labelEn}
                    {active && (
                      <span className="absolute bottom-0 inset-x-1.5 h-[2.5px] rounded-full bg-[#EF1F1F]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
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
            totalRounds={
              activeChallenge
                ? 1
                : activeFightNightBout
                ? activeFightNightBout.rounds
                : activeCamp
                ? activeCamp.rounds.length
                : settings.totalRounds
            }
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
            cobraHud={cobraHud}
            doubleEndHud={doubleEndHud}
            speedBagHud={speedBagHud}
            slipBagHud={slipBagHud}
            timingRopeHud={timingRopeHud}
            warmupHud={warmupHud}
            fightIqHud={fightIqHud}
            reactionHud={reactionHud}
            conditioningHud={conditioningHud}
            tacticsHud={tacticsHud}
            sparringHud={sparringHud}
            headFootHud={headFootHud}
            footworkCompassEnabled={settings.footworkCompassEnabled}
            cameraState={cameraState}
            onCalibrateCamera={calibrate}
            onStopCamera={stopCamera}
            customModelName={customModelName}
            audioOnlyMode={settings.audioOnlyMode}
            onExitAudioOnly={() => {
              setAudioPocketDim(false);
              updateSettings({ audioOnlyMode: false });
            }}
            audioCoachIntensity={audioCoachIntensity}
            onChangeAudioCoachIntensity={setAudioCoachIntensity}
            audioCoachFocus={audioCoachFocus}
            onChangeAudioCoachFocus={setAudioCoachFocus}
            audioCoachPipEnabled={audioCoachPipEnabled}
            onToggleAudioCoachPip={() => setAudioCoachPipEnabled((v) => !v)}
            audioCoachCueCode={audioCoachCueCode}
            audioCoachCount={audioCoachCount}
            audioPocketDim={audioPocketDim}
            onToggleAudioPocketDim={() => setAudioPocketDim((v) => !v)}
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
            videoMoveDurationMs={videoMoveDurationMs}
            videoSyncOffsetMs={settings.videoSyncOffsetMs ?? 0}
            videoPackName={activePack?.name ?? 'Video Fighter'}
            tempoSpeed={settings.tempoSpeed}
            shadowPaceDelta={settings.beatShadowEnabled ? shadowPaceDelta : null}
            activeCampLabel={
              activeCamp
                ? settings.lang === 'ar'
                  ? activeCamp.rounds[currentRound - 1]?.titleAr ?? activeCamp.nameAr
                  : activeCamp.rounds[currentRound - 1]?.titleEn ?? activeCamp.nameEn
                : null
            }
            activeChallengeLabel={
              activeChallenge === 'pyramid'
                ? settings.lang === 'ar'
                  ? `تحدي الهرم • مرحلة ${Math.max(1, pyramidStep)} / ${PYRAMID_LADDER.length}`
                  : `Pyramid Challenge • Step ${Math.max(1, pyramidStep)} / ${PYRAMID_LADDER.length}`
                : activeChallenge === 'burnout60'
                ? settings.lang === 'ar'
                  ? `تحدي 60ث • ${liveStats.strikes} لكمة (الرقم القياسي: ${challengeRecords.burnout60BestStrikes})`
                  : `60s Burnout • ${liveStats.strikes} strikes (PR: ${challengeRecords.burnout60BestStrikes})`
                : activeChallenge === 'ironguard'
                ? settings.lang === 'ar'
                  ? `الحارس الحديدي • صمود نظيف ${ironGuardCleanSec}ث`
                  : `Iron Guard • Clean Hold ${ironGuardCleanSec}s`
                : null
            }
            activeRestDrill={
              activeCamp
                ? settings.lang === 'ar'
                  ? activeCamp.rounds[currentRound - 1]?.restDrillAr ?? null
                  : activeCamp.rounds[currentRound - 1]?.restDrillEn ?? null
                : null
            }
            guardAlertActive={guardAlertActive}
            onToggleReplayRecord={() =>
              cameraState.isRecordingReplay ? stopReplayRecording() : startReplayRecording()
            }
            onOpenReplayModal={() => setReplayModalOpen(true)}
            prepCountdown={prepCountdown}
            onSkipPrepCountdown={triggerSkipPrepCountdown}
            cornerCoachAdvice={cornerCoachAdvice}
            cornerCoachLoading={cornerCoachLoading}
            immersiveActiveRound={isImmersiveRound}
          />

          {/* Calm Visual Breathing & Recovery Bar strictly BELOW Viewport during Rest Phase (0% Canvas Overlap) */}
          {!tvMode && isImmersiveRound && isRestPhase && (
            <RestBreathingBar
              lang={settings.lang}
              secondsLeft={secondsLeft}
              totalRestSeconds={settings.restSeconds}
              nextRoundNumber={Math.min(activeRoundTotal, currentRound + 1)}
              totalRounds={activeRoundTotal}
              nextRoundTitle={
                activeCamp
                  ? settings.lang === 'ar'
                    ? activeCamp.rounds[currentRound]?.titleAr ?? null
                    : activeCamp.rounds[currentRound]?.titleEn ?? null
                  : null
              }
              activeRestDrill={
                activeCamp
                  ? settings.lang === 'ar'
                    ? activeCamp.rounds[currentRound - 1]?.restDrillAr ?? null
                    : activeCamp.rounds[currentRound - 1]?.restDrillEn ?? null
                  : null
              }
              cornerCoachAdvice={cornerCoachAdvice}
              onSkipRest={() => {
                if (!sessionRunning || !isRestPhase) return;
                audioEngine.playBell(1);
                setIsRestPhase(false);
                const nextRoundNum = currentRound + 1;
                setCurrentRound(nextRoundNum);
                roundElapsedRef.current = 0;

                const nextCampRound = activeCamp?.rounds[nextRoundNum - 1];
                if (nextCampRound) {
                  activateTrainingMode(nextCampRound.mode, nextCampRound.heavyBagPhase);
                  setSecondsLeft(nextCampRound.durationSec);
                  audioEngine.speak(
                    `${nextCampRound.titleAr}! ابدأ!`,
                    `${nextCampRound.titleEn}! Fight!`,
                    settingsRef.current.voiceCoachLang
                  );
                } else {
                  setSecondsLeft(settings.roundSeconds);
                  audioEngine.speak(
                    `بداية الجولة ${nextRoundNum}!`,
                    `Round ${nextRoundNum}, fight!`,
                    settingsRef.current.voiceCoachLang
                  );
                }
              }}
            />
          )}

          {/* Unobtrusive Solid-Black Bottom Action Strip BELOW Viewport during Active Timing Rope Round (0% Canvas Overlap) */}
          {!tvMode && isImmersiveRound && !isRestPhase && activeMode === 'timingrope' && (
            <div className="shrink-0 bg-[#050608] border-t border-white/[0.1] px-2.5 py-2 grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={() => handleDodgeAction('slip_left')}
                className="min-h-[44px] rounded-lg bg-[#141923] active:bg-[#1E293B] border border-white/10 text-xs font-bold text-[#38BDF8] cursor-pointer"
              >
                {settings.lang === 'ar' ? 'يسار' : 'Slip L'}
              </button>
              <button
                type="button"
                onClick={() => handleDodgeAction('roll_left')}
                className="min-h-[44px] rounded-lg bg-[#141923] active:bg-[#1E293B] border border-white/10 text-xs font-bold text-[#F59E0B] cursor-pointer"
              >
                {settings.lang === 'ar' ? 'دحرجة' : 'Roll'}
              </button>
              <button
                type="button"
                onClick={() => handleStrikeAction('cross')}
                className={`min-h-[44px] rounded-lg border text-xs font-black transition-colors cursor-pointer ${
                  timingRopeHud.ropeState === 'open'
                    ? timingRopeHud.counterReady
                      ? 'bg-[#F59E0B] border-[#FDE68A] text-black'
                      : 'bg-[#10B981] border-[#6EE7B7] text-black'
                    : 'bg-[#7F1D1D]/80 border-[#EF4444] text-white'
                }`}
              >
                {timingRopeHud.ropeState === 'open'
                  ? timingRopeHud.counterReady
                    ? settings.lang === 'ar'
                      ? 'رد الآن!'
                      : 'COUNTER!'
                    : settings.lang === 'ar'
                    ? 'الكم!'
                    : 'PUNCH!'
                  : settings.lang === 'ar'
                  ? 'حبل!'
                  : 'ROPE!'}
              </button>
              <button
                type="button"
                onClick={() => handleDodgeAction('slip_right')}
                className="min-h-[44px] rounded-lg bg-[#141923] active:bg-[#1E293B] border border-white/10 text-xs font-bold text-[#38BDF8] cursor-pointer"
              >
                {settings.lang === 'ar' ? 'يمين' : 'Slip R'}
              </button>
              <button
                type="button"
                onClick={() => handleDodgeAction('pull_back')}
                className="min-h-[44px] rounded-lg bg-[#141923] active:bg-[#1E293B] border border-white/10 text-xs font-bold text-[#10B981] cursor-pointer"
              >
                {settings.lang === 'ar' ? 'سحب' : 'Pull'}
              </button>
            </div>
          )}

          {!tvMode && !isImmersiveRound && (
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
              cameraSensitivity={cameraState.sensitivity}
              cameraCaptureSpeed={cameraState.captureSpeed}
              cameraPunchEngine={cameraState.punchEngine}
              onChangeCameraSensitivity={setSensitivity}
              onChangeCameraCaptureSpeed={setCaptureSpeed}
              onChangeCameraPunchEngine={setPunchEngine}
              onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
              onCalibrateCamera={calibrate}
              drillRepsDone={drillRepsDone}
              onResetDrillReps={() => setDrillRepsDone(0)}
              labSequence={labSequence}
              labName={labName}
              onChangeLabName={setLabName}
              onAddLabMove={(mv) => {
                audioEngine.unlock();
                setLabSequence((prev) => [...prev, mv]);
                setActiveLabMove(mv);
                triggerFighterMove(mv);
                if (settingsRef.current.voiceCoachEnabled) {
                  audioEngine.speakMove(mv, settingsRef.current.voiceCoachLang);
                }
              }}
              onClearLab={() => setLabSequence([])}
              onPopLabMove={() => setLabSequence((prev) => prev.slice(0, -1))}
              onPlayLabCombo={handlePlayLabCombo}
              onSaveLabCombo={handleSaveLabCombo}
              activeLabMove={activeLabMove}
              onOpenPrograms={() => setProgramsOpen(true)}
              resumeProgram={resumeProgram}
              onLaunchProgramDay={handleLaunchProgramDay}
              onOpenCamps={() => setCampsOpen(true)}
              onOpenFighterCard={handleOpenFighterCard}
              onOpenWorkoutBuilder={() => setWorkoutBuilderOpen(true)}
              onOpenChallenges={() => setChallengesOpen(true)}
              conditioningActive={conditioningActive}
              onToggleConditioning={() => setConditioningActive((c) => !c)}
              conditioningPreset={conditioningPreset}
              onSelectConditioningPreset={setConditioningPreset}
              reactionHud={reactionHud}
              bagSensor={bagSensor}
              onToggleBagSensor={() => (bagSensor.active ? stopBagSensor() : startBagSensor())}
              micCounter={micCounter}
              onToggleMicCounter={() => (micCounter.active ? stopMicCounter() : startMicCounter())}
              onChangeMicSensitivity={setMicSensitivity}
              onChangeMicGoal={setMicRoundGoal}
              onCalibrateMic={calibrateMicNoise}
              onResetMicStats={resetMicStats}
              drillsSubTab={drillsSubTab}
              onSelectDrillsSubTab={setDrillsSubTab}
              warmupRoutineId={warmupRoutineId}
              onSelectWarmupRoutine={setWarmupRoutineId}
              fightIqScenarioId={fightIqScenarioId}
              onSelectFightIqScenario={setFightIqScenarioId}
              onTriggerFightIqAction={handleFightIqAction}
              onPreviewAcademyMove={handlePreviewAcademyMove}
              onPreviewLegendCombo={handlePreviewLegendCombo}
              onLaunchLegendBlueprint={handleLaunchLegendBlueprint}
              onApplyLegendStyle={handleApplyLegendStyle}
              sessionRunning={sessionRunning}
              onStartSession={() => {
                if (!sessionRunning) handleToggleSession();
              }}
            />
          )}
        </div>

        {/* Studio & Settings Panel — Crisp White Editorial Canvas matching HomeHubView */}
        {section === 'studio' && !tvMode && (
          <div className="flex-1 overflow-y-auto bg-white text-[#0B0D11] px-4 sm:px-6 md:px-10 py-6">
            <div className="max-w-5xl mx-auto space-y-6">
              {/* More / Studio Hub Header & Clean Segmented Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setStudioSubTab('fighter')}
                    className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                      studioSubTab === 'fighter'
                        ? 'bg-[#0B0D11] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0B0D11]'
                    }`}
                  >
                    <Activity className="w-4 h-4 text-[#EF1F1F]" />
                    <span>
                      {settings.lang === 'ar' ? 'استوديو الملاكم' : 'Fighter Studio'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioSubTab('settings')}
                    className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                      studioSubTab === 'settings'
                        ? 'bg-[#0B0D11] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0B0D11]'
                    }`}
                  >
                    <Sliders className="w-4 h-4 text-[#EF1F1F]" />
                    <span>
                      {settings.lang === 'ar' ? 'الإعدادات والسجل' : 'Settings & Log'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExtrasSubTab('splitter');
                      setSection('extras');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[#EF1F1F]" />
                    <span>{settings.lang === 'ar' ? 'مقسّم الفيديو' : 'Video Splitter'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExtrasSubTab('protimer');
                      setSection('extras');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>{settings.lang === 'ar' ? 'الجرس والتنفس' : 'Bell & Breath'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExtrasSubTab('fightcamp');
                      setSection('extras');
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#059669]" />
                    <span>{settings.lang === 'ar' ? 'أدوات المعسكر' : 'Fight Camp'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>{settings.lang === 'ar' ? 'الدليل' : 'Guide'}</span>
                  </button>
                </div>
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
                  onUpdateClipTrim={handleUpdateMoveClipTrim}
                  videoSyncOffsetMs={settings.videoSyncOffsetMs ?? 0}
                  onChangeVideoSyncOffset={(ms) => updateSettings({ videoSyncOffsetMs: ms })}
                  onExportPack={handleExportPack}
                  onImportPack={handleImportPack}
                  packTransferStatus={packTransferStatus}
                  customModelName={customModelName}
                  onUploadModel={handleUploadModel}
                  onResetModel={handleResetModel}
                  modelStatus={modelStatus}
                />
              ) : (
                <ProfileSetupPanel
                  settings={settings}
                  onUpdateSettings={updateSettings}
                  profile={fighterProfile}
                  onOpenFighterCard={handleOpenFighterCard}
                  history={history}
                  onSelectSessionReport={(rec) => setReportRecord(rec)}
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
                  onBackupRestored={() => {
                    const nextSettings = loadJson(SETTINGS_KEY, DEFAULT_SETTINGS);
                    setSettings(nextSettings);
                    setCustomCombos(loadArray<ComboDefinition>(CUSTOM_COMBOS_KEY));
                    setHistory(loadArray<SessionRecord>(HISTORY_KEY));
                    setFighterProfile(loadFighterProfile());
                    setChallengeRecords(loadJson(CHALLENGE_RECORDS_KEY, DEFAULT_CHALLENGE_RECORDS));
                    setProgramProgress(loadProgramProgress());
                    setCareer(loadFightNightCareer());
                    setCompletedWeekDays(loadWeeklyPlanDone());
                    setOnboardingPrefs(loadOnboardingPrefs());
                    setCampRefreshNonce((n) => n + 1);
                    setSecondsLeft(nextSettings.roundSeconds);
                  }}
                />
              )}
            </div>
          </div>
        )}
        {/* Pro Suite (إضافات جديدة) Panel */}
        {section === 'extras' && !tvMode && (
          <ExtrasHubPanel
            lang={settings.lang}
            activeSubTab={extrasSubTab}
            onSelectSubTab={setExtrasSubTab}
            settings={settings}
            onUpdateSettings={updateSettings}
            cameraState={cameraState}
            onToggleCamera={() => (cameraState.active ? stopCamera() : startCamera())}
            formFaults={formFaults}
            onClearFormFaults={() => setFormFaults([])}
            liveGuardDrops={liveStats.guardDrops}
            liveStrikes={liveStats.strikes}
            liveDodges={liveStats.dodges}
            onLaunchFormCheckSession={handleLaunchFormCheckSession}
            career={career}
            activeBoutOpponent={activeFightNightBout}
            onStartFightNightBout={handleStartFightNightBout}
            onResetCareer={() => {
              setCareer(DEFAULT_CAREER_RECORD);
              saveFightNightCareer(DEFAULT_CAREER_RECORD);
            }}
            packs={fighterPacks}
            activePackId={activePack?.id ?? null}
            onSelectPack={(packId) => updateSettings({ activeVideoPackId: packId })}
            onSaveSplitSegments={handleSaveSplitSegments}
            history={history}
            completedWeekDays={completedWeekDays}
            onToggleWeekDay={handleToggleWeekDay}
            onLaunchWeeklyDay={handleLaunchWeeklyDay}
            onApplyTimerPresetAndStart={handleApplyTimerPresetAndStart}
            hasReplayClip={cameraState.hasReplayClip}
            onOpenReplayModal={() => {
              if (customSlowMoUrl) {
                URL.revokeObjectURL(customSlowMoUrl);
                setCustomSlowMoUrl(null);
              }
              setReplayModalOpen(true);
            }}
            onOpenCustomSlowMoFile={(file) => {
              if (customSlowMoUrl) {
                URL.revokeObjectURL(customSlowMoUrl);
              }
              const url = URL.createObjectURL(file);
              setCustomSlowMoUrl(url);
              setReplayModalOpen(true);
            }}
            campRefreshNonce={campRefreshNonce}
          />
        )}
      </main>

      {/* Mobile Clean 5-Tab Jet-Black Bottom Navigation Bar (hidden during active round!) */}
      {!tvMode && !isImmersiveRound && (
        <nav
          aria-label={settings.lang === 'ar' ? 'شريط التنقل السفلي' : 'Mobile Navigation'}
          className="lg:hidden shrink-0 h-16 bg-black border-t border-white/[0.08] grid grid-cols-5 px-1 z-40"
        >
          {mobileTabs.map(({ id, labelAr, labelEn, Icon, active, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#EF1F1F]' : 'text-white/75 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
              <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                {settings.lang === 'ar' ? labelAr : labelEn}
              </span>
            </button>
          ))}
        </nav>
      )}

      <GuideModal lang={settings.lang} open={guideOpen} onClose={() => setGuideOpen(false)} />
      <ProgramsModal
        open={programsOpen}
        lang={settings.lang}
        progress={programProgress}
        onLaunchProgramDay={handleLaunchProgramDay}
        onClose={() => setProgramsOpen(false)}
      />
      <PostWorkoutReportModal
        open={reportRecord !== null}
        lang={settings.lang}
        record={reportRecord}
        weightKg={settings.weightKg}
        recentAvgStrikes={
          history.length > 0
            ? Math.round(
                history.slice(0, 6).reduce((acc, item) => acc + item.strikes, 0) /
                  Math.min(6, history.length)
              )
            : 0
        }
        onOpenFighterCard={handleOpenFighterCard}
        onClose={() => setReportRecord(null)}
      />
      <CampsModal
        open={campsOpen}
        lang={settings.lang}
        activeCampId={activeCamp?.id ?? null}
        onStartCamp={handleStartCamp}
        onClose={() => setCampsOpen(false)}
      />
      <WorkoutBuilderModal
        open={workoutBuilderOpen}
        lang={settings.lang}
        stance={settings.stance}
        onLaunchCamp={handleStartCamp}
        onClose={() => setWorkoutBuilderOpen(false)}
      />
      <ChallengesModal
        open={challengesOpen}
        lang={settings.lang}
        records={challengeRecords}
        activeChallenge={activeChallenge}
        onStartChallenge={handleStartChallenge}
        onClose={() => setChallengesOpen(false)}
      />
      {cardSummary && (
        <FighterCardModal
          open={fighterCardOpen}
          lang={settings.lang}
          profile={fighterProfile}
          radar={cardSummary.radar}
          xpEarned={cardSummary.xpEarned}
          newBadges={cardSummary.newBadges}
          onClose={() => setFighterCardOpen(false)}
        />
      )}
      <ReplayModal
        open={replayModalOpen}
        lang={settings.lang}
        replayUrl={customSlowMoUrl ?? replayUrl}
        onClose={() => {
          setReplayModalOpen(false);
          if (customSlowMoUrl) {
            URL.revokeObjectURL(customSlowMoUrl);
            setCustomSlowMoUrl(null);
          }
        }}
        onDelete={
          customSlowMoUrl
            ? () => {
                URL.revokeObjectURL(customSlowMoUrl);
                setCustomSlowMoUrl(null);
              }
            : clearReplayClip
        }
      />
      <OfflineBanner lang={settings.lang} hidden={tvMode || isImmersiveRound} />
    </div>
  );
}

export default App;
