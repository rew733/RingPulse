export type Lang = 'ar' | 'en';

export type VoiceCoachLang = 'ar' | 'en' | 'both';

export type MainSection =
  | 'home'
  | 'arena'
  | 'interactive'
  | 'combos'
  | 'sparring'
  | 'headfoot'
  | 'drills'
  | 'extras'
  | 'studio';

export type InteractiveSubMode =
  | 'mitts'
  | 'heavybag'
  | 'cobra'
  | 'doubleend'
  | 'speedbag'
  | 'slipbag'
  | 'sticks'
  | 'timingrope'
  | 'counter'
  | 'tactics'
  | 'reaction';

export type DrillsSubTab = 'warmup' | 'fightiq' | 'legends' | 'academy';

export type ExtrasSubTab = 'formcheck' | 'fightnight' | 'splitter' | 'analytics' | 'protimer' | 'fightcamp';

export type StudioSubTab = 'fighter' | 'settings';

export type TrainingMode =
  | 'shadow'
  | 'mitts'
  | 'heavybag'
  | 'cobra'
  | 'doubleend'
  | 'speedbag'
  | 'slipbag'
  | 'sticks'
  | 'timingrope'
  | 'counter'
  | 'tactics'
  | 'reaction'
  | 'conditioning'
  | 'combos'
  | 'sparring'
  | 'headfoot'
  | 'warmup'
  | 'fightiq';

export type Stance = 'orthodox' | 'southpaw';

export type BoxerSkin = 'athletic' | 'holo';

export type FighterSource = '3d' | 'video' | 'custom3d';

export type ArenaTheme = 'championship' | 'darkgym' | 'sunrise';

export type CameraPreset = 'front' | 'corner' | 'pov' | 'side' | 'sparring_pov';

export type HeavyBagPhase = 'power' | 'speed' | 'volume' | 'burnout';

export type HeadFootFocus = 'both' | 'head' | 'foot';

export type MoveCategory = 'punch' | 'body' | 'defense' | 'footwork';

export type MoveId =
  | 'idle'
  | 'jab'
  | 'cross'
  | 'lead_hook'
  | 'rear_hook'
  | 'lead_uppercut'
  | 'rear_uppercut'
  | 'body_left'
  | 'body_right'
  | 'slip_left'
  | 'slip_right'
  | 'roll_left'
  | 'roll_right'
  | 'pull_back'
  | 'step_in'
  | 'step_back'
  | 'pivot_left'
  | 'pivot_right';

export interface BoxingMove {
  id: Exclude<MoveId, 'idle'>;
  code: string;
  nameAr: string;
  nameEn: string;
  category: MoveCategory;
  durationMs: number;
  tipAr: string;
  tipEn: string;
  keyHint?: string;
}

export interface ComboDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  level: 'beginner' | 'intermediate' | 'pro';
  moves: Exclude<MoveId, 'idle'>[];
  isCustom?: boolean;
}

/** Realistic coach sparring stick strike trajectories */
export type StickAttackType = 'jab' | 'cross' | 'lead_hook' | 'rear_hook' | 'uppercut';

export type StickSpeedPreset = 'slow' | 'medium' | 'fast';

export type TimingRopeSpeed = 'slow' | 'medium' | 'fast' | 'pro';

export interface TimingRopeHudState {
  cleanHits: number;
  ropeBreaks: number;
  stickDodges: number;
  stickHits: number;
  goldenCounters: number;
  streak: number;
  score: number;
  ropeState: 'open' | 'blocked' | 'broken';
  counterReady: boolean;
}

/** Tactics Feint & Decision visual color signals */
export type TacticsSignalType = 'green_left' | 'green_right' | 'red_evade' | 'yellow_back';

export type MittColorTone = 'default' | 'green' | 'red' | 'yellow';

export interface ActiveStickAttack {
  type: StickAttackType;
  requiredDodge: 'slip_right' | 'slip_left' | 'roll_left' | 'pull_back';
  progress: number;
  resolved: 'pending' | 'dodged' | 'hit';
  counterMove?: Exclude<MoveId, 'idle'>;
  counterWindowOpen?: boolean;
  spawnedAt: number;
}

export interface FighterPack {
  id: string;
  name: string;
  createdAt: number;
}

export interface MoveVideoClipInfo {
  moveId: MoveId;
  url: string;
  fileName: string;
  mimeType?: string;
  isAnimatedImage?: boolean;
  trimStartSec?: number;
  trimEndSec?: number;
  updatedAt: number;
}

export type SparringArchetype = 'outboxer' | 'pressure' | 'counter';

export type SparringPace = 'tactical' | 'realistic' | 'intense';

export type SparringRange = 'long' | 'mid' | 'close';

export type RangeMasteryMode = 'auto' | SparringRange;

export type RangeMatchQuality = 'optimal' | 'viable' | 'smothered' | 'out_of_reach';

export type SparringVisualAction =
  | 'idle'
  | 'shell_guard'
  | 'telegraph_left'
  | 'telegraph_right'
  | 'feint'
  | 'block'
  | 'slip_left'
  | 'slip_right'
  | 'roll_left'
  | 'step_back'
  | 'pivot_left'
  | 'pivot_right'
  | 'circle_left'
  | 'circle_right'
  | 'counter_open'
  | 'hit_react'
  | 'stunned';

export interface SparringCornerAdvice {
  source: 'gemini' | 'offline_local';
  roundCompleted: number;
  adviceAr: string;
  adviceEn: string;
  drillFocusAr: string;
  drillFocusEn: string;
  aiAdjustmentAr: string;
  aiAdjustmentEn: string;
  nextAggressionDelta: number;
}

export interface AiSessionAnalysis {
  source: 'gemini' | 'offline_local';
  headlineAr: string;
  headlineEn: string;
  strengthAr: string;
  strengthEn: string;
  fixAr: string;
  fixEn: string;
  nextDrillAr: string;
  nextDrillEn: string;
}

export interface SparringHudState {
  playerHp: number;
  opponentHp: number;
  score: number;
  playerHits: number;
  oppHits: number;
  playerBlocks: number;
  oppBlocks: number;
  comboChain: number;
  playerRoundScore: number;
  oppRoundScore: number;
  archetype: SparringArchetype;
  range: SparringRange;
  rangeAccuracy: number;
  rangeOptimalHits: number;
  rangeTotalStrikes: number;
  lastRangeQuality: RangeMatchQuality | null;
  phase:
    | 'idle'
    | 'guard'
    | 'shell_guard'
    | 'footwork'
    | 'telegraph'
    | 'feint'
    | 'counter_window'
    | 'stunned'
    | 'opp_block'
    | 'opp_evade';
  adaptNoteAr: string;
  adaptNoteEn: string;
  statusAr: string;
  statusEn: string;
}

export interface SpeedBagHudState {
  hits: number;
  streak: number;
  bestStreak: number;
  bpm: number;
  rhythmQuality: 'perfect' | 'good' | 'ready';
}

export interface SlipBagHudState {
  slips: number;
  counters: number;
  streak: number;
  swingSide: 'left' | 'right' | 'center';
}

export type DoubleEndTension = 'loose' | 'standard' | 'tight';

export interface DoubleEndBagHudState {
  hits: number;
  cleanSnaps: number;
  slips: number;
  streak: number;
  bestStreak: number;
  phase: 'ready' | 'rebound' | 'sweetspot';
}

export type WarmupRoutineId = 'prefight' | 'jumprope' | 'cooldown';

export interface WarmupHudState {
  routineId: WarmupRoutineId;
  stepIndex: number;
  totalSteps: number;
  titleAr: string;
  titleEn: string;
  cueAr: string;
  cueEn: string;
  bpm: number;
  stepTimeLeft: number;
  stepDuration: number;
}

export type FightIqScenarioId =
  | 'corner_escape'
  | 'last_30s'
  | 'ring_cut'
  | 'shell_defense'
  | 'if_then';

export interface FightIqHudState {
  scenarioId: FightIqScenarioId;
  score: number;
  streak: number;
  promptsDone: number;
  promptAr: string;
  promptEn: string;
  expectedKind: 'dodge' | 'strike' | 'block' | 'footwork' | 'any';
  expectedActionLabelAr: string;
  expectedActionLabelEn: string;
  phase: 'idle' | 'cue' | 'success' | 'miss';
  feedbackAr: string;
  feedbackEn: string;
}

export interface HeadFootHudState {
  activeMove: Exclude<MoveId, 'idle'> | null;
  successCount: number;
  streak: number;
  points: number;
  resolved: boolean;
}

export interface TacticsHudState {
  activeSignal: TacticsSignalType | null;
  correct: number;
  streak: number;
  points: number;
}

export interface HeavyBagHudState {
  switches: number;
  strikes: number;
  combosCompleted: number;
}

export interface MittsHudState {
  combosCompleted: number;
  hits: number;
  required: number;
}

export interface CobraHudState {
  hits: number;
  slips: number;
  streak: number;
  phase: 'ready' | 'rebound' | 'counter';
}

export type ReactionCueTone = 'green' | 'red' | 'blue' | 'amber';

export interface ReactionHudState {
  phase: 'idle' | 'waiting' | 'burst';
  tone: ReactionCueTone;
  promptAr: string;
  promptEn: string;
  actionType: 'strike' | 'dodge';
  burstsDone: number;
  lastReactionMs: number | null;
  bestReactionMs: number | null;
  avgReactionMs: number | null;
}

export type ConditioningPreset = 'jumprope' | 'tabata' | 'cooldown';

export interface ConditioningHudState {
  preset: ConditioningPreset;
  exerciseAr: string;
  exerciseEn: string;
  subCueAr: string;
  subCueEn: string;
  isWork: boolean;
  intervalLeft: number;
  intervalTotal: number;
  stepIndex: number;
  totalSteps: number;
  caloriesKcal: number;
}

export type ChallengeId = 'pyramid' | 'burnout60' | 'ironguard';

export interface ChallengeRecords {
  pyramidBestStep: number;
  burnout60BestStrikes: number;
  ironGuardBestSec: number;
}

export type FootworkDirection =
  | 'center'
  | 'step_in'
  | 'step_back'
  | 'pivot_left'
  | 'pivot_right'
  | 'slip_left'
  | 'slip_right'
  | 'roll_left';

export interface PunchBreakdown {
  jab: number;
  cross: number;
  hook: number;
  uppercut: number;
  body: number;
}

export interface SessionRecord {
  id: string;
  dateIso: string;
  mode: TrainingMode;
  durationSec: number;
  strikes: number;
  dodges: number;
  hitsTaken: number;
  bestReactionMs: number | null;
  accuracy: number;
  guardDrops?: number;
  exactMatches?: number;
  xpEarned?: number;
  radar?: FighterRadarMetrics;
  punchBreakdown?: PunchBreakdown;
  roundStrikes?: number[];
  caloriesKcal?: number;
  scoreOutOf10?: number;
  coachTipAr?: string;
  coachTipEn?: string;
  programTitleAr?: string;
  programTitleEn?: string;
  programDayNumber?: number;
}

export interface ProgramDaySpec {
  day: number;
  titleAr: string;
  titleEn: string;
  focusAr: string;
  focusEn: string;
  estimatedMin: number;
  rounds: CampRoundSpec[];
}

export interface TrainingProgram {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  level: 'beginner' | 'intermediate' | 'pro';
  totalDays: number;
  accentHex: string;
  days: ProgramDaySpec[];
}

export type ProgramProgressMap = Record<string, number[]>;

export interface ActiveProgramRun {
  programId: string;
  dayNumber: number;
  programTitleAr: string;
  programTitleEn: string;
  dayTitleAr: string;
  dayTitleEn: string;
}

export type StickAudioMode = 'dodge' | 'strike' | 'silent';

export type ShadowVoiceStyle = 'each_move' | 'combo_first';

export type VoiceCalloutFormat = 'names' | 'numbers';

export type PunchClass = 'straight' | 'hook' | 'uppercut';

export type FighterStyleId = 'balanced' | 'tyson' | 'mayweather' | 'lomachenko' | 'canelo';

export type FighterTier = 'amateur' | 'contender' | 'pro' | 'champion' | 'legend';

export interface FighterRadarMetrics {
  speed: number;
  reflex: number;
  guard: number;
  volume: number;
  defense: number;
  timing: number;
  overall: number;
}

export interface FighterProfile {
  xp: number;
  tier: FighterTier;
  dailyStreak: number;
  lastTrainedDate: string | null;
  totalSessions: number;
  bestRoundStrikes: number;
  bestRoundPace: number; // strikes per minute
  bestReactionMs: number | null;
  badges: string[];
  lastRadar: FighterRadarMetrics | null;
}

export interface CampRoundSpec {
  mode: TrainingMode;
  titleAr: string;
  titleEn: string;
  durationSec: number;
  restDrillAr: string;
  restDrillEn: string;
  heavyBagPhase?: HeavyBagPhase;
}

export interface StructuredCamp {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  level: 'beginner' | 'intermediate' | 'pro';
  rounds: CampRoundSpec[];
}

export interface TrainingSettings {
  lang: Lang;
  stance: Stance;
  skin: BoxerSkin;
  fighterSource: FighterSource;
  activeVideoPackId: string | null;
  arena: ArenaTheme;
  cameraPreset: CameraPreset;
  roundSeconds: number;
  restSeconds: number;
  totalRounds: number;
  tempoSpeed: number;
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  voiceCoachLang: VoiceCoachLang;
  voiceCalloutFormat: VoiceCalloutFormat;
  shadowVoiceStyle: ShadowVoiceStyle;
  fighterStyle: FighterStyleId;
  beatShadowEnabled: boolean;
  guardAlertEnabled: boolean;
  audioOnlyMode: boolean;
  mirrorView: boolean;
  mittRepeatMode: 'varied' | 'repeat';
  stickSpeed: StickSpeedPreset;
  stickAudioMode: StickAudioMode;
  stickComboMode: boolean;
  timingRopeSpeed: TimingRopeSpeed;
  doubleEndTension: DoubleEndTension;
  heavyBagSwitchSec: 0 | 20 | 30 | 45 | 60;
  drillEnabled: boolean;
  drillTargetReps: number;
  metronomeEnabled: boolean;
  metronomeBpm: number;
  metronomeBeatsPerBar: 2 | 3 | 4;
  calloutFilterEnabled: boolean;
  calloutAllowedMoves: Exclude<MoveId, 'idle'>[];
  breathCueEnabled: boolean;
  footworkCompassEnabled: boolean;
  weightKg: number;
  sparringArchetype: SparringArchetype;
  sparringPace: SparringPace;
  sparringRangeMode: RangeMasteryMode;
  shadowRangeMastery: boolean;
  sparringVoiceHint: boolean;
  videoSyncOffsetMs: number;
  tenSecondClapperEnabled: boolean;
  formCheckAlertsEnabled: boolean;
  championshipFinisherEnabled: boolean;
  championshipFinisherBoost: 15 | 25 | 35;
}

export type FormFaultType = 'guard_drop' | 'repeat_punch' | 'no_head_movement';

export interface FormFaultEvent {
  id: string;
  type: FormFaultType;
  timestamp: number;
  titleAr: string;
  titleEn: string;
  fixAr: string;
  fixEn: string;
}

export interface FightNightOpponent {
  id: string;
  nameAr: string;
  nameEn: string;
  nicknameAr: string;
  nicknameEn: string;
  styleAr: string;
  styleEn: string;
  stance: Stance;
  archetype: SparringArchetype;
  pace: SparringPace;
  rounds: number;
  roundSeconds: number;
  difficulty: 1 | 2 | 3 | 4;
  heightLabelAr: string;
  heightLabelEn: string;
  weaknessAr: string;
  weaknessEn: string;
  accentHex: string;
}

export interface FightNightBoutResult {
  id: string;
  dateIso: string;
  opponentId: string;
  opponentNameAr: string;
  opponentNameEn: string;
  outcome: 'win' | 'loss' | 'draw';
  methodAr: string;
  methodEn: string;
  playerTotal: number;
  oppTotal: number;
  roundScores: { round: number; player: number; opp: number }[];
  playerHits: number;
  oppHits: number;
}

export interface FightNightCareerRecord {
  wins: number;
  losses: number;
  draws: number;
  knockouts: number;
  defeatedIds: string[];
  history: FightNightBoutResult[];
}

export type BreathingPatternId = 'combat_exhale' | 'corner_reset' | 'box_recovery';

export type CameraFramingMode = 'full_body' | 'upper_body' | 'too_close' | 'searching';

export type CameraSensitivity = 'low' | 'balanced' | 'high' | 'very_high' | 'ultra';

export type CameraPunchEngine = 'v1' | 'v2';

export interface CameraTrackerState {
  active: boolean;
  calibrated: boolean;
  loadingPose: boolean;
  engine: 'mediapipe' | 'optical';
  punchEngine: CameraPunchEngine;
  sensitivity: CameraSensitivity;
  captureSpeed: number;
  error: string | null;
  headZone: 'center' | 'left' | 'right' | 'duck' | 'pull';
  guardStatus: 'high' | 'low' | 'unknown';
  fullBodyDetected: boolean;
  framingMode: CameraFramingMode;
  lastImpulseSide: 'left' | 'right' | null;
  lastPunchType: PunchClass | null;
  lastImpulseTime: number;
  motionEnergy: number;
  isRecordingReplay: boolean;
  hasReplayClip: boolean;
}
