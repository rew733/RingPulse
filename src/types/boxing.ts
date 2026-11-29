export type Lang = 'ar' | 'en';

export type VoiceCoachLang = 'ar' | 'en' | 'both';

export type MainSection = 'arena' | 'reflex' | 'lab' | 'profile';

export type ArenaSubMode = 'shadow' | 'mitts' | 'heavybag';

export type ReflexSubMode = 'sparring' | 'headfoot' | 'sticks' | 'counter' | 'tactics';

export type TrainingMode =
  | 'shadow'
  | 'mitts'
  | 'heavybag'
  | 'sparring'
  | 'headfoot'
  | 'sticks'
  | 'counter'
  | 'tactics'
  | 'lab';

export type Stance = 'orthodox' | 'southpaw';

export type BoxerSkin = 'athletic' | 'holo';

export type ArenaTheme = 'championship' | 'darkgym' | 'sunrise';

export type CameraPreset = 'front' | 'corner' | 'pov' | 'side';

export type TacticsArchetype = 'pressure' | 'counter' | 'outboxer';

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
  archetype?: TacticsArchetype;
  isCustom?: boolean;
}

export type StickAttackType = 'left_high' | 'right_high' | 'overhead_duck';

export interface ActiveMittPrompt {
  move: Exclude<MoveId, 'idle'>;
  code: string;
  side: 'left' | 'right';
  hit: boolean;
}

export interface ActiveStickAttack {
  type: StickAttackType;
  requiredDodge: 'slip_right' | 'slip_left' | 'roll_left';
  progress: number; // 0 -> 1 approaching, > 1 resolved
  resolved: 'pending' | 'dodged' | 'hit';
  counterMove?: Exclude<MoveId, 'idle'>;
  counterWindowOpen?: boolean;
  spawnedAt: number;
}

export interface SparringHudState {
  playerHp: number;
  opponentHp: number;
  score: number;
  phase: 'idle' | 'guard' | 'telegraph' | 'counter_window' | 'opponent_dodged';
  incomingAttack: StickAttackType | null;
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
}

export interface TrainingSettings {
  lang: Lang;
  stance: Stance;
  skin: BoxerSkin;
  arena: ArenaTheme;
  cameraPreset: CameraPreset;
  roundSeconds: number;
  restSeconds: number;
  totalRounds: number;
  tempoSpeed: number; // 0.35 to 1.35
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  voiceCoachLang: VoiceCoachLang;
  audioOnlyMode: boolean;
  mirrorView: boolean;
}

export interface CameraTrackerState {
  active: boolean;
  calibrated: boolean;
  error: string | null;
  headZone: 'center' | 'left' | 'right' | 'duck';
  guardStatus: 'high' | 'low' | 'unknown';
  lastImpulseSide: 'left' | 'right' | null;
  lastImpulseTime: number;
  motionEnergy: number;
}
