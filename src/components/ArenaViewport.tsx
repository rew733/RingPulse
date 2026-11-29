import type { RefObject } from 'react';
import { BatteryCharging, Crosshair, FlipHorizontal2, Video, VideoOff } from 'lucide-react';
import type {
  ArenaTheme,
  CameraPreset,
  CameraTrackerState,
  HeadFootHudState,
  HeavyBagPhase,
  Lang,
  MoveId,
  SparringHudState,
  TrainingMode,
} from '../types/boxing';
import { BOXING_MOVES, BRAND_ASSETS, HEAVY_BAG_PHASES } from '../data/boxingData';

interface ArenaViewportProps {
  canvasMountRef: RefObject<HTMLDivElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
  lang: Lang;
  arenaTheme: ArenaTheme;
  mode: TrainingMode;
  sessionRunning: boolean;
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
}: ArenaViewportProps) {
  const arena = BRAND_ASSETS.arenas[arenaTheme];
  const bagPhaseInfo = HEAVY_BAG_PHASES[heavyBagPhase];

  const accuracy =
    liveStats.dodges + liveStats.hitsTaken > 0
      ? Math.round((liveStats.dodges / (liveStats.dodges + liveStats.hitsTaken)) * 100)
      : 100;

  return (
    <div className="relative flex-1 w-full min-h-[280px] md:min-h-[460px] overflow-hidden bg-[#090B0E]">
      {/* High-res arena backdrop behind WebGL canvas */}
      {!audioOnlyMode && (
        <>
          <img
            src={arena.image}
            alt={lang === 'ar' ? arena.nameAr : arena.nameEn}
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(9,11,14,0.18) 0%, rgba(9,11,14,0.68) 68%, rgba(9,11,14,0.94) 100%)',
            }}
          />
        </>
      )}

      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-10 ${
          audioOnlyMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />

      {/* Audio-Only Battery Saver OLED Overlay */}
      {audioOnlyMode && (
        <div className="absolute inset-0 z-20 bg-[#050608] flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
            <BatteryCharging className="w-4 h-4" />
            <span>
              {lang === 'ar'
                ? 'وضع التدريب الصوتي فقط نشط (الرسوميات متوقفة لتوفير البطارية)'
                : 'Audio-Only Battery Saver Active (3D Paused)'}
            </span>
          </div>
          <div className="font-mono-tabular text-6xl sm:text-7xl font-bold text-white tracking-tight">
            {formatClock(secondsLeft)}
          </div>
          <div className="text-lg sm:text-2xl font-bold text-[#F59E0B] max-w-md">
            {activeCueTitle}
          </div>
          {activeComboMoves.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap justify-center">
              {activeComboMoves.map((mv, idx) => (
                <span
                  key={`${mv}-${idx}`}
                  className={`font-display text-2xl font-bold ${
                    idx === activeStepIndex ? 'text-white' : 'text-[#64748B]'
                  }`}
                >
                  {BOXING_MOVES[mv].code}
                  {idx < activeComboMoves.length - 1 ? ' - ' : ''}
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onExitAudioOnly}
            className="mt-2 px-4 py-2 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            {lang === 'ar' ? 'إعادة تشغيل العرض ثلاثي الأبعاد' : 'Resume 3D Arena'}
          </button>
        </div>
      )}

      {/* Top HUD Strip — Clean on both Mobile Portrait and Desktop */}
      {!audioOnlyMode && (
        <div className="absolute top-2.5 md:top-4 inset-x-2.5 sm:inset-x-4 md:inset-x-8 z-20 flex flex-col gap-2 pointer-events-none">
          <div className="flex items-start justify-between gap-2 md:gap-4">
            {/* Round Clock & Phase Context */}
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
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">
                  {lang === 'ar' ? arena.nameAr : arena.nameEn}
                </span>
                {customModelName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#F59E0B] truncate max-w-[90px] sm:max-w-[130px]">
                      {customModelName}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span
                  className={`font-mono-tabular text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight ${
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
                    className="text-[11px] sm:text-xs font-semibold"
                    style={{ color: bagPhaseInfo.accentHex }}
                  >
                    {lang === 'ar' ? bagPhaseInfo.nameAr : bagPhaseInfo.nameEn}
                  </span>
                )}
              </div>
            </div>

            {/* Desktop Center Active Combo & Cue Strip */}
            <div className="hidden md:flex flex-col items-center bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-5 py-2.5 max-w-md pointer-events-auto">
              <div className="text-sm font-bold text-white tracking-wide truncate max-w-full">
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
                          className={`font-display text-base font-bold transition-colors ${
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
                <p className="text-xs text-[#94A3B8] mt-0.5 truncate max-w-[340px]">
                  {activeCueSub}
                </p>
              )}
            </div>

            {/* Right Live Metrics (adapts to Head/Footwork, Sparring, or Strikes) */}
            <div className="bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-3 py-2 md:px-4 md:py-2.5 pointer-events-auto">
              {mode === 'headfoot' ? (
                <div className="flex items-center gap-3 text-[11px] md:text-xs text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'سلسلة' : 'Streak'}</div>
                    <div className="font-mono-tabular text-base md:text-lg font-bold text-[#F59E0B]">
                      {headFootHud.streak}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'نقاط' : 'Pts'}</div>
                    <div className="font-mono-tabular text-base md:text-lg font-bold text-[#10B981]">
                      {headFootHud.points}
                    </div>
                  </div>
                </div>
              ) : mode === 'sparring' ? (
                <div className="flex items-center gap-3 text-[11px] md:text-xs text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'النقاط' : 'Score'}</div>
                    <div className="font-mono-tabular text-base md:text-lg font-bold text-[#F59E0B]">
                      {sparringHud.score}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div>{lang === 'ar' ? 'الدقة' : 'Acc'}</div>
                    <div className="font-mono-tabular text-base md:text-lg font-bold text-[#10B981]">
                      {accuracy}%
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 md:gap-4 text-[11px] md:text-xs text-[#94A3B8]">
                  <div>
                    <div>{lang === 'ar' ? 'اللكمات' : 'Strikes'}</div>
                    <div className="font-mono-tabular text-base md:text-lg font-bold text-white">
                      {liveStats.strikes}
                    </div>
                  </div>
                  {(mode === 'sticks' || mode === 'counter' || mode === 'tactics') && (
                    <>
                      <div className="h-6 w-px bg-white/10" />
                      <div>
                        <div>{lang === 'ar' ? 'الدقة' : 'Acc'}</div>
                        <div className="font-mono-tabular text-base md:text-lg font-bold text-[#10B981]">
                          {accuracy}%
                        </div>
                      </div>
                      {liveStats.bestReactionMs !== null && (
                        <>
                          <div className="hidden sm:block h-6 w-px bg-white/10" />
                          <div className="hidden sm:block">
                            <div>{lang === 'ar' ? 'أسرع رد' : 'Best'}</div>
                            <div className="font-mono-tabular text-base md:text-lg font-bold text-[#F59E0B]">
                              {liveStats.bestReactionMs}ms
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Compact Active Cue Bar (always visible on phones!) */}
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

          {/* Live AI Sparring Dual Health Bars */}
          {mode === 'sparring' && (
            <div className="grid grid-cols-2 gap-2.5 max-w-xl mx-auto w-full bg-[#0C1017]/92 border border-white/[0.1] rounded-xl px-3 py-2 pointer-events-auto">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                  <span className="text-[#10B981]">
                    {lang === 'ar' ? 'طاقتك' : 'Your HP'}
                  </span>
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
                  <span className="text-[#EF4444]">
                    {lang === 'ar' ? 'طاقة الخصم AI' : 'Opponent HP'}
                  </span>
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

      {/* Quick Corner Viewport Action Buttons (POV + Mirror View — like Boxing Coach Pro) */}
      {!audioOnlyMode && (
        <div className="absolute bottom-3 md:bottom-auto md:top-24 start-3 md:start-8 z-20 flex items-center gap-1.5">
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
        </div>
      )}

      {/* Transient Strike / Dodge Feedback Banner */}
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

      {/* Optional Live Camera Referee PiP */}
      {cameraState.active && !audioOnlyMode && (
        <div className="absolute bottom-3 md:bottom-auto md:top-24 end-3 md:end-8 z-20 w-32 sm:w-36 bg-[#0C1017] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
          <div className="relative w-full h-20 sm:h-24 bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={overlayCanvasRef}
              width={144}
              height={96}
              className="absolute inset-0 w-full h-full"
            />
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
                : lang === 'ar'
                ? 'انخفاض'
                : 'Duck'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onCalibrateCamera}
                title={lang === 'ar' ? 'معايرة الرأس' : 'Calibrate Head'}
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
