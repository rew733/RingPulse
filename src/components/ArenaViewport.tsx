import type { RefObject } from 'react';
import { Crosshair, VideoOff } from 'lucide-react';
import type {
  ArenaTheme,
  CameraTrackerState,
  HeavyBagPhase,
  Lang,
  MoveId,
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
  cameraState: CameraTrackerState;
  onCalibrateCamera: () => void;
  onStopCamera: () => void;
  customModelName: string | null;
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
  cameraState,
  onCalibrateCamera,
  onStopCamera,
  customModelName,
}: ArenaViewportProps) {
  const arena = BRAND_ASSETS.arenas[arenaTheme];
  const bagPhaseInfo = HEAVY_BAG_PHASES[heavyBagPhase];

  const accuracy =
    liveStats.dodges + liveStats.hitsTaken > 0
      ? Math.round((liveStats.dodges / (liveStats.dodges + liveStats.hitsTaken)) * 100)
      : 100;

  return (
    <div className="relative flex-1 w-full min-h-[460px] overflow-hidden bg-[#090B0E]">
      {/* High-res generated arena photography smoothly blended behind WebGL canvas */}
      <img
        src={arena.image}
        alt={lang === 'ar' ? arena.nameAr : arena.nameEn}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
      />
      {/* Measured contrast scrim so 3D subject and HUD numerals remain razor sharp */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(9,11,14,0.18) 0%, rgba(9,11,14,0.68) 68%, rgba(9,11,14,0.94) 100%)',
        }}
      />

      {/* Dedicated isolated WebGL canvas mount (never disturbed by sibling HUD updates) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-10"
      />

      {/* Top HUD Strip — Minimal, crisp, zero backdrop-filter over WebGL, unobstructed center */}
      <div className="absolute top-4 inset-x-4 md:inset-x-8 z-20 flex items-start justify-between gap-4 pointer-events-none">
        {/* Round Clock & Phase Context */}
        <div className="bg-[#0C1017]/90 border border-white/[0.1] rounded-xl px-4 py-2.5 pointer-events-auto">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>
              {isRestPhase
                ? lang === 'ar'
                  ? 'استراحة'
                  : 'Rest'
                : lang === 'ar'
                ? `الجولة ${currentRound} / ${totalRounds}`
                : `Round ${currentRound} / ${totalRounds}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'ar' ? arena.nameAr : arena.nameEn}</span>
            {customModelName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F59E0B] truncate max-w-[120px]">{customModelName}</span>
              </>
            )}
          </div>
          <div className="flex items-baseline gap-3 mt-0.5">
            <span
              className={`font-mono-tabular text-3xl md:text-4xl font-bold tracking-tight ${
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
                className="text-xs font-semibold"
                style={{ color: bagPhaseInfo.accentHex }}
              >
                {lang === 'ar' ? bagPhaseInfo.nameAr : bagPhaseInfo.nameEn}
              </span>
            )}
          </div>
        </div>

        {/* Center Active Combo & Cue Strip (stays high, never blocks 3D boxer) */}
        <div className="hidden sm:flex flex-col items-center bg-[#0C1017]/90 border border-white/[0.1] rounded-xl px-5 py-2.5 max-w-md pointer-events-auto">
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
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate max-w-[340px]">{activeCueSub}</p>
          )}
        </div>

        {/* Clean Unboxed Live Metrics */}
        <div className="bg-[#0C1017]/90 border border-white/[0.1] rounded-xl px-4 py-2.5 pointer-events-auto">
          <div className="flex items-center gap-4 text-xs text-[#94A3B8]">
            <div>
              <div>{lang === 'ar' ? 'اللكمات' : 'Strikes'}</div>
              <div className="font-mono-tabular text-lg font-bold text-white">
                {liveStats.strikes}
              </div>
            </div>
            {(mode === 'sticks' || mode === 'counter' || mode === 'tactics') && (
              <>
                <div className="h-7 w-px bg-white/10" />
                <div>
                  <div>{lang === 'ar' ? 'الدقة' : 'Accuracy'}</div>
                  <div className="font-mono-tabular text-lg font-bold text-[#10B981]">
                    {accuracy}%
                  </div>
                </div>
                {liveStats.bestReactionMs !== null && (
                  <>
                    <div className="h-7 w-px bg-white/10" />
                    <div>
                      <div>{lang === 'ar' ? 'أسرع رد' : 'Best'}</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#F59E0B]">
                        {liveStats.bestReactionMs}ms
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Transient Strike / Dodge Feedback Banner (high-contrast, non-blocking) */}
      {feedbackFlash && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className={`px-4 py-1.5 rounded-lg text-sm font-bold border ${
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

      {/* Optional Live Camera Referee PiP (tucked cleanly in top-left/right below header HUD) */}
      {cameraState.active && (
        <div className="absolute top-24 right-4 md:right-8 z-20 w-36 bg-[#0C1017] border border-white/15 rounded-xl overflow-hidden shadow-2xl">
          <div className="relative w-full h-24 bg-black">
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
          <div className="px-2.5 py-1.5 flex items-center justify-between gap-1 text-[11px] bg-[#0B0E13]">
            <span className="text-[#E2E8F0] font-semibold truncate">
              {cameraState.headZone === 'center'
                ? lang === 'ar'
                  ? 'منتصف'
                  : 'Center'
                : cameraState.headZone === 'left'
                ? lang === 'ar'
                  ? 'تفادي يسار'
                  : 'Slip L'
                : cameraState.headZone === 'right'
                ? lang === 'ar'
                  ? 'تفادي يمين'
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
