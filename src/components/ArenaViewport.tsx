import type { RefObject } from 'react';
import {
  BatteryCharging,
  Circle,
  Crosshair,
  Film,
  Flame,
  FlipHorizontal2,
  Minimize2,
  Play,
  Square,
  Video,
  VideoOff,
} from 'lucide-react';
import type {
  ArenaTheme,
  CameraPreset,
  CameraTrackerState,
  HeadFootHudState,
  HeavyBagHudState,
  HeavyBagPhase,
  Lang,
  MittsHudState,
  MoveId,
  MoveVideoClipInfo,
  SparringHudState,
  TacticsHudState,
  TrainingMode,
} from '../types/boxing';
import { BOXING_MOVES, BRAND_ASSETS, HEAVY_BAG_PHASES, TACTICS_SIGNALS } from '../data/boxingData';
import { VideoFighterStage } from './VideoFighterStage';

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
  tacticsHud: TacticsHudState;
  sparringHud: SparringHudState;
  headFootHud: HeadFootHudState;
  cameraState: CameraTrackerState;
  onCalibrateCamera: () => void;
  onStopCamera: () => void;
  customModelName: string | null;
  audioOnlyMode: boolean;
  onExitAudioOnly: () => void;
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
  videoPackName: string;
  tempoSpeed: number;
  // Pro enhancements: Beat Shadow, Camp Banner, Guard Alert, Skeleton Replay
  shadowPaceDelta: number | null;
  activeCampLabel: string | null;
  activeRestDrill: string | null;
  guardAlertActive: boolean;
  onToggleReplayRecord: () => void;
  onOpenReplayModal: () => void;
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
  tacticsHud,
  sparringHud,
  headFootHud,
  cameraState,
  onCalibrateCamera,
  onStopCamera,
  customModelName,
  audioOnlyMode,
  onExitAudioOnly,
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
  videoPackName,
  tempoSpeed,
  shadowPaceDelta,
  activeCampLabel,
  activeRestDrill,
  guardAlertActive,
  onToggleReplayRecord,
  onOpenReplayModal,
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
    mode === 'sticks' ||
    mode === 'counter' ||
    mode === 'tactics';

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

      {/* 3D WebGL Canvas Mount (hidden when Audio-Only or Video Fighter is active) */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-10 ${
          audioOnlyMode || useVideoFighter ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />

      {/* Custom Video Fighter Stage (replaces 3D Boxer seamlessly when active!) */}
      {!audioOnlyMode && useVideoFighter && (
        <VideoFighterStage
          clips={videoClips}
          activeMove={videoActiveMove}
          moveNonce={videoMoveNonce}
          tempoSpeed={tempoSpeed}
          mirrorView={mirrorView}
          lang={lang}
          packName={videoPackName}
        />
      )}

      {/* Audio-Only Battery Saver Overlay */}
      {audioOnlyMode && (
        <div className="absolute inset-0 z-20 bg-[#050608] flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
            <BatteryCharging className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? 'وضع التدريب الصوتي فقط (3D متوقف لتوفير البطارية)'
                : 'Audio-Only Battery Saver Active (3D Paused)'}
            </span>
          </div>
          <div className="font-mono-tabular text-6xl sm:text-7xl font-bold text-white tracking-tight">
            {formatClock(secondsLeft)}
          </div>
          <div className="text-lg sm:text-2xl font-bold text-[#F59E0B] max-w-md">
            {activeCueTitle}
          </div>
          <button
            type="button"
            onClick={onExitAudioOnly}
            className="mt-2 px-4 py-2 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            {lang === 'ar' ? 'إعادة العرض المرئي' : 'Resume Visual Stage'}
          </button>
        </div>
      )}

      {/* Top HUD Strip */}
      {!audioOnlyMode && (
        <div
          className={`absolute inset-x-2.5 sm:inset-x-4 md:inset-x-8 z-20 flex flex-col gap-2 pointer-events-none ${
            tvMode ? 'top-4 md:top-6' : 'top-2.5 md:top-4'
          }`}
        >
          <div className="flex items-start justify-between gap-2 md:gap-4">
            {/* Round Clock */}
            <div className="bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-3 py-2 md:px-4 md:py-2.5 pointer-events-auto">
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
              } flex-col items-center bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-5 py-2.5 max-w-lg pointer-events-auto`}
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
            <div className="bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-3 py-2 md:px-4 md:py-2.5 pointer-events-auto">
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
                    <div>{lang === 'ar' ? 'إصاباتك' : 'Landed'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#10B981]">
                      {sparringHud.playerHits}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'نقاطك' : 'Pts'}</div>
                    <div className="font-mono-tabular text-base font-bold text-[#F59E0B]">
                      {sparringHud.score}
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

          {/* Active Camp / Rest Conditioning / Beat Your Shadow Strip */}
          {(activeCampLabel || (sessionRunning && !isRestPhase && shadowPaceDelta !== null)) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
              {activeCampLabel && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1A1418]/92 border border-[#F59E0B]/45 text-[11px] font-bold text-[#FEF3C7]">
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{activeCampLabel}</span>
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

          {/* Live AI Sparring Dual Health Bars */}
          {mode === 'sparring' && (
            <div className="grid grid-cols-2 gap-2.5 max-w-xl mx-auto w-full bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-3 py-2 pointer-events-auto">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                  <span className="text-[#10B981]">{lang === 'ar' ? 'طاقتك' : 'Your HP'}</span>
                  <span className="font-mono-tabular text-white">{sparringHud.playerHp}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-200"
                    style={{ width: `${Math.max(0, sparringHud.playerHp)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                  <span className="text-[#EF4444]">{lang === 'ar' ? 'طاقة الخصم' : 'Opponent HP'}</span>
                  <span className="font-mono-tabular text-white">{sparringHud.opponentHp}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-200"
                    style={{ width: `${Math.max(0, sparringHud.opponentHp)}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Corner Viewport Controls (POV + Mirror, or TV Exit + Start/Stop in TV Mode) */}
      {!audioOnlyMode && (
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

      {/* Transient Feedback Banner */}
      {feedbackFlash && !audioOnlyMode && (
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

      {/* Live Camera PiP (MediaPipe Pose / Optical Fallback) */}
      {cameraState.active && !audioOnlyMode && (
        <div className="absolute bottom-3 md:bottom-auto md:top-24 end-3 md:end-8 z-20 w-32 sm:w-40 bg-[#0C1017] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
          <div className="relative w-full h-20 sm:h-24 bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={overlayCanvasRef}
              width={160}
              height={96}
              className="absolute inset-0 w-full h-full"
            />
            <span className="absolute top-1 start-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-[#38BDF8]">
              {cameraState.loadingPose
                ? 'Pose...'
                : cameraState.engine === 'mediapipe'
                ? 'MediaPipe'
                : 'Optical'}
            </span>
            {cameraState.lastPunchType && (
              <span className="absolute top-1 end-1 px-1.5 py-0.5 rounded bg-[#DC2626]/85 text-[9px] font-bold uppercase text-white">
                {cameraState.lastPunchType === 'straight'
                  ? cameraState.lastImpulseSide === 'left'
                    ? 'JAB'
                    : 'CROSS'
                  : cameraState.lastPunchType.toUpperCase()}
              </span>
            )}
            {cameraState.guardStatus === 'low' && (
              <span className="absolute bottom-1 inset-x-1 text-center px-1 py-0.5 rounded bg-[#DC2626]/90 text-[9px] font-bold text-white">
                {lang === 'ar' ? 'ارفع يديك!' : 'Hands Up!'}
              </span>
            )}
          </div>
          <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px] bg-[#0B0E13]">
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
                className={`p-1 rounded cursor-pointer ${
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
                  className="p-1 rounded bg-[#0369A1] hover:bg-[#0284C7] text-white cursor-pointer"
                >
                  <Film className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={onCalibrateCamera}
                title={lang === 'ar' ? 'معايرة' : 'Calibrate'}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <Crosshair className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onStopCamera}
                title={lang === 'ar' ? 'إغلاق الكاميرا' : 'Stop Camera'}
                className="p-1 rounded bg-[#7F1D1D]/70 hover:bg-[#991B1B] text-white cursor-pointer"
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
