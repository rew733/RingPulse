export type Lang = 'ar' | 'en';

export type VoiceCoachLang = 'ar' | 'en' | 'both';

export type MainSection =
  | 'arena'
  | 'interactive'
  | 'combos'
  | 'sparring'
  | 'headfoot'
  | 'studio';

export type InteractiveSubMode = 'mitts' | 'heavybag' | 'sticks' | 'counter' | 'tactics';

export type StudioSubTab = 'fighter' | 'settings';

export type TrainingMode =
  | 'shadow'
  | 'mitts'
  | 'heavybag'
  | 'sticks'
  | 'counter'
  | 'tactics'
  | 'combos'
  | 'sparring'
  | 'headfoot';

export type Stance = 'orthodox' | 'southpaw';

export type BoxerSkin = 'athletic' | 'holo';

export type FighterSource = '3d' | 'video' | 'custom3d';

export type ArenaTheme = 'championship' | 'darkgym' | 'sunrise';

export type CameraPreset = 'front' | 'corner' | 'pov' | 'side';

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
  updatedAt: number;
}

export interface SparringHudState {
  playerHp: number;
  opponentHp: number;
  score: number;
  playerHits: number;
  oppHits: number;
  phase: 'idle' | 'guard' | 'telegraph' | 'counter_window';
  statusAr: string;
  statusEn: string;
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
}

export type StickAudioMode = 'dodge' | 'strike' | 'silent';

export type ShadowVoiceStyle = 'each_move' | 'combo_first';

export type VoiceCalloutFormat = 'names' | 'numbers';

export type PunchClass = 'straight' | 'hook' | 'uppercut';

export type FighterStyleId = 'balanced' | 'tyson' | 'mayweather' | 'lomachenko';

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
  heavyBagSwitchSec: 0 | 20 | 30 | 45 | 60;
  drillEnabled: boolean;
  drillTargetReps: number;
}

export interface CameraTrackerState {
  active: boolean;
  calibrated: boolean;
  loadingPose: boolean;
  engine: 'mediapipe' | 'optical';
  error: string | null;
  headZone: 'center' | 'left' | 'right' | 'duck' | 'pull';
  guardStatus: 'high' | 'low' | 'unknown';
  fullBodyDetected: boolean;
  lastImpulseSide: 'left' | 'right' | null;
  lastPunchType: PunchClass | null;
  lastImpulseTime: number;
  motionEnergy: number;
  isRecordingReplay: boolean;
  hasReplayClip: boolean;
}
