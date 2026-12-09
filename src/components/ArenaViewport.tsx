import type { RefObject } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Circle,
  Crosshair,
  Film,
  Flame,
  FlipHorizontal2,
  Headphones,
  Minimize2,
  Moon,
  Play,
  Square,
  Trophy,
  Video,
  VideoOff,
  Zap,
} from 'lucide-react';
import type {
  ArenaTheme,
  CameraPreset,
  CameraTrackerState,
  CobraHudState,
  ConditioningHudState,
  DoubleEndBagHudState,
  FightIqHudState,
  HeadFootHudState,
  HeavyBagHudState,
  HeavyBagPhase,
  Lang,
  MittsHudState,
  MoveId,
  MoveVideoClipInfo,
  ReactionHudState,
  SlipBagHudState,
  SparringCornerAdvice,
  SparringHudState,
  SpeedBagHudState,
  TacticsHudState,
  TimingRopeHudState,
  TrainingMode,
  WarmupHudState,
} from '../types/boxing';
import { BOXING_MOVES, BRAND_ASSETS, HEAVY_BAG_PHASES, TACTICS_SIGNALS } from '../data/boxingData';
import {
  AUDIO_INTENSITY_CONFIG,
  type AudioCoachFocus,
  type AudioCoachIntensity,
} from '../data/audioCoachCues';
import { RANGE_PROFILES, SPARRING_ARCHETYPES } from '../engine/sparringAI';
import { VideoFighterStage } from './VideoFighterStage';
import { FootworkCompass } from './FootworkCompass';

interface ArenaViewportProps {
  canvasMountRef: RefObject<HTMLDivElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
  lang: Lang;
  arenaTheme: ArenaTheme;
  mode: TrainingMode;
  sessionRunning: boolean;
  onToggleSession: () => void;
  isRestPhase: boolean;
  currentRound: number;
  totalRounds: number;
  secondsLeft: number;
  activeComboMoves: Exclude<MoveId, 'idle'>[];
  activeStepIndex: number;
  activeCueTitle: string;
  activeCueSub: string;
  feedbackFlash: { text: string; tone: 'success' | 'danger' | 'neutral' } | null;
  heavyBagPhase: HeavyBagPhase;
  liveStats: {
    strikes: number;
    dodges: number;
    hitsTaken: number;
    bestReactionMs: number | null;
  };
  mittsHud: MittsHudState;
  heavyBagHud: HeavyBagHudState;
  cobraHud: CobraHudState;
  doubleEndHud: DoubleEndBagHudState;
  speedBagHud: SpeedBagHudState;
  slipBagHud: SlipBagHudState;
  timingRopeHud: TimingRopeHudState;
  warmupHud: WarmupHudState;
  fightIqHud: FightIqHudState;
  reactionHud: ReactionHudState;
  conditioningHud: ConditioningHudState;
  tacticsHud: TacticsHudState;
  sparringHud: SparringHudState;
  headFootHud: HeadFootHudState;
  footworkCompassEnabled: boolean;
  cameraState: CameraTrackerState;
  onCalibrateCamera: () => void;
  onStopCamera: () => void;
  customModelName: string | null;
  audioOnlyMode: boolean;
  onExitAudioOnly: () => void;
  audioCoachIntensity: AudioCoachIntensity;
  onChangeAudioCoachIntensity: (v: AudioCoachIntensity) => void;
  audioCoachFocus: AudioCoachFocus;
  onChangeAudioCoachFocus: (v: AudioCoachFocus) => void;
  audioCoachPipEnabled: boolean;
  onToggleAudioCoachPip: () => void;
  audioCoachCueCode: string;
  audioCoachCount: number;
  audioPocketDim: boolean;
  onToggleAudioPocketDim: () => void;
  mirrorView: boolean;
  onToggleMirror: () => void;
  cameraPreset: CameraPreset;
  onTogglePov: () => void;
  tvMode: boolean;
  onExitTvMode: () => void;
  // Video Fighter props
  useVideoFighter: boolean;
  videoClips: Partial<Record<MoveId, MoveVideoClipInfo>>;
  videoActiveMove: MoveId;
  videoMoveNonce: number;
  videoMoveDurationMs: number;
  videoSyncOffsetMs: number;
  videoPackName: string;
  tempoSpeed: number;
  // Pro enhancements: Beat Shadow, Camp Banner, Challenge Banner, Guard Alert, Skeleton Replay
  shadowPaceDelta: number | null;
  activeCampLabel: string | null;
  activeChallengeLabel: string | null;
  activeRestDrill: string | null;
  guardAlertActive: boolean;
  onToggleReplayRecord: () => void;
  onOpenReplayModal: () => void;
  prepCountdown: number | null;
  onSkipPrepCountdown: () => void;
  cornerCoachAdvice: SparringCornerAdvice | null;
  cornerCoachLoading: boolean;
  immersiveActiveRound?: boolean;
}

function formatClock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ArenaViewport({
  canvasMountRef,
  videoRef,
  overlayCanvasRef,
  lang,
  arenaTheme,
  mode,
  sessionRunning,
  onToggleSession,
  isRestPhase,
  currentRound,
  totalRounds,
  secondsLeft,
  activeComboMoves,
  activeStepIndex,
  activeCueTitle,
  activeCueSub,
  feedbackFlash,
  heavyBagPhase,
  liveStats,
  mittsHud,
  heavyBagHud,
  cobraHud,
  doubleEndHud,
  speedBagHud,
  slipBagHud,
  timingRopeHud,
  warmupHud,
  fightIqHud,
  reactionHud,
  conditioningHud,
  tacticsHud,
  sparringHud,
  headFootHud,
  footworkCompassEnabled,
  cameraState,
  onCalibrateCamera,
  onStopCamera,
  customModelName,
  audioOnlyMode,
  onExitAudioOnly,
  audioCoachIntensity,
  onChangeAudioCoachIntensity,
  audioCoachFocus,
  onChangeAudioCoachFocus,
  audioCoachPipEnabled,
  onToggleAudioCoachPip,
  audioCoachCueCode,
  audioCoachCount,
  audioPocketDim,
  onToggleAudioPocketDim,
  mirrorView,
  onToggleMirror,
  cameraPreset,
  onTogglePov,
  tvMode,
  onExitTvMode,
  useVideoFighter,
  videoClips,
  videoActiveMove,
  videoMoveNonce,
  videoMoveDurationMs,
  videoSyncOffsetMs,
  videoPackName,
  tempoSpeed,
  shadowPaceDelta,
  activeCampLabel,
  activeChallengeLabel,
  activeRestDrill,
  guardAlertActive,
  onToggleReplayRecord,
  onOpenReplayModal,
  prepCountdown,
  onSkipPrepCountdown,
  cornerCoachAdvice,
  cornerCoachLoading,
  immersiveActiveRound = false,
}: ArenaViewportProps) {
  const arena = BRAND_ASSETS.arenas[arenaTheme];
  const bagPhaseInfo = HEAVY_BAG_PHASES[heavyBagPhase];

  const accuracy =
    liveStats.dodges + liveStats.hitsTaken > 0
      ? Math.round((liveStats.dodges / (liveStats.dodges + liveStats.hitsTaken)) * 100)
      : 100;

  const isPovInteractive =
    mode === 'mitts' ||
    mode === 'heavybag' ||
    mode === 'cobra' ||
    mode === 'doubleend' ||
    mode === 'speedbag' ||
    mode === 'slipbag' ||
    mode === 'sticks' ||
    mode === 'timingrope' ||
    mode === 'counter' ||
    mode === 'tactics' ||
    mode === 'reaction' ||
    mode === 'conditioning';

  const isFullOverlayStage = mode === 'reaction' || mode === 'conditioning';
  const tacticsSignalInfo = tacticsHud.activeSignal ? TACTICS_SIGNALS[tacticsHud.activeSignal] : null;

  return (
    <div
      className={`${
        tvMode
          ? 'fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-[#06080B]'
          : 'relative flex-1 w-full min-h-[260px] md:min-h-[440px] overflow-hidden bg-[#090B0E]'
      } ${guardAlertActive ? 'ring-4 ring-inset ring-[#EF4444]' : ''}`}
    >
      {/* Arena Backdrop */}
      {!audioOnlyMode && (
        <>
          <img
            src={arena.image}
            alt={lang === 'ar' ? arena.nameAr : arena.nameEn}
            className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(9,11,14,0.16) 0%, rgba(9,11,14,0.68) 68%, rgba(9,11,14,0.94) 100%)',
            }}
          />
        </>
      )}

      {/* 3D WebGL Canvas Mount (hidden when Audio-Only, Video Fighter, or Full-Stage Overlay is active) */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-10 ${
          audioOnlyMode || useVideoFighter || isFullOverlayStage
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
      />

      {/* Custom Video Fighter Stage (replaces 3D Boxer seamlessly when active!) */}
      {!audioOnlyMode && useVideoFighter && !isFullOverlayStage && (
        <VideoFighterStage
          clips={videoClips}
          activeMove={videoActiveMove}
          moveNonce={videoMoveNonce}
          targetDurationMs={videoMoveDurationMs}
          tempoSpeed={tempoSpeed}
          syncOffsetMs={videoSyncOffsetMs}
          mirrorView={mirrorView}
          lang={lang}
          packName={videoPackName}
          hideOverlayBadge={immersiveActiveRound}
        />
      )}

      {/* Full-Viewport BlazePod Reaction Burst Stage */}
      {!audioOnlyMode && mode === 'reaction' && (
        <div
          className={`absolute inset-0 z-15 flex flex-col items-center justify-center p-6 text-center transition-colors duration-100 ${
            reactionHud.phase === 'burst'
              ? reactionHud.tone === 'green'
                ? 'bg-[#059669]/95'
                : reactionHud.tone === 'red'
                ? 'bg-[#DC2626]/95'
                : reactionHud.tone === 'blue'
                ? 'bg-[#0284C7]/95'
                : 'bg-[#D97706]/95'
              : 'bg-[#070A10]/94'
          }`}
        >
          {reactionHud.phase === 'burst' ? (
            <div className="flex flex-col items-center gap-3 animate-pulse">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/35 border border-white/30 text-xs sm:text-sm font-bold uppercase tracking-widest text-white">
                <Zap className="w-4 h-4 fill-current" />
                <span>
                  {reactionHud.actionType === 'strike'
                    ? lang === 'ar'
                      ? 'اضرب الآن!'
                      : 'STRIKE NOW!'
                    : lang === 'ar'
                    ? 'تفادَ الآن!'
                    : 'DODGE NOW!'}
                </span>
              </div>
              <div className="text-3xl sm:text-5xl md:text-6xl font-display font-black text-white drop-shadow-lg tracking-wide">
                {lang === 'ar' ? reactionHud.promptAr : reactionHud.promptEn}
              </div>
            </div>
          ) : reactionHud.phase === 'waiting' ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-20 h-20 rounded-full border-4 border-white/15 border-t-[#F59E0B] animate-spin" />
              <div className="text-xl sm:text-2xl font-bold text-white">
                {lang === 'ar' ? 'استعد... انتظر الإشارة!' : 'Stay Loose... Wait for Signal!'}
              </div>
              {reactionHud.lastReactionMs !== null && (
                <div className="font-mono-tabular text-sm font-bold text-[#10B981]">
                  {lang === 'ar'
                    ? `آخر رد فعل: ${reactionHud.lastReactionMs} ms`
                    : `Last Reaction: ${reactionHud.lastReactionMs} ms`}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 max-w-md">
              <div className="w-16 h-16 rounded-2xl bg-[#DC2626]/20 border border-[#DC2626]/50 flex items-center justify-center">
                <Zap className="w-8 h-8 text-[#F59E0B]" />
              </div>
              <div className="text-xl sm:text-2xl font-bold text-white">
                {lang === 'ar' ? 'تدريب انفجار رد الفعل (BlazePod)' : 'BlazePod Reaction Burst'}
              </div>
              <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                {lang === 'ar'
                  ? 'اضغط «ابدأ» وانتظر الإشارة الضوئية والصوتية المفاجئة لقياس سرعة استجابتك الحقيقية بالميلي ثانية.'
                  : 'Press Start and react explosively to sudden visual & audio bursts to clock your true reaction time.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Full-Viewport Jump Rope & HIIT Tabata Conditioning Stage */}
      {!audioOnlyMode && mode === 'conditioning' && (
        <div className="absolute inset-0 z-15 bg-[#080B12]/94 flex flex-col items-center justify-center p-6 text-center gap-4">
          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg border text-xs sm:text-sm font-bold tracking-wider uppercase ${
              conditioningHud.isWork
                ? 'bg-[#DC2626]/25 border-[#EF4444] text-[#FEE2E2]'
                : 'bg-[#0369A1]/25 border-[#38BDF8] text-[#E0F2FE]'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>
              {conditioningHud.preset === 'jumprope'
                ? lang === 'ar'
                  ? 'إحماء نط الحبل'
                  : 'JUMP ROPE WARM-UP'
                : conditioningHud.preset === 'cooldown'
                ? lang === 'ar'
                  ? 'تهدئة وتمدد'
                  : 'COOLDOWN STRETCH'
                : conditioningHud.isWork
                ? lang === 'ar'
                  ? 'عمل بأقصى جهد — WORK'
                  : 'ALL-OUT WORK'
                : lang === 'ar'
                ? 'راحة سريعة — REST'
                : 'QUICK REST'}
            </span>
          </div>

          <div className="text-2xl sm:text-4xl md:text-5xl font-display font-black text-white max-w-xl leading-tight">
            {lang === 'ar' ? conditioningHud.exerciseAr : conditioningHud.exerciseEn}
          </div>

          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md">
            {lang === 'ar' ? conditioningHud.subCueAr : conditioningHud.subCueEn}
          </p>

          <div className="font-mono-tabular text-5xl sm:text-6xl font-black text-[#F59E0B]">
            {formatClock(conditioningHud.intervalLeft)}
          </div>

          <div className="w-full max-w-md space-y-1.5">
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  conditioningHud.isWork ? 'bg-[#EF4444]' : 'bg-[#38BDF8]'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      (conditioningHud.intervalLeft / Math.max(1, conditioningHud.intervalTotal)) * 100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#94A3B8]">
              <span>
                {lang === 'ar'
                  ? `المرحلة ${conditioningHud.stepIndex + 1} / ${conditioningHud.totalSteps}`
                  : `Interval ${conditioningHud.stepIndex + 1} / ${conditioningHud.totalSteps}`}
              </span>
              <span className="text-[#10B981] font-bold">
                ~{Math.round(conditioningHud.caloriesKcal)} kcal
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Eyes-Closed Audio Reaction Coach (OLED Pure-Black Battery Saver + Pocket Dim) */}
      {audioOnlyMode && (
        <div
          onClick={() => {
            if (audioPocketDim) onToggleAudioPocketDim();
          }}
          className="absolute inset-0 z-20 bg-black flex flex-col items-center justify-between p-4 sm:p-6 text-center select-none overflow-y-auto"
        >
          {/* Top Status Row */}
          <div
            className={`w-full max-w-md flex items-center justify-between gap-2 transition-opacity duration-300 ${
              audioPocketDim ? 'opacity-15 pointer-events-none' : 'opacity-100'
            }`}
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10B981]">
              <Headphones className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'مدرب الاستجابة بالأذن فقط' : 'Eyes-Closed Audio Coach'}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#94A3B8]">
              <BatteryCharging className="w-3.5 h-3.5 text-[#10B981]" />
              <span>
                {isRestPhase
                  ? lang === 'ar'
                    ? 'استراحة'
                    : 'Rest'
                  : `${lang === 'ar' ? 'جولة' : 'R'} ${currentRound}/${totalRounds}`}
              </span>
            </div>
          </div>

          {/* Center Giant Clock & Live Corner Callout */}
          <div
            className={`flex flex-col items-center gap-2.5 my-auto py-3 transition-opacity duration-300 ${
              audioPocketDim ? 'opacity-20' : 'opacity-100'
            }`}
          >
            <div
              className={`font-mono-tabular text-6xl sm:text-7xl font-black tracking-tight ${
                isRestPhase
                  ? 'text-[#38BDF8]'
                  : !isRestPhase && secondsLeft <= 30 && sessionRunning
                  ? 'text-[#EF4444]'
                  : 'text-white'
              }`}
            >
              {formatClock(secondsLeft)}
            </div>

            {!isRestPhase && secondsLeft <= 30 && sessionRunning && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7F1D1D]/60 border border-[#EF4444]/60 text-xs font-black text-[#FCA5A5]">
                <Flame className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>
                  {lang === 'ar' ? 'انفجار آخر 30 ثانية!' : 'FINAL 30s CHAMPIONSHIP FLURRY!'}
                </span>
              </div>
            )}

            {audioCoachCueCode && (
              <div className="font-display text-3xl sm:text-5xl font-black tracking-wider text-[#F59E0B] mt-1">
                {audioCoachCueCode}
              </div>
            )}

            <div className="text-base sm:text-xl font-bold text-white/90 max-w-md">
              {activeCueTitle}
            </div>

            <div className="text-xs font-mono-tabular text-[#64748B]">
              {lang === 'ar' ? `عدد النداءات: ${audioCoachCount}` : `Callouts: ${audioCoachCount}`}
            </div>

            {audioPocketDim && (
              <p className="mt-3 text-xs font-semibold text-[#94A3B8]">
                {lang === 'ar'
                  ? 'وضع التعتيم نشط — المس الشاشة لإعادة الإضاءة'
                  : 'Pocket Dim Active — Tap anywhere to wake'}
              </p>
            )}
          </div>

          {/* Bottom Controls (Hidden when Pocket Dimmed) */}
          <div
            className={`w-full max-w-md space-y-2.5 transition-opacity duration-300 ${
              audioPocketDim ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Intensity & Focus Selectors */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10">
                {(['steady', 'sharp', 'war'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeAudioCoachIntensity(lvl)}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                      audioCoachIntensity === lvl
                        ? lvl === 'war'
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-white text-black'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {lang === 'ar'
                      ? AUDIO_INTENSITY_CONFIG[lvl].nameAr
                      : AUDIO_INTENSITY_CONFIG[lvl].nameEn}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10">
                {(
                  [
                    { id: 'all', ar: 'شامل', en: 'All' },
                    { id: 'combos', ar: 'كومبو', en: 'Combos' },
                    { id: 'defense', ar: 'دفاع وكاونتر', en: 'Defense' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangeAudioCoachFocus(f.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                      audioCoachFocus === f.id
                        ? 'bg-[#F59E0B] text-black'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {lang === 'ar' ? f.ar : f.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onToggleSession}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                  sessionRunning
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    : 'bg-[#10B981] hover:bg-[#059669] text-black'
                }`}
              >
                {sessionRunning ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>
                  {sessionRunning
                    ? lang === 'ar'
                      ? 'إيقاف الجولة'
                      : 'Pause'
                    : lang === 'ar'
                    ? 'ابدأ التدريب الصوتي'
                    : 'Start Audio Round'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleAudioCoachPip}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  audioCoachPipEnabled
                    ? 'bg-[#1E293B] border-[#38BDF8]/50 text-[#38BDF8]'
                    : 'bg-white/[0.05] border-white/10 text-[#94A3B8]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'نغمة التنبيه' : 'Alert Pip'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAudioPocketDim}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/12 text-xs font-bold text-[#E2E8F0] cursor-pointer"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تعتيم للجيب' : 'Pocket Dim'}</span>
              </button>

              <button
                type="button"
                onClick={onExitAudioOnly}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#161B26] hover:bg-[#1E2534] border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'العودة للعرض المرئي' : 'Visual Stage'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Strip (hidden during immersive active round since instructions & stats live cleanly above the stage!) */}
      {!audioOnlyMode && !immersiveActiveRound && (
        <div
          className={`absolute inset-x-2.5 sm:inset-x-4 md:inset-x-8 z-20 flex flex-col gap-2 pointer-events-none ${
            tvMode ? 'top-4 md:top-6' : 'top-2.5 md:top-4'
          }`}
        >
          <div className="flex items-start justify-between gap-2 md:gap-4">
            {/* Round Clock */}
            <div className="bg-[#0B0F17]/88 backdrop-blur-md border border-white/[0.1] rounded-2xl px-3.5 py-2 md:px-4.5 md:py-2.5 shadow-lg pointer-events-auto">
              <div className="flex items-center gap-1.5 text-[11px] md:text-xs text-[#94A3B8]">
                <span>
                  {isRestPhase
                    ? lang === 'ar'
                      ? 'استراحة'
                      : 'Rest'
                    : lang === 'ar'
                    ? `الجولة ${currentRound} / ${totalRounds}`
                    : `Round ${currentRound} / ${totalRounds}`}
                </span>
                {customModelName && !isPovInteractive && !useVideoFighter && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#F59E0B] truncate max-w-[90px]">{customModelName}</span>
                  </>
                )}
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span
                  className={`font-mono-tabular font-bold tracking-tight ${
                    tvMode ? 'text-4xl sm:text-6xl' : 'text-2xl sm:text-3xl md:text-4xl'
                  } ${
                    isRestPhase
                      ? 'text-[#38BDF8]'
                      : secondsLeft <= 10 && sessionRunning
                      ? 'text-[#EF4444]'
                      : 'text-white'
                  }`}
                >
                  {formatClock(secondsLeft)}
                </span>
                {mode === 'heavybag' && (
                  <span
                    className="text-[11px] sm:text-xs font-bold"
                    style={{ color: bagPhaseInfo.accentHex }}
                  >
                    {lang === 'ar' ? bagPhaseInfo.nameAr : bagPhaseInfo.nameEn}
                  </span>
                )}
              </div>
            </div>

            {/* Center Cue & Combo Strip (Desktop + TV Mode) */}
            <div
              className={`${
                tvMode ? 'flex' : 'hidden md:flex'
              } flex-col items-center bg-[#0B0F17]/88 backdrop-blur-md border border-white/[0.1] rounded-2xl px-5 py-2.5 max-w-lg shadow-lg pointer-events-auto`}
            >
              <div
                className={`font-bold text-white tracking-wide truncate max-w-full ${
                  tvMode ? 'text-xl sm:text-2xl' : 'text-sm'
                }`}
              >
                {activeCueTitle}
              </div>
              {activeComboMoves.length > 0 ? (
                <div className="flex items-center gap-1.5 mt-1 flex-wrap justify-center">
                  {activeComboMoves.map((mv, idx) => {
                    const moveDef = BOXING_MOVES[mv];
                    const isCurrent = idx === activeStepIndex;
                    const isDone = idx < activeStepIndex;
                    return (
                      <span key={`${mv}-${idx}`} className="inline-flex items-center gap-1.5">
                        <span
                          className={`font-display font-bold transition-colors ${
                            tvMode ? 'text-2xl' : 'text-base'
                          } ${
                            isCurrent
                              ? 'text-[#F59E0B]'
                              : isDone
                              ? 'text-[#10B981]'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          {moveDef.code}
                        </span>
                        {idx < activeComboMoves.length - 1 && (
                          <span className="text-white/20 text-xs">-</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] mt-0.5 truncate max-w-[360px]">
                  {activeCueSub}
                </p>
              )}
            </div>

            {/* Mode-Specific Live Scoreboard */}
            <div className="bg-[#0B0F17]/88 backdrop-blur-md border border-white/[0.1] rounded-2xl px-3.5 py-2 md:px-4.5 md:py-2.5 shadow-lg pointer-events-auto">
              {mode === 'mitts' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'إصاباتك' : 'Hits'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {mittsHud.hits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'الكومبو' : 'Combos'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {mittsHud.combosCompleted}
                    </div>
                  </div>
                </div>
              ) : mode === 'heavybag' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'اللكمات' : 'Strikes'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {heavyBagHud.strikes}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'التبديلات' : 'Switches'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {heavyBagHud.switches}
                    </div>
                  </div>
                </div>
              ) : mode === 'tactics' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'صحيح' : 'OK'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {tacticsHud.correct}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'السلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {tacticsHud.streak}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'النقاط' : 'Pts'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {tacticsHud.points}
                    </div>
                  </div>
                </div>
              ) : mode === 'headfoot' ? (
                <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {headFootHud.streak}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'نقاط' : 'Pts'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {headFootHud.points}
                    </div>
                  </div>
                </div>
              ) : mode === 'sparring' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'إصاباتك' : 'Your Hits'}</div>
                    <div className="font-mono-tabular text-base font-black text-[#10B981]">
                      {sparringHud.playerHits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'إصاباته' : 'Opp Hits'}</div>
                    <div className="font-mono-tabular text-base font-black text-[#EF4444]">
                      {sparringHud.oppHits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'النقاط' : 'Pts'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {sparringHud.score}
                    </div>
                  </div>
                </div>
              ) : mode === 'cobra' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'إصابات' : 'Hits'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {cobraHud.hits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'تفادي' : 'Slips'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {cobraHud.slips}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {cobraHud.streak}
                    </div>
                  </div>
                </div>
              ) : mode === 'doubleend' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'إصابات' : 'Snaps'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {doubleEndHud.hits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'تفادي' : 'Slips'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {doubleEndHud.slips}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {doubleEndHud.streak}
                    </div>
                  </div>
                </div>
              ) : mode === 'speedbag' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'ضربات' : 'Hits'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {speedBagHud.hits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'إيقاع' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {speedBagHud.streak}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>BPM</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {speedBagHud.bpm || '--'}
                    </div>
                  </div>
                </div>
              ) : mode === 'slipbag' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'تملّص' : 'Slips'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {slipBagHud.slips}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'كاونتر' : 'Counters'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {slipBagHud.counters}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {slipBagHud.streak}
                    </div>
                  </div>
                </div>
              ) : mode === 'timingrope' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'نظيفة' : 'Clean'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {timingRopeHud.cleanHits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'كسر حبل' : 'Breaks'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#EF4444]">
                      {timingRopeHud.ropeBreaks}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'تفادي' : 'Dodges'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#38BDF8]">
                      {timingRopeHud.stickDodges}
                    </div>
                  </div>
                </div>
              ) : mode === 'warmup' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'المرحلة' : 'Step'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {warmupHud.stepIndex + 1}/{warmupHud.totalSteps}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>BPM</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {warmupHud.bpm}
                    </div>
                  </div>
                </div>
              ) : mode === 'fightiq' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'النقاط' : 'Score'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {fightIqHud.score}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {fightIqHud.streak}
                    </div>
                  </div>
                </div>
              ) : mode === 'reaction' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'الإشارات' : 'Bursts'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {reactionHud.burstsDone}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'الأسرع' : 'Best'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {reactionHud.bestReactionMs ? `${reactionHud.bestReactionMs}ms` : '--'}
                    </div>
                  </div>
                </div>
              ) : mode === 'conditioning' ? (
                <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'المرحلة' : 'Step'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {conditioningHud.stepIndex + 1}/{conditioningHud.totalSteps}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'حرق' : 'Burn'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {Math.round(conditioningHud.caloriesKcal)} kcal
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'اللكمات' : 'Strikes'}</div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {liveStats.strikes}
                    </div>
                  </div>
                  {(mode === 'sticks' || mode === 'counter') && (
                    <>
                      <div className="h-6 w-px bg-white/10" />
                      <div>
                        <div>{lang === 'ar' ? 'الدقة' : 'Acc'}</div>
                        <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                          {accuracy}%
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Compact Active Cue Bar */}
          {!tvMode && (
            <div className="md:hidden bg-[#0C1017]/90 border border-white/[0.1] rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 pointer-events-auto">
              <span className="text-xs font-bold text-white truncate">{activeCueTitle}</span>
              {activeComboMoves.length > 0 && (
                <div className="flex items-center gap-1 shrink-0">
                  {activeComboMoves.slice(0, 6).map((mv, idx) => (
                    <span
                      key={`${mv}-${idx}`}
                      className={`font-display text-sm font-bold ${
                        idx === activeStepIndex
                          ? 'text-[#F59E0B]'
                          : idx < activeStepIndex
                          ? 'text-[#10B981]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {BOXING_MOVES[mv].code}
                      {idx < Math.min(activeComboMoves.length, 6) - 1 ? '-' : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Camp / Active Challenge / Rest Conditioning / Beat Your Shadow Strip */}
          {(activeCampLabel ||
            activeChallengeLabel ||
            (sessionRunning && !isRestPhase && shadowPaceDelta !== null)) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
              {activeCampLabel && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1A1418]/92 border border-[#F59E0B]/45 text-[11px] font-bold text-[#FEF3C7]">
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{activeCampLabel}</span>
                </div>
              )}
              {activeChallengeLabel && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2A1215]/95 border border-[#EF4444]/60 text-[11px] font-bold text-[#FEE2E2]">
                  <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{activeChallengeLabel}</span>
                </div>
              )}
              {isRestPhase && activeRestDrill && (
                <div className="px-3 py-1 rounded-lg bg-[#0C1D2E]/95 border border-[#38BDF8]/50 text-[11px] font-bold text-[#E0F2FE]">
                  {activeRestDrill}
                </div>
              )}
              {sessionRunning && !isRestPhase && shadowPaceDelta !== null && (
                <div
                  className={`px-3 py-1 rounded-lg border text-[11px] font-mono-tabular font-bold ${
                    shadowPaceDelta >= 0
                      ? 'bg-[#064E3B]/90 border-[#10B981]/50 text-[#ECFDF5]'
                      : 'bg-[#78350F]/90 border-[#F59E0B]/50 text-[#FEF3C7]'
                  }`}
                >
                  {shadowPaceDelta >= 0
                    ? lang === 'ar'
                      ? `أمام ظلك +${shadowPaceDelta} لكمة/د`
                      : `Ahead of Shadow +${shadowPaceDelta}/m`
                    : lang === 'ar'
                    ? `خلف ظلك ${shadowPaceDelta} لكمة/د`
                    : `Behind Shadow ${shadowPaceDelta}/m`}
                </div>
              )}
            </div>
          )}

          {/* Cobra Reflex Bag Rebound Warning Banner */}
          {mode === 'cobra' && cobraHud.phase === 'rebound' && (
            <div className="max-w-sm mx-auto inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-xl bg-[#7F1D1D]/95 border border-[#EF4444] text-xs sm:text-sm font-bold text-white animate-pulse pointer-events-auto">
              <AlertTriangle className="w-4 h-4 text-[#FEF08A]" />
              <span>
                {lang === 'ar'
                  ? 'الكوبرا مرتدة نحوك — انزلق أو انخفض الآن!'
                  : 'Cobra Whipping Back — SLIP / DUCK NOW!'}
              </span>
            </div>
          )}

          {/* Tactics Feint Color Signal Banner */}
          {mode === 'tactics' && tacticsSignalInfo && (
            <div
              className={`max-w-md mx-auto px-4 py-1.5 rounded-xl border text-center text-xs sm:text-sm font-bold pointer-events-auto ${
                tacticsSignalInfo.tone === 'green'
                  ? 'bg-[#064E3B]/92 border-[#10B981] text-[#ECFDF5]'
                  : tacticsSignalInfo.tone === 'red'
                  ? 'bg-[#7F1D1D]/92 border-[#EF4444] text-[#FEF2F2]'
                  : 'bg-[#78350F]/92 border-[#F59E0B] text-[#FEF3C7]'
              }`}
            >
              {lang === 'ar' ? tacticsSignalInfo.labelAr : tacticsSignalInfo.labelEn}
            </div>
          )}

          {/* AI Corner Coach Between-Rounds Briefing Card */}
          {isRestPhase && (cornerCoachLoading || cornerCoachAdvice) && (
            <div className="max-w-xl mx-auto w-full bg-[#0C1322]/95 border border-[#38BDF8]/45 rounded-2xl px-4 py-3 space-y-2 pointer-events-auto shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#38BDF8]">
                  {lang === 'ar'
                    ? 'مدرب الزاوية الذكي — تعليمات الجولة القادمة'
                    : 'AI Corner Coach — Next Round Adjustments'}
                </span>
                {cornerCoachAdvice && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/10 text-[#CBD5E1]">
                    {cornerCoachAdvice.source === 'gemini'
                      ? lang === 'ar'
                        ? 'ذكاء سحابي AI'
                        : 'Cloud AI'
                      : lang === 'ar'
                      ? 'محرك محلي أوفلاين'
                      : 'Offline Tactical'}
                  </span>
                )}
              </div>
              {cornerCoachLoading ? (
                <div className="text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'جاري تحليل أداء الجولة وإعداد خطة الجولة القادمة...'
                    : 'Analyzing round telemetry and preparing next-round tactics...'}
                </div>
              ) : cornerCoachAdvice ? (
                <div className="space-y-1.5 text-xs">
                  <p className="text-white leading-relaxed font-medium">
                    {lang === 'ar' ? cornerCoachAdvice.adviceAr : cornerCoachAdvice.adviceEn}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-[#10B981]/18 border border-[#10B981]/35 text-[#A7F3D0] font-semibold">
                      {lang === 'ar' ? 'التركيز:' : 'Focus:'}{' '}
                      {lang === 'ar' ? cornerCoachAdvice.drillFocusAr : cornerCoachAdvice.drillFocusEn}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#FDE68A] font-semibold">
                      {lang === 'ar'
                        ? cornerCoachAdvice.aiAdjustmentAr
                        : cornerCoachAdvice.aiAdjustmentEn}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Corner Viewport Controls (hidden during active full-screen round so zero buttons cover the fighter) */}
      {!audioOnlyMode && (!immersiveActiveRound || tvMode) && (
        <div className="absolute bottom-3 md:bottom-auto md:top-24 start-3 md:start-8 z-20 flex items-center gap-1.5">
          {tvMode ? (
            <>
              <button
                type="button"
                onClick={onExitTvMode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/20 text-xs font-bold text-white cursor-pointer"
              >
                <Minimize2 className="w-4 h-4 text-[#38BDF8]" />
                <span>{lang === 'ar' ? 'خروج من TV' : 'Exit TV'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleSession}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer ${
                  sessionRunning ? 'bg-[#272B36]' : 'bg-[#DC2626]'
                }`}
              >
                {sessionRunning ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{sessionRunning ? (lang === 'ar' ? 'إيقاف' : 'Stop') : lang === 'ar' ? 'ابدأ' : 'Start'}</span>
              </button>
            </>
          ) : (
            <>
              {!isPovInteractive && !useVideoFighter && (
                <button
                  type="button"
                  onClick={onTogglePov}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                    cameraPreset === 'pov'
                      ? 'bg-[#DC2626] border-[#EF4444] text-white'
                      : 'bg-[#0C1017]/90 border-white/12 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'منظور الخصم' : 'Opponent POV'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMirror}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  mirrorView
                    ? 'bg-[#F59E0B] border-[#FBBF24] text-[#090B0E]'
                    : 'bg-[#0C1017]/90 border-white/12 text-[#CBD5E1] hover:text-white'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'عكس' : 'Mirror'}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Slim Bottom Sparring Chin & Tactical Strip (hidden during active full-screen round) */}
      {mode === 'sparring' && !isRestPhase && !audioOnlyMode && !immersiveActiveRound && (
        <div className="absolute bottom-12 md:bottom-14 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg z-10 pointer-events-none">
          <div className="bg-[#0B0F17]/92 border border-white/[0.12] rounded-xl px-3 py-1.5 space-y-1.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <span className="px-1.5 py-0.5 rounded bg-[#DC2626]/20 border border-[#DC2626]/35 font-bold text-[#FCA5A5] shrink-0">
                  {lang === 'ar'
                    ? SPARRING_ARCHETYPES[sparringHud.archetype].nameAr
                    : SPARRING_ARCHETYPES[sparringHud.archetype].nameEn}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded border font-bold shrink-0"
                  style={{
                    color: RANGE_PROFILES[sparringHud.range].colorHex,
                    borderColor: `${RANGE_PROFILES[sparringHud.range].colorHex}55`,
                    backgroundColor: `${RANGE_PROFILES[sparringHud.range].colorHex}1A`,
                  }}
                >
                  {lang === 'ar'
                    ? RANGE_PROFILES[sparringHud.range].nameAr
                    : RANGE_PROFILES[sparringHud.range].nameEn}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/35 font-mono-tabular font-bold text-[#FDE68A] shrink-0">
                  {lang === 'ar' ? 'الحكام' : 'Judges'} {sparringHud.playerRoundScore}-{sparringHud.oppRoundScore}
                </span>
                {sparringHud.rangeTotalStrikes > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#0C263B]/80 border border-[#38BDF8]/35 font-mono-tabular font-bold text-[#BAE6FD] shrink-0">
                    {lang === 'ar' ? 'دقة المدى' : 'Range'} {sparringHud.rangeAccuracy}%
                  </span>
                )}
                {sparringHud.comboChain >= 2 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 border border-[#10B981]/40 font-mono-tabular font-black text-[#6EE7B7] shrink-0">
                    ×{sparringHud.comboChain}
                  </span>
                )}
              </div>
              <span
                className={`font-bold shrink-0 ${
                  sparringHud.phase === 'stunned'
                    ? 'text-[#F59E0B]'
                    : sparringHud.phase === 'counter_window'
                    ? 'text-[#10B981]'
                    : sparringHud.phase === 'feint' ||
                      sparringHud.phase === 'footwork' ||
                      sparringHud.phase === 'shell_guard' ||
                      sparringHud.phase === 'opp_evade'
                    ? 'text-[#38BDF8]'
                    : sparringHud.phase === 'telegraph'
                    ? 'text-[#EF4444]'
                    : 'text-[#94A3B8]'
                }`}
              >
                {sparringHud.phase === 'stunned'
                  ? lang === 'ar'
                    ? 'مترنّح!'
                    : 'ROCKED!'
                  : sparringHud.phase === 'counter_window'
                  ? lang === 'ar'
                    ? 'ثغرة كاونتر!'
                    : 'OPEN!'
                  : sparringHud.phase === 'feint'
                  ? lang === 'ar'
                    ? 'خدعة!'
                    : 'FEINT!'
                  : sparringHud.phase === 'shell_guard'
                  ? lang === 'ar'
                    ? 'صدّة عالية'
                    : 'HIGH SHELL'
                  : sparringHud.phase === 'footwork'
                  ? lang === 'ar'
                    ? 'حركة قدمين'
                    : 'FOOTWORK'
                  : sparringHud.phase === 'opp_evade'
                  ? lang === 'ar'
                    ? 'تفادى ضربتك'
                    : 'EVADED'
                  : sparringHud.phase === 'opp_block'
                  ? lang === 'ar'
                    ? 'صدّ الخصم'
                    : 'BLOCKED'
                  : sparringHud.phase === 'telegraph'
                  ? lang === 'ar'
                    ? 'هجوم قادم'
                    : 'INCOMING'
                  : lang === 'ar'
                  ? 'حراسة حيّة'
                  : 'LIVE GUARD'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between text-[10px] font-semibold mb-0.5">
                  <span className="text-[#10B981]">{lang === 'ar' ? 'تماسكك' : 'Your Chin'}</span>
                  <span className="font-mono-tabular text-white">{sparringHud.playerHp}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-200"
                    style={{ width: `${Math.max(0, sparringHud.playerHp)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] font-semibold mb-0.5">
                  <span className="text-[#EF4444]">
                    {lang === 'ar' ? 'تماسك الخصم' : 'Opponent Chin'}
                  </span>
                  <span className="font-mono-tabular text-white">{sparringHud.opponentHp}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-200"
                    style={{ width: `${Math.max(0, sparringHud.opponentHp)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Guided Warmup / Jump Rope / Cool-Down Compact Bottom Stage Card */}
      {mode === 'warmup' && !audioOnlyMode && !immersiveActiveRound && (
        <div className="absolute bottom-12 md:bottom-14 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg z-10 pointer-events-none">
          <div className="bg-[#0B0F17]/88 backdrop-blur-md border border-white/[0.12] rounded-xl px-3.5 py-2.5 space-y-1.5 shadow-xl">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white truncate">
                {lang === 'ar' ? warmupHud.titleAr : warmupHud.titleEn}
              </span>
              <span className="font-mono-tabular font-bold text-[#F59E0B] shrink-0">
                {formatClock(warmupHud.stepTimeLeft)} · {warmupHud.bpm} BPM
              </span>
            </div>
            <p className="text-[11px] text-[#CBD5E1] leading-snug">
              {lang === 'ar' ? warmupHud.cueAr : warmupHud.cueEn}
            </p>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#10B981] transition-all duration-300"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      (warmupHud.stepTimeLeft / Math.max(1, warmupHud.stepDuration)) * 100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fight IQ Live Scenario Prompt Strip (Positioned at bottom so 3D opponent face stays clear!) */}
      {mode === 'fightiq' && !audioOnlyMode && !immersiveActiveRound && (
        <div className="absolute bottom-12 md:bottom-14 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg z-10 pointer-events-none">
          <div
            className={`backdrop-blur-md border rounded-xl px-3.5 py-2 space-y-1 shadow-xl transition-colors ${
              fightIqHud.phase === 'success'
                ? 'bg-[#064E3B]/90 border-[#10B981]'
                : fightIqHud.phase === 'miss'
                ? 'bg-[#7F1D1D]/90 border-[#EF4444]'
                : 'bg-[#0B0F17]/88 border-[#38BDF8]/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white truncate">
                {lang === 'ar' ? fightIqHud.promptAr : fightIqHud.promptEn}
              </span>
              {fightIqHud.expectedActionLabelAr && (
                <span className="text-[11px] font-bold text-[#F59E0B] shrink-0">
                  {lang === 'ar'
                    ? fightIqHud.expectedActionLabelAr
                    : fightIqHud.expectedActionLabelEn}
                </span>
              )}
            </div>
            {fightIqHud.feedbackAr && (
              <div className="text-[11px] font-semibold text-[#E2E8F0]">
                {lang === 'ar' ? fightIqHud.feedbackAr : fightIqHud.feedbackEn}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 360° Footwork & Angle Compass HUD */}
      {mode === 'headfoot' && footworkCompassEnabled && !audioOnlyMode && (
        <div className="absolute bottom-14 md:bottom-28 end-3 md:end-8 z-20 pointer-events-none">
          <FootworkCompass
            lang={lang}
            activeMove={headFootHud.activeMove}
            streak={headFootHud.streak}
          />
        </div>
      )}

      {/* Transient Feedback Banner (moved to dedicated top bar during immersive active round!) */}
      {feedbackFlash && !audioOnlyMode && !immersiveActiveRound && (
        <div className="absolute top-28 md:top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold border whitespace-nowrap ${
              feedbackFlash.tone === 'success'
                ? 'bg-[#064E3B]/95 border-[#10B981]/50 text-[#ECFDF5]'
                : feedbackFlash.tone === 'danger'
                ? 'bg-[#7F1D1D]/95 border-[#EF4444]/50 text-[#FEF2F2]'
                : 'bg-[#181C24]/95 border-white/15 text-white'
            }`}
          >
            {feedbackFlash.text}
          </div>
        </div>
      )}

      {/* Between-Rounds Rest Corner Advice during Immersive Active Round */}
      {immersiveActiveRound && isRestPhase && !audioOnlyMode && (cornerCoachLoading || cornerCoachAdvice || activeRestDrill) && (
        <div className="absolute inset-x-3 bottom-4 max-w-xl mx-auto z-20 bg-[#0C1322]/95 border border-[#38BDF8]/45 rounded-2xl px-4 py-3 space-y-1.5 shadow-2xl">
          {activeRestDrill && (
            <p className="text-xs font-bold text-[#38BDF8]">{activeRestDrill}</p>
          )}
          {cornerCoachLoading ? (
            <p className="text-xs text-[#94A3B8]">
              {lang === 'ar'
                ? 'جاري تحليل أداء الجولة وإعداد تعليمات الجولة القادمة...'
                : 'Analyzing round and preparing next-round tactics...'}
            </p>
          ) : cornerCoachAdvice ? (
            <p className="text-xs text-white leading-relaxed">
              {lang === 'ar' ? cornerCoachAdvice.adviceAr : cornerCoachAdvice.adviceEn}
            </p>
          ) : null}
        </div>
      )}

      {/* 5-Second Camera Get-Ready Countdown Overlay */}
      {prepCountdown !== null && prepCountdown > 0 && !audioOnlyMode && (
        <div className="absolute inset-0 z-30 bg-[#070A10]/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F59E0B]">
            {lang === 'ar'
              ? 'خذ وضع القتال أمام الكاميرا (النصف العلوي يكفي!)'
              : 'Take Your Stance — Upper Body Is Enough!'}
          </div>
          <div className="font-mono-tabular text-7xl sm:text-8xl font-black text-white leading-none">
            {prepCountdown}
          </div>
          <p className="text-xs text-[#94A3B8] max-w-xs">
            {cameraState.framingMode === 'too_close'
              ? lang === 'ar'
                ? 'تراجع نصف خطوة ليظهر كتفاك بالكامل'
                : 'Step back slightly so both shoulders are visible'
              : lang === 'ar'
              ? 'تم ضبط الإطار تلقائياً — استعد للجرس!'
              : 'Framing locked automatically — get ready for the bell!'}
          </p>
          <button
            type="button"
            onClick={onSkipPrepCountdown}
            className="mt-1 min-h-[44px] px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
          >
            {lang === 'ar' ? 'ابدأ الآن فوراً' : 'Start Now'}
          </button>
        </div>
      )}

      {/* Live Camera PiP (Adaptive Upper-Body / Full-Body MediaPipe Pose + Optical Fallback) */}
      {cameraState.active && !audioOnlyMode && (
        <div className="absolute bottom-3 md:bottom-auto md:top-24 end-3 md:end-8 z-20 w-36 sm:w-44 bg-[#0B0F17] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
          <div className="relative w-full h-24 sm:h-28 bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={overlayCanvasRef}
              width={176}
              height={112}
              className="absolute inset-0 w-full h-full"
            />
            <span
              className={`absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-[9px] font-bold ${
                cameraState.framingMode === 'too_close'
                  ? 'text-[#F59E0B]'
                  : cameraState.framingMode === 'full_body'
                  ? 'text-[#38BDF8]'
                  : cameraState.framingMode === 'upper_body'
                  ? 'text-[#34D399]'
                  : 'text-[#94A3B8]'
              }`}
            >
              {cameraState.loadingPose
                ? lang === 'ar'
                  ? 'تحميل...'
                  : 'Loading...'
                : cameraState.framingMode === 'too_close'
                ? lang === 'ar'
                  ? 'تراجع خطوة'
                  : 'Step Back'
                : cameraState.framingMode === 'full_body'
                ? lang === 'ar'
                  ? 'جسم كامل'
                  : 'Full Body'
                : cameraState.framingMode === 'upper_body'
                ? lang === 'ar'
                  ? 'نصف علوي ✓'
                  : 'Upper Body ✓'
                : lang === 'ar'
                ? 'اضبط الإطار'
                : 'Aligning'}
            </span>
            {cameraState.lastPunchType && (
              <span className="absolute top-1.5 end-1.5 px-1.5 py-0.5 rounded-md bg-[#DC2626]/90 text-[9px] font-bold uppercase text-white">
                {cameraState.lastPunchType === 'straight'
                  ? cameraState.lastImpulseSide === 'left'
                    ? 'JAB'
                    : 'CROSS'
                  : cameraState.lastPunchType.toUpperCase()}
              </span>
            )}
            {cameraState.guardStatus === 'low' && (
              <span className="absolute bottom-1 inset-x-1.5 text-center px-1 py-0.5 rounded-md bg-[#DC2626]/90 text-[9px] font-bold text-white">
                {lang === 'ar' ? 'ارفع يديك!' : 'Hands Up!'}
              </span>
            )}
          </div>
          <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px] bg-[#0B0F17]">
            <span className="text-[#E2E8F0] font-semibold truncate">
              {cameraState.headZone === 'center'
                ? lang === 'ar'
                  ? 'منتصف'
                  : 'Center'
                : cameraState.headZone === 'left'
                ? lang === 'ar'
                  ? 'يسار'
                  : 'Slip L'
                : cameraState.headZone === 'right'
                ? lang === 'ar'
                  ? 'يمين'
                  : 'Slip R'
                : cameraState.headZone === 'pull'
                ? lang === 'ar'
                  ? 'تراجع'
                  : 'Pull'
                : lang === 'ar'
                ? 'انخفاض'
                : 'Duck'}
              <span className="text-[#94A3B8] text-[9px] ms-1">
                ·{' '}
                <span
                  className={
                    cameraState.punchEngine === 'v2'
                      ? 'text-[#38BDF8] font-extrabold'
                      : 'text-[#CBD5E1] font-bold'
                  }
                >
                  {cameraState.punchEngine === 'v2' ? 'V2' : 'V1'}
                </span>{' '}
                ·{' '}
                {cameraState.sensitivity === 'ultra'
                  ? lang === 'ar'
                    ? 'ألترا'
                    : 'Ultra'
                  : cameraState.sensitivity === 'very_high'
                  ? lang === 'ar'
                    ? 'عالية جداً'
                    : 'V.High'
                  : cameraState.sensitivity === 'high'
                  ? lang === 'ar'
                    ? 'عالية'
                    : 'High'
                  : cameraState.sensitivity === 'low'
                  ? lang === 'ar'
                    ? 'دقيقة'
                    : 'Low'
                  : lang === 'ar'
                  ? 'متوازنة'
                  : 'Mid'}{' '}
                ({cameraState.captureSpeed})
              </span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleReplayRecord}
                title={
                  cameraState.isRecordingReplay
                    ? lang === 'ar'
                      ? 'إيقاف تسجيل الإعادة'
                      : 'Stop Recording'
                    : lang === 'ar'
                    ? 'تسجيل 15 ثانية للإعادة البطيئة'
                    : 'Record 15s Slow-Mo'
                }
                className={`p-1 rounded-md cursor-pointer ${
                  cameraState.isRecordingReplay
                    ? 'bg-[#DC2626] text-white animate-pulse'
                    : 'bg-white/10 hover:bg-white/20 text-[#FCA5A5]'
                }`}
              >
                <Circle className="w-3 h-3 fill-current" />
              </button>
              {cameraState.hasReplayClip && (
                <button
                  type="button"
                  onClick={onOpenReplayModal}
                  title={lang === 'ar' ? 'مشاهدة الإعادة البطيئة' : 'Watch Slow-Mo Replay'}
                  className="p-1 rounded-md bg-[#0369A1] hover:bg-[#0284C7] text-white cursor-pointer"
                >
                  <Film className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={onCalibrateCamera}
                title={lang === 'ar' ? 'معايرة' : 'Calibrate'}
                className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <Crosshair className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onStopCamera}
                title={lang === 'ar' ? 'إغلاق الكاميرا' : 'Stop Camera'}
                className="p-1 rounded-md bg-[#7F1D1D]/70 hover:bg-[#991B1B] text-white cursor-pointer"
              >
                <VideoOff className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
