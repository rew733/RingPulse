import { useState } from 'react';
import { CalloutMetronomeDrawer } from './CalloutMetronomeDrawer';
import {
  Activity,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Dumbbell,
  Eye,
  Flame,
  Gauge,
  Headphones,
  Mic,
  MicOff,
  Minus,
  Music,
  Play,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  ActiveProgramRun,
  BoxerSkin,
  CameraPunchEngine,
  CameraSensitivity,
  ComboDefinition,
  ConditioningPreset,
  DrillsSubTab,
  FightIqScenarioId,
  FighterStyleId,
  HeadFootFocus,
  HeavyBagPhase,
  InteractiveSubMode,
  Lang,
  MainSection,
  MoveId,
  ProgramDaySpec,
  RangeMasteryMode,
  ReactionHudState,
  SparringPace,
  Stance,
  StickAudioMode,
  StickSpeedPreset,
  StructuredCamp,
  TimingRopeSpeed,
  TrainingProgram,
  TrainingSettings,
  VoiceCoachLang,
  WarmupRoutineId,
} from '../types/boxing';
import type { BagSensorState } from '../hooks/useBagAccelerometer';
import type { MicPunchCounterState, MicPunchSensitivity } from '../hooks/useMicPunchCounter';
import {
  BOXING_MOVES,
  FIGHTER_STYLE_PROFILES,
  HEAVY_BAG_PHASES,
  MOVE_LIST,
} from '../data/boxingData';
import { buildCampFromProgramDay } from '../data/trainingPrograms';
import { RANGE_PROFILES, SPARRING_ARCHETYPES, SPARRING_PACE_CONFIG } from '../engine/sparringAI';
import type { LegendBlueprint } from '../data/legendBlueprints';
import { DrillsHubPanel } from './DrillsHubPanel';

interface ControlDockProps {
  lang: Lang;
  collapsed: boolean;
  onToggleCollapse: () => void;
  section: MainSection;
  interactiveSubMode: InteractiveSubMode;
  onSelectInteractiveSubMode: (m: InteractiveSubMode) => void;
  headFootFocus: HeadFootFocus;
  onSelectHeadFootFocus: (f: HeadFootFocus) => void;
  combos: ComboDefinition[];
  selectedComboId: string;
  onSelectCombo: (id: string) => void;
  heavyBagPhase: HeavyBagPhase;
  onSelectHeavyBagPhase: (p: HeavyBagPhase) => void;
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
  cameraActive: boolean;
  cameraSensitivity: CameraSensitivity;
  cameraCaptureSpeed: number;
  cameraPunchEngine: CameraPunchEngine;
  onChangeCameraSensitivity: (s: CameraSensitivity) => void;
  onChangeCameraCaptureSpeed: (speed: number) => void;
  onChangeCameraPunchEngine: (engine: CameraPunchEngine) => void;
  onToggleCamera: () => void;
  onCalibrateCamera: () => void;
  // Drill Repeat Mode state
  drillRepsDone: number;
  onResetDrillReps: () => void;
  // Combo Lab state
  labSequence: Exclude<MoveId, 'idle'>[];
  labName: string;
  onChangeLabName: (v: string) => void;
  onAddLabMove: (m: Exclude<MoveId, 'idle'>) => void;
  onClearLab: () => void;
  onPopLabMove: () => void;
  onPlayLabCombo: () => void;
  onSaveLabCombo: () => void;
  activeLabMove: Exclude<MoveId, 'idle'> | null;
  // Pro Features: Programs, Camps, Fighter Card, Builder, Challenges, Conditioning, Smart Heavy Bag Sensor
  onOpenPrograms: () => void;
  resumeProgram: {
    program: TrainingProgram;
    nextDay: ProgramDaySpec;
    completedCount: number;
  } | null;
  onLaunchProgramDay: (camp: StructuredCamp, run: ActiveProgramRun) => void;
  onOpenCamps: () => void;
  onOpenFighterCard: () => void;
  onOpenWorkoutBuilder: () => void;
  onOpenChallenges: () => void;
  conditioningActive: boolean;
  onToggleConditioning: () => void;
  conditioningPreset: ConditioningPreset;
  onSelectConditioningPreset: (p: ConditioningPreset) => void;
  reactionHud: ReactionHudState;
  bagSensor: BagSensorState;
  onToggleBagSensor: () => void;
  micCounter: MicPunchCounterState;
  onToggleMicCounter: () => void;
  onChangeMicSensitivity: (s: MicPunchSensitivity) => void;
  onChangeMicGoal: (goal: number) => void;
  onCalibrateMic: () => void;
  onResetMicStats: () => void;
  // Drills Hub & New 3D Props callbacks
  drillsSubTab: DrillsSubTab;
  onSelectDrillsSubTab: (t: DrillsSubTab) => void;
  warmupRoutineId: WarmupRoutineId;
  onSelectWarmupRoutine: (id: WarmupRoutineId) => void;
  fightIqScenarioId: FightIqScenarioId;
  onSelectFightIqScenario: (id: FightIqScenarioId) => void;
  onTriggerFightIqAction: (action: string) => void;
  onPreviewAcademyMove: (move: Exclude<MoveId, 'idle'>, speed: number) => void;
  onPreviewLegendCombo: (moves: Exclude<MoveId, 'idle'>[], title: string, speed: number) => void;
  onLaunchLegendBlueprint: (blueprint: LegendBlueprint) => void;
  onApplyLegendStyle: (blueprint: LegendBlueprint) => void;
  sessionRunning: boolean;
  onStartSession: () => void;
}

export function ControlDock({
  lang,
  collapsed,
  onToggleCollapse,
  section,
  interactiveSubMode,
  onSelectInteractiveSubMode,
  headFootFocus,
  onSelectHeadFootFocus,
  combos,
  selectedComboId,
  onSelectCombo,
  heavyBagPhase,
  onSelectHeavyBagPhase,
  settings,
  onUpdateSettings,
  cameraActive,
  cameraSensitivity,
  cameraCaptureSpeed,
  cameraPunchEngine,
  onChangeCameraSensitivity,
  onChangeCameraCaptureSpeed,
  onChangeCameraPunchEngine,
  onToggleCamera,
  onCalibrateCamera,
  drillRepsDone,
  onResetDrillReps,
  labSequence,
  labName,
  onChangeLabName,
  onAddLabMove,
  onClearLab,
  onPopLabMove,
  onPlayLabCombo,
  onSaveLabCombo,
  activeLabMove,
  onOpenPrograms,
  resumeProgram,
  onLaunchProgramDay,
  onOpenCamps,
  onOpenFighterCard,
  onOpenWorkoutBuilder,
  onOpenChallenges,
  conditioningActive,
  onToggleConditioning,
  conditioningPreset,
  onSelectConditioningPreset,
  reactionHud,
  bagSensor,
  onToggleBagSensor,
  micCounter,
  onToggleMicCounter,
  onChangeMicSensitivity,
  onChangeMicGoal,
  onCalibrateMic,
  onResetMicStats,
  drillsSubTab,
  onSelectDrillsSubTab,
  warmupRoutineId,
  onSelectWarmupRoutine,
  fightIqScenarioId,
  onSelectFightIqScenario,
  onTriggerFightIqAction,
  onPreviewAcademyMove,
  onPreviewLegendCombo,
  onLaunchLegendBlueprint,
  onApplyLegendStyle,
  sessionRunning,
  onStartSession,
}: ControlDockProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [calloutDrawerOpen, setCalloutDrawerOpen] = useState(false);
  const [manualSpeedOpen, setManualSpeedOpen] = useState(false);

  if (section === 'home' || section === 'studio' || section === 'extras') return null;

  return (
    <div className="relative md:fixed md:bottom-3 md:left-1/2 md:-translate-x-1/2 z-30 w-full md:w-[min(980px,95vw)] flex flex-col items-center shrink-0 md:pointer-events-none bg-white md:bg-transparent border-t border-[#E5E7EB] md:border-t-0">
      {/* Desktop Collapse Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="hidden md:inline-flex pointer-events-auto mb-1.5 items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/95 border border-[#E2E8F0] shadow-sm text-xs font-bold text-[#334155] hover:text-[#0B0D11] cursor-pointer transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>
          {collapsed
            ? lang === 'ar'
              ? 'إظهار لوحة التحكم (H)'
              : 'Show Controls (H)'
            : lang === 'ar'
            ? 'إخفاء اللوحة (H)'
            : 'Hide Controls (H)'}
        </span>
      </button>

      <div
        className={`pointer-events-auto w-full bg-white text-[#0B0D11] md:border md:border-[#E2E8F0] md:rounded-2xl md:shadow-xl transition-transform duration-200 ${
          collapsed
            ? 'md:translate-y-[125%] md:opacity-0 md:pointer-events-none md:h-0 md:overflow-hidden p-3'
            : 'translate-y-0 opacity-100 p-3 md:p-4'
        }`}
      >
        {/* Clean Primary Header Row: Mode Selector + Essential Controls (Camera, Coach, Sound, Tools) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
          {section === 'interactive' ? (
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl overflow-x-auto max-w-full">
              {(
                [
                  { id: 'mitts', ar: 'الكف', en: 'Mitts' },
                  { id: 'heavybag', ar: 'الكيس', en: 'Bag' },
                  { id: 'cobra', ar: 'كوبرا', en: 'Cobra' },
                  { id: 'doubleend', ar: 'الكرة المزدوجة', en: 'Double-End' },
                  { id: 'speedbag', ar: 'كيس السرعة', en: 'Speed Bag' },
                  { id: 'slipbag', ar: 'الكيس المتأرجح', en: 'Slip Bag' },
                  { id: 'sticks', ar: 'العصا', en: 'Sticks' },
                  { id: 'timingrope', ar: 'حبل التوقيت', en: 'Timing Rope' },
                  { id: 'counter', ar: 'كاونتر', en: 'Counter' },
                  { id: 'tactics', ar: 'تكتيك', en: 'Tactics' },
                  { id: 'reaction', ar: 'رد الفعل', en: 'Reflex' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectInteractiveSubMode(t.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    interactiveSubMode === t.id
                      ? 'bg-[#EF1F1F] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? t.ar : t.en}
                </button>
              ))}
            </div>
          ) : section === 'arena' ? (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                <button
                  type="button"
                  onClick={() => conditioningActive && onToggleConditioning()}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    !conditioningActive
                      ? 'bg-[#EF1F1F] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'ملاكمة الظل' : 'Shadowbox'}
                </button>
                <button
                  type="button"
                  onClick={() => !conditioningActive && onToggleConditioning()}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    conditioningActive
                      ? 'bg-[#0B0D11] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  <Dumbbell className={`w-3.5 h-3.5 ${conditioningActive ? 'text-[#10B981]' : ''}`} />
                  <span>{lang === 'ar' ? 'لياقة وحبل' : 'HIIT / Rope'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenPrograms}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] whitespace-nowrap cursor-pointer transition-colors"
              >
                <CalendarDays className="w-3.5 h-3.5 text-[#D97706]" />
                <span>{lang === 'ar' ? 'البرامج' : 'Programs'}</span>
              </button>
            </div>
          ) : (
            <div className="text-xs sm:text-sm font-bold text-[#0B0D11]">
              {section === 'combos' &&
                (lang === 'ar' ? 'مكتبة الكومبو والإتقان' : 'Combo Library & Mastery')}
              {section === 'sparring' &&
                (lang === 'ar' ? 'اسبارنج حي ضد الخصم AI' : 'Live AI Sparring')}
              {section === 'headfoot' &&
                (lang === 'ar' ? 'حركة الرأس والقدمين' : 'Head & Footwork')}
              {section === 'drills' &&
                (lang === 'ar' ? 'التدريبات، الإحماء والذكاء القتالي' : 'Drills, Warmup & Fight IQ')}
            </div>
          )}

          {/* Clean Essential Utility Strip (Camera + Coach + Sound + Expandable Tools Drawer) */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCamera}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-[#059669] border-[#059669] text-white'
                  : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
              }`}
            >
              <Camera className={`w-3.5 h-3.5 ${cameraActive ? 'text-white' : 'text-[#0284C7]'}`} />
              <span>
                {cameraActive
                  ? lang === 'ar'
                    ? 'الكاميرا نشطة'
                    : 'Cam On'
                  : lang === 'ar'
                  ? 'الكاميرا'
                  : 'Camera'}
              </span>
            </button>

            {cameraActive && (
              <>
                <div className="flex items-center gap-0.5 p-0.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                  {(
                    [
                      { id: 'low', ar: 'دقيقة', en: 'Low' },
                      { id: 'balanced', ar: 'متوازنة', en: 'Mid' },
                      { id: 'high', ar: 'عالية', en: 'High' },
                      { id: 'very_high', ar: 'عالية جداً', en: 'V.High' },
                      { id: 'ultra', ar: 'عالية ألترا', en: 'Ultra' },
                    ] as const
                  ).map((lvl) => {
                    const active = cameraSensitivity === lvl.id;
                    const activeStyle =
                      lvl.id === 'ultra'
                        ? 'bg-[#DC2626] text-white'
                        : lvl.id === 'very_high'
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#0B0D11] text-white';
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => onChangeCameraSensitivity(lvl.id)}
                        title={lang === 'ar' ? 'حساسية الكاميرا' : 'Camera Sensitivity'}
                        className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active ? activeStyle : 'text-[#64748B] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? lvl.ar : lvl.en}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setManualSpeedOpen((v) => !v);
                    setToolsOpen(false);
                    setCalloutDrawerOpen(false);
                  }}
                  aria-expanded={manualSpeedOpen}
                  title={
                    lang === 'ar'
                      ? 'تحديد سرعة الالتقاط يدوياً من 1 إلى 150'
                      : 'Manual Capture Speed (1-150)'
                  }
                  className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    manualSpeedOpen
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                      : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0B0D11]'
                  }`}
                >
                  <Gauge
                    className={`w-3.5 h-3.5 shrink-0 ${
                      manualSpeedOpen ? 'text-[#EF1F1F]' : 'text-[#0284C7]'
                    }`}
                  />
                  <span>{lang === 'ar' ? 'يدوي' : 'Manual'}</span>
                  <span
                    className={`font-mono-tabular px-1.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                      manualSpeedOpen
                        ? 'bg-[#EF1F1F] text-white'
                        : 'bg-[#E2E8F0] text-[#0B0D11]'
                    }`}
                  >
                    {cameraCaptureSpeed}
                  </span>
                </button>
                {/* Quick V1 / V2 Engine Switch */}
                <div
                  className="flex items-center gap-0.5 p-0.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl"
                  title={
                    lang === 'ar'
                      ? 'تبديل محرك اكتشاف اللكمات: V1 الحالي أو V2 ثلاثي الأبعاد'
                      : 'Switch Punch Engine: V1 Current or V2 3D FSM'
                  }
                >
                  {(
                    [
                      { id: 'v1' as const, ar: 'V1 حالي', en: 'V1' },
                      { id: 'v2' as const, ar: 'V2 3D', en: 'V2 3D' },
                    ] as const
                  ).map((eng) => {
                    const active = cameraPunchEngine === eng.id;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() => onChangeCameraPunchEngine(eng.id)}
                        className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? eng.id === 'v2'
                              ? 'bg-[#0284C7] text-white'
                              : 'bg-[#0B0D11] text-white'
                            : 'text-[#64748B] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? eng.ar : eng.en}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={onCalibrateCamera}
                  title={lang === 'ar' ? 'تصفير مركز الرأس' : 'Reset Head Center'}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FDE68A] text-[#B45309] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">
                    {lang === 'ar' ? 'تصفير الرأس' : 'Reset'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  audioOnlyMode: !settings.audioOnlyMode,
                  ...(settings.audioOnlyMode ? {} : { voiceCoachEnabled: true, soundEnabled: true }),
                })
              }
              title={
                lang === 'ar'
                  ? 'مدرب الاستجابة بالأذن فقط (بدون النظر للشاشة)'
                  : 'Eyes-Closed Audio Reaction Coach'
              }
              className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                settings.audioOnlyMode
                  ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                  : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'تدريب بالأذن' : 'Audio Coach'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ voiceCoachEnabled: !settings.voiceCoachEnabled })
              }
              title={lang === 'ar' ? 'صوت المدرب الناطق' : 'Voice Coach'}
              className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                settings.voiceCoachEnabled
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              {settings.voiceCoachEnabled ? (
                <Mic className="w-3.5 h-3.5 text-[#EF1F1F]" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{lang === 'ar' ? 'المدرب' : 'Coach'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={lang === 'ar' ? 'تبديل الصوت' : 'Toggle Sound'}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0B0D11] cursor-pointer transition-colors"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#94A3B8]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCalloutDrawerOpen((v) => !v);
                setToolsOpen(false);
                setManualSpeedOpen(false);
              }}
              aria-expanded={calloutDrawerOpen}
              className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                calloutDrawerOpen || settings.calloutFilterEnabled || settings.metronomeEnabled
                  ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                  : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
              }`}
            >
              <Music className={`w-3.5 h-3.5 ${calloutDrawerOpen || settings.calloutFilterEnabled || settings.metronomeEnabled ? 'text-[#EF1F1F]' : 'text-[#64748B]'}`} />
              <span>
                {settings.metronomeEnabled && settings.calloutFilterEnabled
                  ? `${settings.metronomeBpm} BPM · ${settings.calloutAllowedMoves?.length ?? 6}`
                  : settings.metronomeEnabled
                  ? `${settings.metronomeBpm} BPM`
                  : settings.calloutFilterEnabled
                  ? lang === 'ar'
                    ? `نداء مخصص (${settings.calloutAllowedMoves?.length ?? 6})`
                    : `Filter (${settings.calloutAllowedMoves?.length ?? 6})`
                  : lang === 'ar'
                  ? 'إيقاع BPM ونداء'
                  : 'BPM & Callouts'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen((o) => !o);
                setCalloutDrawerOpen(false);
                setManualSpeedOpen(false);
              }}
              aria-expanded={toolsOpen}
              className={`min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                toolsOpen
                  ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                  : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
              }`}
            >
              <SlidersHorizontal className={`w-3.5 h-3.5 ${toolsOpen ? 'text-[#EF1F1F]' : 'text-[#D97706]'}`} />
              <span>{lang === 'ar' ? 'خيارات متقدمة' : 'Advanced'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Manual Camera Capture Speed Bar (1 - 150) */}
        {cameraActive && manualSpeedOpen && (
          <div className="py-2.5 border-b border-[#E5E7EB] bg-[#F8FAFC] -mx-3 md:-mx-4 px-3 md:px-4 space-y-2">
            {/* Full Engine Switch: V1 Current vs V2 3D FSM */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
              <span className="text-xs font-extrabold text-[#0B0D11]">
                {lang === 'ar' ? 'محرك اكتشاف اللكمات:' : 'Punch Detection Engine:'}
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-white border border-[#CBD5E1] rounded-xl">
                <button
                  type="button"
                  onClick={() => onChangeCameraPunchEngine('v1')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPunchEngine === 'v1'
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'المحرك الحالي (V1)' : 'Current Engine (V1)'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCameraPunchEngine('v2')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPunchEngine === 'v2'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar'
                    ? 'المحرك ثلاثي الأبعاد (V2 - 3D FSM)'
                    : '3D Biomechanical (V2 - 3D FSM)'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[#EF1F1F]" />
                <span className="text-xs font-extrabold text-[#0B0D11]">
                  {lang === 'ar'
                    ? 'ضبط سرعة التقاط اللكمات يدوياً (1 – 150)'
                    : 'Manual Punch Capture Speed (1 – 150)'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-[#64748B]">
                  {cameraPunchEngine === 'v2'
                    ? lang === 'ar'
                      ? 'فضاء ثلاثي الأبعاد بالمتر + One-Euro + 4 مراحل FSM'
                      : '3D World Space (m) + One-Euro + 4-stage FSM'
                    : lang === 'ar'
                    ? 'المحرك الحالي (V1) + حارس الهاي قارد والـ Slip/Roll'
                    : 'V1 Engine + High-Guard & Slip/Roll filters'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-white font-mono-tabular text-xs font-extrabold ${
                    cameraCaptureSpeed > 100 ? 'bg-[#DC2626]' : 'bg-[#0B0D11]'
                  }`}
                >
                  {cameraCaptureSpeed} / 150
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeCameraCaptureSpeed(Math.max(1, cameraCaptureSpeed - 5))}
                className="min-h-[34px] px-2.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-mono-tabular font-bold text-[#0B0D11] cursor-pointer"
                title={lang === 'ar' ? 'تقليل 5' : '-5'}
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => onChangeCameraCaptureSpeed(Math.max(1, cameraCaptureSpeed - 1))}
                aria-label={lang === 'ar' ? 'تقليل درجة' : 'Decrease by 1'}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0B0D11] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <input
                type="range"
                min={1}
                max={150}
                step={1}
                value={cameraCaptureSpeed}
                onChange={(e) => onChangeCameraCaptureSpeed(Number(e.target.value))}
                dir="ltr"
                className="flex-1 accent-[#EF1F1F] cursor-pointer"
              />

              <button
                type="button"
                onClick={() => onChangeCameraCaptureSpeed(Math.min(150, cameraCaptureSpeed + 1))}
                aria-label={lang === 'ar' ? 'زيادة درجة' : 'Increase by 1'}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0B0D11] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeCameraCaptureSpeed(Math.min(150, cameraCaptureSpeed + 5))}
                className="min-h-[34px] px-2.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-mono-tabular font-bold text-[#0B0D11] cursor-pointer"
                title={lang === 'ar' ? 'زيادة 5' : '+5'}
              >
                +5
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748B]">
              <span>{lang === 'ar' ? '1 — دقيق جداً' : '1 — Strict'}</span>
              <span>{lang === 'ar' ? '75 — عالي وسريع' : '75 — Fast'}</span>
              <span>{lang === 'ar' ? '150 — سرعة مضاعفة فائقة' : '150 — 2× Turbo Capture'}</span>
            </div>
          </div>
        )}

        {/* Collapsible Custom Callout Filter & Pro Metronome BPM Studio */}
        {calloutDrawerOpen && (
          <CalloutMetronomeDrawer
            lang={lang}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
          />
        )}

        {/* Collapsible Structured Advanced Options Drawer (Keeps Main Console Calm & One-Handed!) */}
        {toolsOpen && (
          <div className="py-3 border-b border-[#E5E7EB] space-y-2.5 bg-[#F8FAFC] -mx-3 md:-mx-4 px-3 md:px-4">
            {/* Camera Punch Engine Switch (accessible even before starting camera) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
              <span className="text-[11px] font-extrabold text-[#0B0D11] inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#0284C7]" />
                {lang === 'ar' ? 'محرك الكاميرا:' : 'Camera Engine:'}
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-white border border-[#CBD5E1] rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeCameraPunchEngine('v1')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition-colors ${
                    cameraPunchEngine === 'v1'
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'المحرك الحالي (V1)' : 'Current (V1)'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCameraPunchEngine('v2')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition-colors ${
                    cameraPunchEngine === 'v2'
                      ? 'bg-[#0284C7] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar'
                    ? 'المحرك ثلاثي الأبعاد (V2 - 3D FSM)'
                    : '3D FSM (V2)'}
                </button>
              </div>
            </div>

            {/* Group 1: Round & Rest Quick Presets + Stance + Mirror */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-lg p-0.5">
                <span className="px-2 text-[11px] font-semibold text-[#64748B]">
                  {lang === 'ar' ? 'الجولة' : 'Round'}
                </span>
                {[60, 120, 180].map((sec) => {
                  const active = settings.roundSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ roundSeconds: sec })}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                        active ? 'bg-[#0B0D11] text-white' : 'text-[#475569] hover:text-[#0B0D11]'
                      }`}
                    >
                      {sec / 60}m
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-lg p-0.5">
                <span className="px-2 text-[11px] font-semibold text-[#64748B]">
                  {lang === 'ar' ? 'الراحة' : 'Rest'}
                </span>
                {[30, 45, 60].map((sec) => {
                  const active = settings.restSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ restSeconds: sec })}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                        active ? 'bg-[#0B0D11] text-white' : 'text-[#475569] hover:text-[#0B0D11]'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    stance: (settings.stance === 'orthodox' ? 'southpaw' : 'orthodox') as Stance,
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
              >
                {settings.stance === 'orthodox'
                  ? lang === 'ar'
                    ? 'أرثوذكس'
                    : 'Orthodox'
                  : lang === 'ar'
                  ? 'ساوثبو'
                  : 'Southpaw'}
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ mirrorView: !settings.mirrorView })}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                  settings.mirrorView
                    ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                    : 'bg-white hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                }`}
              >
                {lang === 'ar' ? 'عكس العرض' : 'Mirror'}
              </button>

              {section !== 'interactive' && settings.fighterSource === '3d' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      skin: (settings.skin === 'athletic' ? 'holo' : 'athletic') as BoxerSkin,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{settings.skin === 'athletic' ? (lang === 'ar' ? 'مجسم 3D' : '3D') : 'Holo'}</span>
                </button>
              )}
            </div>

            {/* Group 2: Voice, Metronome & Quick Launchers */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E2E8F0]">
              <div className="flex items-center gap-1.5 flex-wrap">
                {settings.voiceCoachEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const order: VoiceCoachLang[] = ['en', 'ar', 'both'];
                        const next = order[(order.indexOf(settings.voiceCoachLang) + 1) % order.length];
                        onUpdateSettings({ voiceCoachLang: next });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#D97706] uppercase cursor-pointer"
                    >
                      {settings.voiceCoachLang === 'both' ? 'EN+AR' : settings.voiceCoachLang.toUpperCase()}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          voiceCalloutFormat:
                            settings.voiceCalloutFormat === 'numbers' ? 'names' : 'numbers',
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-bold cursor-pointer ${
                        settings.voiceCalloutFormat === 'numbers'
                          ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {settings.voiceCalloutFormat === 'numbers' ? '1-2-3' : 'ABC'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          shadowVoiceStyle:
                            settings.shadowVoiceStyle === 'each_move' ? 'combo_first' : 'each_move',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0284C7] cursor-pointer"
                    >
                      {settings.shadowVoiceStyle === 'each_move'
                        ? lang === 'ar'
                          ? 'نطق: كل حركة'
                          : 'Each Move'
                        : lang === 'ar'
                        ? 'نطق: الكومبو'
                        : 'Full Combo'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    settings.metronomeEnabled
                      ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                      : 'bg-white border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'الميترونوم' : 'BPM'}</span>
                </button>

                {settings.metronomeEnabled && (
                  <select
                    value={settings.metronomeBpm}
                    onChange={(e) => onUpdateSettings({ metronomeBpm: Number(e.target.value) })}
                    className="bg-white border border-[#F59E0B] rounded-lg px-2 py-1.5 text-[11px] font-mono-tabular font-bold text-[#0B0D11]"
                  >
                    {[60, 75, 88, 96, 108, 120, 136].map((bpm) => (
                      <option key={bpm} value={bpm}>
                        {bpm} BPM
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenWorkoutBuilder();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0284C7] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'مولّد الحصة' : 'Builder'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenChallenges();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#B45309] cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{lang === 'ar' ? 'التحديات' : 'Challenges'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenCamps();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 text-[#EF1F1F]" />
                  <span>{lang === 'ar' ? 'المعسكرات' : 'Camps'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenFighterCard();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{lang === 'ar' ? 'بطاقتي' : 'Card'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: ARENA (Clean Focused Shadowboxing, Conditioning & Active Program Resume) */}
        {section === 'arena' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            {/* Active Multi-Week Program Quick Resume Strip */}
            {resumeProgram && !conditioningActive && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B0D11] text-white">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#FACC15] truncate">
                    {lang === 'ar'
                      ? `${resumeProgram.program.titleAr} · ${resumeProgram.completedCount}/${resumeProgram.program.totalDays}`
                      : `${resumeProgram.program.titleEn} · ${resumeProgram.completedCount}/${resumeProgram.program.totalDays}`}
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {lang === 'ar'
                      ? `اليوم ${resumeProgram.nextDay.day}: ${resumeProgram.nextDay.titleAr}`
                      : `Day ${resumeProgram.nextDay.day}: ${resumeProgram.nextDay.titleEn}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const camp = buildCampFromProgramDay(
                      resumeProgram.program,
                      resumeProgram.nextDay
                    );
                    onLaunchProgramDay(camp, {
                      programId: resumeProgram.program.id,
                      dayNumber: resumeProgram.nextDay.day,
                      programTitleAr: resumeProgram.program.titleAr,
                      programTitleEn: resumeProgram.program.titleEn,
                      dayTitleAr: resumeProgram.nextDay.titleAr,
                      dayTitleEn: resumeProgram.nextDay.titleEn,
                    });
                  }}
                  className="shrink-0 min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-bold text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{lang === 'ar' ? 'تابع الآن' : 'Resume'}</span>
                </button>
              </div>
            )}

            {conditioningActive ? (
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'jumprope',
                      ar: 'نط الحبل (30ث)',
                      en: 'Jump Rope (30s)',
                    },
                    {
                      id: 'tabata',
                      ar: 'تاباتا HIIT (20/10)',
                      en: 'Tabata HIIT (20/10)',
                    },
                    {
                      id: 'cooldown',
                      ar: 'تهدئة وتمدد',
                      en: 'Cooldown Stretch',
                    },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectConditioningPreset(preset.id)}
                    className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      conditioningPreset === preset.id
                        ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                        : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                    }`}
                  >
                    {lang === 'ar' ? preset.ar : preset.en}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-[200px]">
                    <select
                      value={selectedComboId}
                      onChange={(e) => onSelectCombo(e.target.value)}
                      className="min-h-[40px] flex-1 min-w-[155px] max-w-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs font-bold text-[#0B0D11]"
                    >
                      <option value="auto">
                        {lang === 'ar'
                          ? `كومبوهات متنوعة (${combos.length})`
                          : `Auto Variety (${combos.length})`}
                      </option>
                      {combos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ar' ? c.nameAr : c.nameEn} (
                          {c.moves.map((m) => BOXING_MOVES[m].code).join('-')})
                        </option>
                      ))}
                    </select>

                    <select
                      value={settings.fighterStyle}
                      onChange={(e) =>
                        onUpdateSettings({ fighterStyle: e.target.value as FighterStyleId })
                      }
                      title={lang === 'ar' ? 'مدرسة الملاكمة' : 'Fighting Style'}
                      className="min-h-[40px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                    >
                      {(Object.keys(FIGHTER_STYLE_PROFILES) as FighterStyleId[]).map((sid) => {
                        const st = FIGHTER_STYLE_PROFILES[sid];
                        return (
                          <option key={sid} value={sid}>
                            {lang === 'ar' ? st.nameAr : st.nameEn}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !settings.shadowRangeMastery;
                        onUpdateSettings({ shadowRangeMastery: next });
                        if (next && selectedComboId !== 'auto') {
                          onSelectCombo('auto');
                        }
                      }}
                      className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        settings.shadowRangeMastery
                          ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                      }`}
                    >
                      <Crosshair
                        className={`w-3.5 h-3.5 ${
                          settings.shadowRangeMastery ? 'text-[#38BDF8]' : 'text-[#64748B]'
                        }`}
                      />
                      <span>
                        {lang === 'ar' ? 'المسافات الثلاث' : '3-Range Drill'}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs text-[#64748B]">
                      <span className="font-semibold">{lang === 'ar' ? 'الإيقاع' : 'Pace'}</span>
                      <input
                        type="range"
                        min={0.4}
                        max={1.5}
                        step={0.05}
                        value={settings.tempoSpeed}
                        onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                        className="w-20 accent-[#EF1F1F] cursor-pointer"
                      />
                      <span className="font-mono-tabular font-bold text-[#0B0D11] w-9 text-end">
                        {settings.tempoSpeed.toFixed(2)}x
                      </span>
                    </div>
                  </div>
                </div>
                {settings.shadowRangeMastery && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0D11] text-white text-[11px]">
                    <span className="font-bold text-[#38BDF8]">
                      {lang === 'ar'
                        ? 'نظام المسافات التكتيكي نشط'
                        : '3-Range Tactical Mastery Active'}
                    </span>
                    <span className="text-[#CBD5E1]">
                      {lang === 'ar'
                        ? 'بعيد: 1-2 مستقيمة · متوسط: 1-2-3 وكاونتر · قريب: أبركت وهوك وجسم'
                        : 'Long: 1-2 Straights · Mid: 1-2-3 Pocket · Close: Uppercuts & Body'}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* SECTION: INTERACTIVE POV MODES (Mitts, Heavy Bag, Sticks, Counter, Tactics) */}
        {section === 'interactive' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            {/* MITTS — Real-World Hands-Free Pad Work (Auto-paced + Camera Scored) */}
            {interactiveSubMode === 'mitts' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'varied', ar: 'كومبوهات متنوعة', en: 'Varied Combos' },
                        { id: 'repeat', ar: 'تكرار الكومبو', en: 'Repeat Combo' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateSettings({ mittRepeatMode: m.id })}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          settings.mittRepeatMode === m.id
                            ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {lang === 'ar' ? m.ar : m.en}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          shadowVoiceStyle:
                            settings.shadowVoiceStyle === 'each_move' ? 'combo_first' : 'each_move',
                        })
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-xs font-bold text-[#0369A1] cursor-pointer transition-colors"
                    >
                      {settings.shadowVoiceStyle === 'each_move'
                        ? lang === 'ar'
                          ? 'نطق: كل لكمة'
                          : 'Each Punch'
                        : lang === 'ar'
                        ? 'نطق: الكومبو'
                        : 'Full Combo'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-1 justify-end min-w-[200px]">
                    <select
                      value={selectedComboId}
                      onChange={(e) => onSelectCombo(e.target.value)}
                      className="min-h-[38px] flex-1 min-w-[140px] max-w-[210px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                    >
                      <option value="auto">
                        {lang === 'ar' ? `كل الكومبوهات (${combos.length})` : `All Combos (${combos.length})`}
                      </option>
                      {combos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ar' ? c.nameAr : c.nameEn}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                      <span className="font-semibold">{lang === 'ar' ? 'السرعة' : 'Pace'}</span>
                      <input
                        type="range"
                        min={0.45}
                        max={1.5}
                        step={0.05}
                        value={settings.tempoSpeed}
                        onChange={(e) =>
                          onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })
                        }
                        className="w-20 accent-[#EF1F1F] cursor-pointer"
                      />
                      <span className="font-mono-tabular font-bold text-[#0B0D11] w-9 text-end">
                        {settings.tempoSpeed.toFixed(2)}x
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                    cameraActive
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  <span className="font-medium leading-relaxed">
                    {cameraActive
                      ? lang === 'ar'
                        ? 'الكاميرا نشطة — وجّه لكماتك الحقيقية نحو الكف لتقييم الدقة وحساب النقاط تلقائياً.'
                        : 'Camera Live — Throw real punches at each mitt for automatic accuracy & score.'
                      : lang === 'ar'
                      ? 'تدريب واقعي بدون لمس — المدرب ينطق ويحرّك الكف تلقائياً (افتح الكاميرا لتقييم أدائك وحساب النقاط).'
                      : 'Hands-Free Real Pad Work — Coach calls & moves mitts automatically (enable Camera for live scoring).'}
                  </span>
                  {!cameraActive && (
                    <button
                      type="button"
                      onClick={onToggleCamera}
                      className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-[#0B0D11] hover:bg-[#1E293B] text-[11px] font-bold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تفعيل الكاميرا' : 'Enable Cam'}
                    </button>
                  )}
                </div>
              </>
            )}

            {/* HEAVY BAG */}
            {interactiveSubMode === 'heavybag' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(Object.keys(HEAVY_BAG_PHASES) as HeavyBagPhase[]).map((phase) => {
                      const info = HEAVY_BAG_PHASES[phase];
                      const active = heavyBagPhase === phase;
                      return (
                        <button
                          key={phase}
                          type="button"
                          onClick={() => onSelectHeavyBagPhase(phase)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0B0D11] text-white border-[#0B0D11]'
                              : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
                          }`}
                        >
                          {lang === 'ar' ? info.nameAr : info.nameEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <button
                      type="button"
                      onClick={onToggleMicCounter}
                      className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        micCounter.active
                          ? 'bg-[#DC2626] border-[#DC2626] text-white'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] hover:bg-[#FEE2E2]'
                      }`}
                    >
                      {micCounter.active ? (
                        <Mic className="w-3.5 h-3.5" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {micCounter.active
                          ? lang === 'ar'
                            ? `الميكروفون: ${micCounter.roundStrikes}/${micCounter.roundGoal} (${micCounter.strikesPerMin}/د)`
                            : `Mic Counter: ${micCounter.roundStrikes}/${micCounter.roundGoal} (${micCounter.strikesPerMin} SPM)`
                          : lang === 'ar'
                          ? 'عداد ضربات الميكروفون'
                          : 'Mic Punch Counter'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleBagSensor}
                      className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        bagSensor.active
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309] hover:bg-[#FEF3C7]'
                      }`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>
                        {bagSensor.active
                          ? lang === 'ar'
                            ? `حساس الكيس: ${bagSensor.lastForceG}G (${bagSensor.strikesPerMin}/د)`
                            : `Bag Sensor: ${bagSensor.lastForceG}G (${bagSensor.strikesPerMin} SPM)`
                          : lang === 'ar'
                          ? 'حساس اهتزاز الكيس'
                          : 'Bag Motion Sensor'}
                      </span>
                    </button>

                    <select
                      value={settings.heavyBagSwitchSec}
                      onChange={(e) =>
                        onUpdateSettings({
                          heavyBagSwitchSec: Number(e.target.value) as 0 | 20 | 30 | 45 | 60,
                        })
                      }
                      className="min-h-[36px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                    >
                      <option value={0}>{lang === 'ar' ? 'تبديل يدوي' : 'Manual Switch'}</option>
                      <option value={20}>{lang === 'ar' ? 'تبديل كل 20ث' : 'Auto 20s'}</option>
                      <option value={30}>{lang === 'ar' ? 'تبديل كل 30ث' : 'Auto 30s'}</option>
                      <option value={45}>{lang === 'ar' ? 'تبديل كل 45ث' : 'Auto 45s'}</option>
                      <option value={60}>{lang === 'ar' ? 'تبديل كل 60ث' : 'Auto 60s'}</option>
                    </select>
                  </div>
                </div>

                {/* Live Audio Punch Impact Counter Dashboard (when active) */}
                {micCounter.active && (
                  <div className="mt-2 rounded-2xl bg-[#0B0D11] text-white border border-white/10 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Mic className="w-4 h-4 text-[#EF4444]" />
                        <span className="text-xs font-bold">
                          {micCounter.calibrating
                            ? lang === 'ar'
                              ? 'جارٍ معايرة ضوضاء الغرفة...'
                              : 'Calibrating room noise...'
                            : lang === 'ar'
                            ? 'عداد ضربات الكيس الصوتي (بدون كاميرا)'
                            : 'Audio Heavy Bag Counter (No Camera)'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onCalibrateMic}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-[#E2E8F0] cursor-pointer"
                        >
                          {lang === 'ar' ? 'معايرة الهدوء' : 'Calibrate'}
                        </button>
                        <button
                          type="button"
                          onClick={onResetMicStats}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-[#E2E8F0] cursor-pointer"
                        >
                          {lang === 'ar' ? 'تصفير' : 'Reset'}
                        </button>
                      </div>
                    </div>

                    {/* Live Acoustic Impact Meter */}
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#10B981] via-[#F59E0B] to-[#EF4444] transition-all duration-75"
                        style={{ width: `${Math.max(4, Math.round(micCounter.liveLevel * 100))}%` }}
                      />
                    </div>

                    {/* 4 Tabular FightCamp-Style Output Metrics */}
                    <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular">
                      <div className="rounded-xl bg-white/[0.05] px-2 py-1.5">
                        <div className="text-[10px] text-[#94A3B8]">
                          {lang === 'ar' ? 'الضربات' : 'Strikes'}
                        </div>
                        <div className="text-sm font-black text-white">
                          {micCounter.roundStrikes}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.05] px-2 py-1.5">
                        <div className="text-[10px] text-[#94A3B8]">
                          {lang === 'ar' ? 'ضربة/د' : 'SPM'}
                        </div>
                        <div className="text-sm font-black text-[#38BDF8]">
                          {micCounter.strikesPerMin}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.05] px-2 py-1.5">
                        <div className="text-[10px] text-[#94A3B8]">
                          {lang === 'ar' ? 'آخر قوة' : 'Power'}
                        </div>
                        <div className="text-sm font-black text-[#F59E0B]">
                          {micCounter.lastPower > 0 ? `${micCounter.lastPower}%` : '--'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.05] px-2 py-1.5">
                        <div className="text-[10px] text-[#94A3B8]">
                          {lang === 'ar' ? 'الأعلى' : 'Peak'}
                        </div>
                        <div className="text-sm font-black text-[#10B981]">
                          {micCounter.peakPower > 0 ? `${micCounter.peakPower}%` : '--'}
                        </div>
                      </div>
                    </div>

                    {/* Round Output Goal Progress */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[#CBD5E1]">
                          {lang === 'ar' ? 'هدف الجولة (Output Goal)' : 'Round Output Goal'}
                        </span>
                        <span
                          className={`font-mono-tabular ${
                            micCounter.goalReached ? 'text-[#10B981]' : 'text-[#F59E0B]'
                          }`}
                        >
                          {micCounter.roundStrikes} / {micCounter.roundGoal}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            micCounter.goalReached ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (micCounter.roundStrikes / Math.max(1, micCounter.roundGoal)) * 100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Sensitivity & Goal Presets */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="text-[#94A3B8] font-semibold">
                          {lang === 'ar' ? 'الحساسية:' : 'Sens:'}
                        </span>
                        {(
                          [
                            { id: 'low', ar: 'ثقيل', en: 'Heavy' },
                            { id: 'balanced', ar: 'متوازن', en: 'Mid' },
                            { id: 'high', ar: 'حساس', en: 'High' },
                          ] as const
                        ).map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => onChangeMicSensitivity(lvl.id)}
                            className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer transition-colors ${
                              micCounter.sensitivity === lvl.id
                                ? 'bg-[#EF4444] text-white'
                                : 'bg-white/10 text-[#CBD5E1] hover:bg-white/15'
                            }`}
                          >
                            {lang === 'ar' ? lvl.ar : lvl.en}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="text-[#94A3B8] font-semibold">
                          {lang === 'ar' ? 'الهدف:' : 'Goal:'}
                        </span>
                        {[50, 80, 120, 160].map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => onChangeMicGoal(g)}
                            className={`px-2 py-0.5 rounded-lg font-mono-tabular font-bold cursor-pointer transition-colors ${
                              micCounter.roundGoal === g
                                ? 'bg-[#F59E0B] text-black'
                                : 'bg-white/10 text-[#CBD5E1] hover:bg-white/15'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-[11px] text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'ضع الهاتف بجانبك واضرب الكيس الحقيقي — يلتقط الميكروفون صوت ارتطام القفاز ويحسب العدد والقوة والوتيرة تلقائياً.'
                        : 'Place phone nearby and strike your real heavy bag — the mic tracks impact count, power, and pace automatically.'}
                    </p>
                  </div>
                )}

                {micCounter.error && (
                  <p className="text-[11px] font-semibold text-[#DC2626]">{micCounter.error}</p>
                )}
                {bagSensor.error && (
                  <p className="text-[11px] font-semibold text-[#DC2626]">{bagSensor.error}</p>
                )}
              </>
            )}

            {/* STICKS */}
            {interactiveSubMode === 'sticks' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'slow', ar: 'بطيئة', en: 'Slow' },
                        { id: 'medium', ar: 'متوسطة', en: 'Medium' },
                        { id: 'fast', ar: 'سريعة', en: 'Fast' },
                      ] as { id: StickSpeedPreset; ar: string; en: string }[]
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stickSpeed: sp.id })}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          settings.stickSpeed === sp.id
                            ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {lang === 'ar' ? sp.ar : sp.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                      {(
                        [
                          { id: 'dodge', ar: 'نطق التفادي', en: 'Dodge' },
                          { id: 'strike', ar: 'نطق الضربة', en: 'Strike' },
                          { id: 'silent', ar: 'صامت', en: 'Silent' },
                        ] as { id: StickAudioMode; ar: string; en: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateSettings({ stickAudioMode: m.id })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            settings.stickAudioMode === m.id
                              ? 'bg-[#EF1F1F] text-white shadow-sm'
                              : 'text-[#64748B] hover:text-[#0B0D11]'
                          }`}
                        >
                          {lang === 'ar' ? m.ar : m.en}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ stickComboMode: !settings.stickComboMode })
                      }
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        settings.stickComboMode
                          ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {settings.stickComboMode
                        ? lang === 'ar'
                          ? 'كومبو عصي متتالي'
                          : 'Stick Combos ON'
                        : lang === 'ar'
                        ? 'ضربات فردية'
                        : 'Single Strikes'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* TIMING ROPE (Heavy Bag + Orbiting Rope + Coach Sparring Sticks) */}
            {interactiveSubMode === 'timingrope' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Rope Speed Selector */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-[#B45309] ml-1">
                      {lang === 'ar' ? 'سرعة الحبل:' : 'Rope:'}
                    </span>
                    {(
                      [
                        { id: 'slow', ar: 'بطيء', en: 'Slow' },
                        { id: 'medium', ar: 'متوسط', en: 'Medium' },
                        { id: 'fast', ar: 'سريع', en: 'Fast' },
                        { id: 'pro', ar: 'احترافي', en: 'Pro' },
                      ] as { id: TimingRopeSpeed; ar: string; en: string }[]
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ timingRopeSpeed: sp.id })}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          settings.timingRopeSpeed === sp.id
                            ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {lang === 'ar' ? sp.ar : sp.en}
                      </button>
                    ))}
                  </div>

                  {/* Coach Stick Speed Selector */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-[#64748B] ml-1">
                      {lang === 'ar' ? 'العصا:' : 'Sticks:'}
                    </span>
                    {(
                      [
                        { id: 'slow', ar: 'بطيئة', en: 'Slow' },
                        { id: 'medium', ar: 'متوسطة', en: 'Med' },
                        { id: 'fast', ar: 'سريعة', en: 'Fast' },
                      ] as { id: StickSpeedPreset; ar: string; en: string }[]
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stickSpeed: sp.id })}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          settings.stickSpeed === sp.id
                            ? 'bg-[#EF1F1F] border-[#EF1F1F] text-white'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {lang === 'ar' ? sp.ar : sp.en}
                      </button>
                    ))}

                    <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                      {(
                        [
                          { id: 'dodge', ar: 'نطق التفادي', en: 'Dodge' },
                          { id: 'strike', ar: 'نطق الضربة', en: 'Strike' },
                          { id: 'silent', ar: 'صامت', en: 'Silent' },
                        ] as { id: StickAudioMode; ar: string; en: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateSettings({ stickAudioMode: m.id })}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            settings.stickAudioMode === m.id
                              ? 'bg-[#EF1F1F] text-white shadow-sm'
                              : 'text-[#64748B] hover:text-[#0B0D11]'
                          }`}
                        >
                          {lang === 'ar' ? m.ar : m.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2">
                  {lang === 'ar'
                    ? 'الكم الكيس الثقيل في اللحظة التي يبتعد فيها الحبل دون كسر دورانه، وتفادَ عصي المدرب في نفس الوقت!'
                    : 'Punch the heavy bag cleanly while the orbiting rope clears the front lane, and evade coach sticks simultaneously!'}
                </div>
              </>
            )}

            {/* COUNTER */}
            {interactiveSubMode === 'counter' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#475569]">
                    {lang === 'ar'
                      ? '1) تفادَ ضربة العصا ← 2) اضرب الكف المضاد فور ظهوره!'
                      : '1) Evade incoming stick -> 2) Punch the counter focus mitt!'}
                  </p>
                  <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                    {(
                      [
                        { id: 'dodge', ar: 'نطق التفادي', en: 'Dodge' },
                        { id: 'strike', ar: 'نطق الضربة', en: 'Strike' },
                        { id: 'silent', ar: 'صامت', en: 'Silent' },
                      ] as { id: StickAudioMode; ar: string; en: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stickAudioMode: m.id })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          settings.stickAudioMode === m.id
                            ? 'bg-[#EF1F1F] text-white shadow-sm'
                            : 'text-[#64748B] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? m.ar : m.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* COBRA REFLEX BAG */}
            {interactiveSubMode === 'cobra' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0B0D11]">
                    {lang === 'ar'
                      ? 'اضرب كيس الكوبرا ثم تفادَ ارتداده السريع نحو وجهك وردّ بكاونتر!'
                      : 'Strike the spring Cobra Bag, slip its whip rebound, then fire a sharp counter!'}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                    <span className="font-semibold">{lang === 'ar' ? 'سرعة الارتداد' : 'Snap Pace'}</span>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.05}
                      value={settings.tempoSpeed}
                      onChange={(e) =>
                        onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })
                      }
                      className="w-20 accent-[#EF1F1F] cursor-pointer"
                    />
                    <span className="font-mono-tabular font-bold text-[#0B0D11] w-9 text-end">
                      {settings.tempoSpeed.toFixed(2)}x
                    </span>
                  </div>
                </div>
                <div
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                    cameraActive
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  <span className="font-medium">
                    {cameraActive
                      ? lang === 'ar'
                        ? 'الكاميرا نشطة — سدد لكماتك وانزلق برأسك عند الارتداد الأحمر.'
                        : 'Camera Live — Punch on cue and slip/duck when the red rebound halo flashes.'
                      : lang === 'ar'
                      ? 'تدريب واقعي بدون لمس — يمكنك أيضاً فتح الكاميرا لتقييم ضرباتك وتفاديك.'
                      : 'Hands-free reflex rhythm — enable Camera to score real hits & rebound slips.'}
                  </span>
                  {!cameraActive && (
                    <button
                      type="button"
                      onClick={onToggleCamera}
                      className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-[#0B0D11] hover:bg-[#1E293B] text-[11px] font-bold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تفعيل الكاميرا' : 'Enable Cam'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* REACTION BURST (BLAZEPOD) */}
            {interactiveSubMode === 'reaction' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#0B0D11]">
                    {lang === 'ar'
                      ? 'انتظر الشاشة المظلمة ثم انفجر فور الإشارة الضوئية والصوتية (أخضر/أصفر = لكمة | أحمر/أزرق = تفادي)'
                      : 'Wait in standby then explode on the flash & beep (Green/Amber = Strike | Red/Blue = Dodge)'}
                  </span>
                  <div className="flex items-center gap-3 font-mono-tabular font-bold shrink-0">
                    <span className="text-[#059669]">
                      {lang === 'ar' ? 'الأسرع:' : 'Best:'}{' '}
                      {reactionHud.bestReactionMs ? `${reactionHud.bestReactionMs}ms` : '--'}
                    </span>
                    <span className="text-[#0284C7]">
                      {lang === 'ar' ? 'المتوسط:' : 'Avg:'}{' '}
                      {reactionHud.avgReactionMs ? `${reactionHud.avgReactionMs}ms` : '--'}
                    </span>
                  </div>
                </div>
                {!cameraActive && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569]">
                    <span className="font-medium">
                      {lang === 'ar'
                        ? 'لقياس زمن رد فعلك الحقيقي بالميلي ثانية، فعّل الكاميرا الآن.'
                        : 'Enable Camera to clock your real-world reaction time in milliseconds.'}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleCamera}
                      className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-[#0B0D11] hover:bg-[#1E293B] text-[11px] font-bold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تفعيل الكاميرا' : 'Enable Cam'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TACTICS FEINT & DECISION */}
            {interactiveSubMode === 'tactics' && (
              <div className="text-xs text-[#0B0D11] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-center font-semibold">
                {lang === 'ar'
                  ? 'أخضر = اضرب الكف الصحيح | أحمر = تفادَ | أصفر = تراجع للخلف'
                  : 'GREEN = Hit Correct Mitt | RED = Evade / Slip | YELLOW = Pull / Step Back'}
              </div>
            )}

            {/* 3D DOUBLE-END BAG (DUAL ELASTIC CORD TIMING) */}
            {interactiveSubMode === 'doubleend' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2">
                  <span className="text-[11px] font-bold text-[#475569]">
                    {lang === 'ar' ? 'شدّ الحبال المطاطية' : 'Elastic Cord Tension'}
                  </span>
                  <div className="flex items-center gap-1 p-0.5 bg-white border border-[#E2E8F0] rounded-lg">
                    {(
                      [
                        { id: 'loose', ar: 'مرن', en: 'Loose' },
                        { id: 'standard', ar: 'قياسي', en: 'Standard' },
                        { id: 'tight', ar: 'مشدود', en: 'Tight' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ doubleEndTension: t.id })}
                        className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                          settings.doubleEndTension === t.id
                            ? 'bg-[#EF1F1F] text-white'
                            : 'text-[#475569] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? t.ar : t.en}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-center">
                  {cameraActive
                    ? lang === 'ar'
                      ? 'الكاميرا نشطة — سدد لكماتك لتحريك الكرة المزدوجة وتفادَ ارتدادها.'
                      : 'Camera Live — Punch to snap the double-end bag and slip its rebound.'
                    : lang === 'ar'
                    ? 'فعّل الكاميرا ليتفاعل الكيس مع لكماتك الحقيقية أو تدرّب بالإيقاع الصوتي.'
                    : 'Enable Camera for live punch physics or train with audio rhythm cues.'}
                </div>
              </div>
            )}

            {/* 3D SPEED BAG RHYTHM */}
            {interactiveSubMode === 'speedbag' && (
              <div className="text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-center">
                {lang === 'ar'
                  ? 'وجّه لكماتك بإيقاع متناوب (يسار ثم يمين) أمام الكاميرا لرفع سلسلة الإيقاع (BPM).'
                  : 'Throw alternating Left & Right punches on camera to build your Speed Bag BPM streak.'}
              </div>
            )}

            {/* 3D MAIZE / SLIP BAG */}
            {interactiveSubMode === 'slipbag' && (
              <div className="text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-center">
                {lang === 'ar'
                  ? 'تملّص برأسك يميناً ويساراً مع تأرجح الكيس ثم وجّه كاونتر سريع عند مروره في المنتصف.'
                  : 'Slip left and right in rhythm with the swinging maize bag, then snap a counter across center.'}
              </div>
            )}
          </div>
        )}

        {/* SECTION: COMBOS (70-Combo Library + Drill Repeat Mode + Custom Builder) */}
        {section === 'combos' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            {/* Drill Repeat Mode Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ drillEnabled: !settings.drillEnabled })}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    settings.drillEnabled
                      ? 'bg-[#EF1F1F] text-white'
                      : 'bg-white border border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {settings.drillEnabled
                    ? lang === 'ar'
                      ? 'وضع الإتقان: نشط'
                      : 'Drill Mode: ON'
                    : lang === 'ar'
                    ? 'وضع الإتقان: متوقف'
                    : 'Drill Mode: OFF'}
                </button>

                <select
                  value={settings.drillTargetReps}
                  onChange={(e) =>
                    onUpdateSettings({ drillTargetReps: Number(e.target.value) })
                  }
                  className="min-h-[34px] bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1 text-xs font-bold text-[#0B0D11]"
                >
                  {[5, 10, 15, 20].map((r) => (
                    <option key={r} value={r}>
                      {lang === 'ar' ? `${r} تكرارات` : `${r} Reps`}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedComboId === 'auto' ? combos[0]?.id ?? 'auto' : selectedComboId}
                  onChange={(e) => onSelectCombo(e.target.value)}
                  className="min-h-[34px] max-w-[210px] sm:max-w-xs bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1 text-xs font-bold text-[#0B0D11]"
                >
                  {combos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono-tabular font-bold text-[#0284C7]">
                  {lang === 'ar' ? 'الإتقان:' : 'Mastery:'} {drillRepsDone} /{' '}
                  {settings.drillTargetReps}
                </span>
                <button
                  type="button"
                  onClick={onResetDrillReps}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
                >
                  {lang === 'ar' ? 'تصفير' : 'Reset'}
                </button>
              </div>
            </div>

            {/* Custom Combo Builder Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={labName}
                onChange={(e) => onChangeLabName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم كومبو مخصص...' : 'Custom combo name...'}
                className="min-h-[36px] w-32 sm:w-40 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs font-semibold text-[#0B0D11] placeholder-[#94A3B8]"
              />
              <div className="flex-1 min-w-[140px] flex items-center gap-1.5 overflow-x-auto bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 min-h-[36px]">
                {labSequence.length === 0 ? (
                  <span className="text-xs text-[#94A3B8]">
                    {lang === 'ar' ? 'اضغط على الحركات بالأسفل...' : 'Tap moves below...'}
                  </span>
                ) : (
                  labSequence.map((mv, idx) => (
                    <span
                      key={`${mv}-${idx}`}
                      className="text-xs font-bold text-[#EF1F1F] whitespace-nowrap"
                    >
                      {BOXING_MOVES[mv].code}
                      {idx < labSequence.length - 1 ? ' → ' : ''}
                    </span>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={onPlayLabCombo}
                disabled={labSequence.length === 0}
                className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'ar' ? 'عرض' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={onSaveLabCombo}
                disabled={labSequence.length === 0}
                className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={onPopLabMove}
                disabled={labSequence.length === 0}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 border border-[#E2E8F0] text-[#475569] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClearLab}
                disabled={labSequence.length === 0}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl bg-[#F8FAFC] hover:bg-[#FEE2E2] disabled:opacity-40 border border-[#E2E8F0] text-[#475569] hover:text-[#DC2626] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeLabMove && (
              <div className="text-[11px] text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-[#EF1F1F] me-1">
                    {BOXING_MOVES[activeLabMove].code}:
                  </strong>
                  {lang === 'ar'
                    ? BOXING_MOVES[activeLabMove].tipAr
                    : BOXING_MOVES[activeLabMove].tipEn}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[0.4, 0.7, 1.0].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onUpdateSettings({ tempoSpeed: sp })}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono-tabular font-bold cursor-pointer ${
                        Math.abs(settings.tempoSpeed - sp) < 0.06
                          ? 'bg-[#0B0D11] text-white'
                          : 'bg-white border border-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 max-h-24 overflow-y-auto">
              {MOVE_LIST.map((mv) => (
                <button
                  key={mv.id}
                  type="button"
                  onClick={() => onAddLabMove(mv.id)}
                  className="min-h-[36px] flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
                >
                  <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                  <span className="inline-flex items-center font-display font-bold text-[#EF1F1F] shrink-0">
                    <Plus className="w-2.5 h-2.5" />
                    {mv.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SECTION: LIVE HYBRID AI SPARRING */}
        {section === 'sparring' && (
          <div className="pt-2.5 flex flex-col gap-2">
            {/* Archetype Selector + Human Pace Mode + Voice Hint + Tempo */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['outboxer', 'pressure', 'counter'] as const).map((archId) => {
                  const prof = SPARRING_ARCHETYPES[archId];
                  const active = settings.sparringArchetype === archId;
                  return (
                    <button
                      key={archId}
                      type="button"
                      onClick={() => onUpdateSettings({ sparringArchetype: archId })}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EF1F1F] border-[#EF1F1F] text-white shadow-sm'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                      }`}
                    >
                      {lang === 'ar' ? prof.nameAr : prof.nameEn}
                    </button>
                  );
                })}

                {/* 3-Way Realistic Human Pace Toggle */}
                <div className="flex items-center gap-0.5 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                  {(['tactical', 'realistic', 'intense'] as SparringPace[]).map((pid) => {
                    const pcfg = SPARRING_PACE_CONFIG[pid];
                    const active = (settings.sparringPace ?? 'realistic') === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onUpdateSettings({ sparringPace: pid })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0B0D11] text-white shadow-sm'
                            : 'text-[#64748B] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? pcfg.nameAr : pcfg.nameEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ sparringVoiceHint: !settings.sparringVoiceHint })
                  }
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                    settings.sparringVoiceHint
                      ? 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0369A1]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {settings.sparringVoiceHint
                    ? lang === 'ar'
                      ? 'تلميح صوتي: تشغيل'
                      : 'Hints: ON'
                    : lang === 'ar'
                    ? 'قراءة بصرية واقعية'
                    : 'Visual Read (Pro)'}
                </button>
                <div className="flex items-center gap-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                  <input
                    type="range"
                    min={0.65}
                    max={1.35}
                    step={0.05}
                    value={settings.tempoSpeed}
                    onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                    className="w-16 accent-[#EF1F1F] cursor-pointer"
                  />
                  <span className="font-mono-tabular font-bold text-[#0B0D11]">
                    {settings.tempoSpeed.toFixed(2)}x
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Range Tactical Mastery Strip (Dynamic vs Locked Long / Mid / Close) */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#334155]">
                  <Crosshair className="w-3.5 h-3.5 text-[#EF1F1F]" />
                  {lang === 'ar' ? 'نظام المسافات' : 'Range Mastery'}
                </span>
                <div className="flex items-center gap-0.5 p-0.5 bg-white border border-[#E2E8F0] rounded-lg">
                  {(
                    [
                      { id: 'auto', ar: 'ديناميكي', en: 'Dynamic', accent: '#0B0D11' },
                      { id: 'long', ar: 'بعيد', en: 'Long', accent: '#0284C7' },
                      { id: 'mid', ar: 'متوسط', en: 'Mid', accent: '#D97706' },
                      { id: 'close', ar: 'قريب', en: 'Close', accent: '#DC2626' },
                    ] as { id: RangeMasteryMode; ar: string; en: string; accent: string }[]
                  ).map((rm) => {
                    const active = (settings.sparringRangeMode ?? 'auto') === rm.id;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => onUpdateSettings({ sparringRangeMode: rm.id })}
                        style={active ? { backgroundColor: rm.accent } : undefined}
                        className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                          active ? 'text-white shadow-sm' : 'text-[#475569] hover:text-[#0B0D11]'
                        }`}
                      >
                        {lang === 'ar' ? rm.ar : rm.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <span className="text-[11px] font-semibold text-[#475569]">
                {(settings.sparringRangeMode ?? 'auto') === 'auto'
                  ? lang === 'ar'
                    ? 'بعيد: 1-2 · متوسط: 1-2-3 · قريب: أبركت وجسم'
                    : 'Long: 1-2 · Mid: 1-2-3 · Close: Uppercuts & Body'
                  : lang === 'ar'
                  ? RANGE_PROFILES[settings.sparringRangeMode as 'long' | 'mid' | 'close'].cueAr
                  : RANGE_PROFILES[settings.sparringRangeMode as 'long' | 'mid' | 'close'].cueEn}
              </span>
            </div>
          </div>
        )}

        {/* SECTION: HEAD MOVEMENT & FOOTWORK */}
        {section === 'headfoot' && (
          <div className="pt-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                {(
                  [
                    { id: 'both', ar: 'الرأس + القدمين', en: 'Both' },
                    { id: 'head', ar: 'حركة الرأس', en: 'Head Only' },
                    { id: 'foot', ar: 'حركة القدمين', en: 'Footwork Only' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSelectHeadFootFocus(f.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      headFootFocus === f.id
                        ? 'bg-[#EF1F1F] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0B0D11]'
                    }`}
                  >
                    {lang === 'ar' ? f.ar : f.en}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      footworkCompassEnabled: !settings.footworkCompassEnabled,
                    })
                  }
                  className={`min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    settings.footworkCompassEnabled
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  <Compass className={`w-3.5 h-3.5 ${settings.footworkCompassEnabled ? 'text-[#38BDF8]' : ''}`} />
                  <span>{lang === 'ar' ? 'بوصلة 360°' : '360° Compass'}</span>
                </button>
                <div className="flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                  <input
                    type="range"
                    min={0.5}
                    max={1.4}
                    step={0.05}
                    value={settings.tempoSpeed}
                    onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                    className="w-20 accent-[#EF1F1F] cursor-pointer"
                  />
                  <span className="font-mono-tabular font-bold text-[#0B0D11]">
                    {settings.tempoSpeed.toFixed(2)}x
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: DRILLS HUB (Warmup & Jump Rope + Fight IQ Scenarios + Legend Blueprints + Technique Academy) */}
        {section === 'drills' && (
          <DrillsHubPanel
            lang={lang}
            drillsSubTab={drillsSubTab}
            onSelectDrillsSubTab={onSelectDrillsSubTab}
            warmupRoutineId={warmupRoutineId}
            onSelectWarmupRoutine={onSelectWarmupRoutine}
            fightIqScenarioId={fightIqScenarioId}
            onSelectFightIqScenario={onSelectFightIqScenario}
            onTriggerFightIqAction={onTriggerFightIqAction}
            onPreviewAcademyMove={onPreviewAcademyMove}
            activeFighterStyle={settings.fighterStyle}
            onPreviewLegendCombo={onPreviewLegendCombo}
            onLaunchLegendBlueprint={onLaunchLegendBlueprint}
            onApplyLegendStyle={onApplyLegendStyle}
            sessionRunning={sessionRunning}
            onStartSession={onStartSession}
          />
        )}
      </div>
    </div>
  );
}
