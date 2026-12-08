import { memo } from 'react';
import { Square, X } from 'lucide-react';
import type {
  CobraHudState,
  DoubleEndBagHudState,
  FightIqHudState,
  Lang,
  MittsHudState,
  MoveId,
  SlipBagHudState,
  SparringHudState,
  SparringRange,
  SpeedBagHudState,
  TimingRopeHudState,
  TrainingMode,
  WarmupHudState,
} from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';
import { formatRoundClock } from '../data/appConfig';
import { RANGE_PROFILES } from '../engine/sparringAI';
import type { MicPunchCounterState } from '../hooks/useMicPunchCounter';

interface ActiveRoundHeaderProps {
  lang: Lang;
  activeMode: TrainingMode;
  isRestPhase: boolean;
  currentRound: number;
  activeRoundTotal: number;
  secondsLeft: number;
  feedbackFlash: { text: string; tone: 'success' | 'danger' | 'neutral' } | null;
  activeCueTitle: string;
  activeComboMoves: Exclude<MoveId, 'idle'>[];
  activeStepIndex: number;
  liveStats: { strikes: number; dodges: number };
  sparringHud: SparringHudState;
  mittsHud: MittsHudState;
  cobraHud: CobraHudState;
  doubleEndHud: DoubleEndBagHudState;
  speedBagHud: SpeedBagHudState;
  slipBagHud: SlipBagHudState;
  timingRopeHud: TimingRopeHudState;
  fightIqHud: FightIqHudState;
  warmupHud: WarmupHudState;
  micCounter?: MicPunchCounterState;
  shadowRangeMastery?: boolean;
  shadowActiveRange?: SparringRange;
  metronomeEnabled?: boolean;
  metronomeBeat?: number;
  metronomeBeatsPerBar?: 2 | 3 | 4;
  effectiveMetronomeBpm?: number;
  isChampionshipFinisherActive?: boolean;
  championshipFinisherBoost?: 15 | 25 | 35;
  onStop: () => void;
  onCancel: () => void;
}

/**
 * Slim solid-black active-round header strip positioned strictly above the viewport
 * so the 3D/video fighter remains 100% unobstructed during live rounds.
 */
export const ActiveRoundHeader = memo(function ActiveRoundHeader({
  lang,
  activeMode,
  isRestPhase,
  currentRound,
  activeRoundTotal,
  secondsLeft,
  feedbackFlash,
  activeCueTitle,
  activeComboMoves,
  activeStepIndex,
  liveStats,
  sparringHud,
  mittsHud,
  cobraHud,
  doubleEndHud,
  speedBagHud,
  slipBagHud,
  timingRopeHud,
  fightIqHud,
  warmupHud,
  micCounter,
  shadowRangeMastery = false,
  shadowActiveRange = 'mid',
  metronomeEnabled = false,
  metronomeBeat = -1,
  metronomeBeatsPerBar = 4,
  effectiveMetronomeBpm = 96,
  isChampionshipFinisherActive = false,
  championshipFinisherBoost = 25,
  onStop,
  onCancel,
}: ActiveRoundHeaderProps) {
  const isAr = lang === 'ar';
  const activeRangeProfile = RANGE_PROFILES[activeMode === 'sparring' ? sparringHud.range : shadowActiveRange];
  const beatsPerBar = metronomeBeatsPerBar === 2 || metronomeBeatsPerBar === 3 ? metronomeBeatsPerBar : 4;

  return (
    <div className="shrink-0 bg-black border-b border-white/[0.1] px-2.5 sm:px-4 py-1.5 space-y-1 z-30">
      {/* Row 1: Stop / Cancel | Live Hits & Score | Round Clock */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onStop}
            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>{isAr ? 'توقف' : 'Stop'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            title={isAr ? 'إلغاء الجولة' : 'Cancel Round'}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161B26] hover:bg-[#232A3B] border border-white/12 text-[#CBD5E1] hover:text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
          </button>
        </div>

        {/* Live Hits / Score — clean unboxed tabular figures */}
        <div className="flex items-center gap-2.5 text-xs font-mono-tabular overflow-x-auto">
          {activeMode === 'sparring' ? (
            <>
              <span
                className="whitespace-nowrap font-bold text-xs"
                style={{ color: activeRangeProfile.colorHex }}
              >
                {isAr ? activeRangeProfile.shortAr : activeRangeProfile.shortEn}
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'إصاباتك' : 'You'}{' '}
                <strong className="text-[#10B981] text-sm">{sparringHud.playerHits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'إصاباته' : 'Opp'}{' '}
                <strong className="text-[#EF4444] text-sm">{sparringHud.oppHits}</strong>
              </span>
              {sparringHud.rangeTotalStrikes > 0 && (
                <>
                  <span className="hidden sm:inline text-white/20">·</span>
                  <span className="hidden sm:inline whitespace-nowrap text-[#94A3B8]">
                    {isAr ? 'مدى' : 'Rng'}{' '}
                    <strong className="text-[#38BDF8] text-sm">{sparringHud.rangeAccuracy}%</strong>
                  </span>
                </>
              )}
              <span className="hidden sm:inline text-white/20">·</span>
              <span className="hidden sm:inline whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'الحكام' : 'Judges'}{' '}
                <strong className="text-[#F59E0B] text-sm">
                  {sparringHud.playerRoundScore}-{sparringHud.oppRoundScore}
                </strong>
              </span>
            </>
          ) : activeMode === 'mitts' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'إصاباتك' : 'Hits'}{' '}
                <strong className="text-[#10B981] text-sm">{mittsHud.hits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'كومبو' : 'Combos'}{' '}
                <strong className="text-[#F59E0B] text-sm">{mittsHud.combosCompleted}</strong>
              </span>
            </>
          ) : activeMode === 'cobra' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'إصابات' : 'Hits'}{' '}
                <strong className="text-[#10B981] text-sm">{cobraHud.hits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'تفادي' : 'Slips'}{' '}
                <strong className="text-[#38BDF8] text-sm">{cobraHud.slips}</strong>
              </span>
            </>
          ) : activeMode === 'doubleend' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'إصابات' : 'Snaps'}{' '}
                <strong className="text-[#10B981] text-sm">{doubleEndHud.hits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'تفادي' : 'Slips'}{' '}
                <strong className="text-[#38BDF8] text-sm">{doubleEndHud.slips}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'سلسلة' : 'Streak'}{' '}
                <strong className="text-[#F59E0B] text-sm">{doubleEndHud.streak}</strong>
              </span>
            </>
          ) : activeMode === 'speedbag' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'ضربات' : 'Hits'}{' '}
                <strong className="text-[#10B981] text-sm">{speedBagHud.hits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                BPM <strong className="text-[#38BDF8] text-sm">{speedBagHud.bpm || '--'}</strong>
              </span>
            </>
          ) : activeMode === 'slipbag' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'تملّص' : 'Slips'}{' '}
                <strong className="text-[#38BDF8] text-sm">{slipBagHud.slips}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'كاونتر' : 'Ctr'}{' '}
                <strong className="text-[#10B981] text-sm">{slipBagHud.counters}</strong>
              </span>
            </>
          ) : activeMode === 'timingrope' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'نظيفة' : 'Clean'}{' '}
                <strong className="text-[#10B981] text-sm">{timingRopeHud.cleanHits}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'كسر حبل' : 'Breaks'}{' '}
                <strong className="text-[#EF4444] text-sm">{timingRopeHud.ropeBreaks}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'تفادي' : 'Dodges'}{' '}
                <strong className="text-[#38BDF8] text-sm">{timingRopeHud.stickDodges}</strong>
              </span>
            </>
          ) : activeMode === 'fightiq' ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'النقاط' : 'Score'}{' '}
                <strong className="text-[#10B981] text-sm">{fightIqHud.score}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'سلسلة' : 'Streak'}{' '}
                <strong className="text-[#F59E0B] text-sm">{fightIqHud.streak}</strong>
              </span>
            </>
          ) : activeMode === 'heavybag' && micCounter?.active ? (
            <>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'الهدف' : 'Goal'}{' '}
                <strong
                  className={`text-sm ${
                    micCounter.goalReached ? 'text-[#10B981]' : 'text-white'
                  }`}
                >
                  {micCounter.roundStrikes}/{micCounter.roundGoal}
                </strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'وتيرة' : 'SPM'}{' '}
                <strong className="text-[#38BDF8] text-sm">{micCounter.strikesPerMin}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'قوة' : 'Pwr'}{' '}
                <strong className="text-[#F59E0B] text-sm">
                  {micCounter.lastPower > 0 ? `${micCounter.lastPower}%` : '--'}
                </strong>
              </span>
              {!isRestPhase && secondsLeft <= 30 && (
                <>
                  <span className="text-white/20">·</span>
                  <span className="whitespace-nowrap font-bold text-[#EF4444]">
                    {isAr ? 'انفجار 30ث' : 'FINAL 30s'}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              {activeMode === 'shadow' && shadowRangeMastery && (
                <>
                  <span
                    className="whitespace-nowrap font-bold text-xs"
                    style={{ color: activeRangeProfile.colorHex }}
                  >
                    {isAr ? activeRangeProfile.nameAr : activeRangeProfile.nameEn}
                  </span>
                  <span className="text-white/20">·</span>
                </>
              )}
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'اللكمات' : 'Hits'}{' '}
                <strong className="text-[#10B981] text-sm">{liveStats.strikes}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="whitespace-nowrap text-[#94A3B8]">
                {isAr ? 'تفادي' : 'Slips'}{' '}
                <strong className="text-[#38BDF8] text-sm">{liveStats.dodges}</strong>
              </span>
            </>
          )}
        </div>

        {/* Round Clock + Championship Final-30s Surge Indicator */}
        <div className="flex items-baseline gap-1.5 shrink-0 font-mono-tabular">
          {isChampionshipFinisherActive && (
            <span className="px-1.5 py-0.5 rounded bg-[#EF1F1F]/20 border border-[#EF1F1F]/50 text-[10px] font-extrabold text-[#FCA5A5] whitespace-nowrap">
              {isAr ? `انفجار +${championshipFinisherBoost}%` : `SURGE +${championshipFinisherBoost}%`}
            </span>
          )}
          <span className="text-[11px] text-[#94A3B8]">
            {isRestPhase ? (isAr ? 'راحة' : 'Rest') : `${currentRound}/${activeRoundTotal}`}
          </span>
          <span
            className={`text-base sm:text-lg font-bold ${
              isRestPhase
                ? 'text-[#38BDF8]'
                : secondsLeft <= 10
                ? 'text-[#EF4444]'
                : isChampionshipFinisherActive
                ? 'text-[#F59E0B]'
                : 'text-white'
            }`}
          >
            {formatRoundClock(secondsLeft)}
          </span>
        </div>
      </div>

      {/* Row 2: Clean Single-Line Live Instruction / Combo / Flash (100% outside boxer area) */}
      <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-white/[0.07] min-h-[24px]">
        <span
          className={`text-xs sm:text-sm font-bold truncate ${
            feedbackFlash
              ? feedbackFlash.tone === 'success'
                ? 'text-[#10B981]'
                : feedbackFlash.tone === 'danger'
                ? 'text-[#EF4444]'
                : 'text-[#F59E0B]'
              : 'text-white'
          }`}
        >
          {feedbackFlash
            ? feedbackFlash.text
            : activeMode === 'warmup'
            ? `${isAr ? warmupHud.titleAr : warmupHud.titleEn} — ${
                isAr ? warmupHud.cueAr : warmupHud.cueEn
              }`
            : activeMode === 'fightiq'
            ? isAr
              ? fightIqHud.promptAr
              : fightIqHud.promptEn
            : activeCueTitle || (isAr ? 'ركّز وتابع الإيقاع' : 'Stay sharp')}
        </span>

        <div className="flex items-center gap-2.5 shrink-0">
          {metronomeEnabled && !isRestPhase && (
            <div
              className="flex items-center gap-1.5 shrink-0"
              aria-label={`${effectiveMetronomeBpm} BPM`}
            >
              <div className="flex items-center gap-0.5">
                {Array.from({ length: beatsPerBar }).map((_, idx) => {
                  const lit = metronomeBeat === idx;
                  const isAccent = idx === 0;
                  return (
                    <span
                      key={idx}
                      className={`inline-block w-1.5 rounded-sm transition-colors ${
                        isAccent ? 'h-3.5' : 'h-2.5'
                      } ${
                        lit
                          ? isAccent || isChampionshipFinisherActive
                            ? 'bg-[#EF1F1F]'
                            : 'bg-[#F59E0B]'
                          : 'bg-white/20'
                      }`}
                    />
                  );
                })}
              </div>
              <span
                className={`font-mono-tabular text-[11px] font-bold ${
                  isChampionshipFinisherActive ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
                }`}
              >
                {effectiveMetronomeBpm}
              </span>
            </div>
          )}

          {activeComboMoves.length > 0 && (
            <div className="flex items-center gap-1 shrink-0 font-display text-sm font-bold">
              {activeComboMoves.slice(0, 6).map((mv, idx) => (
                <span
                  key={`${mv}-${idx}`}
                  className={
                    idx === activeStepIndex
                      ? 'text-[#F59E0B]'
                      : idx < activeStepIndex
                      ? 'text-[#10B981]'
                      : 'text-[#64748B]'
                  }
                >
                  {BOXING_MOVES[mv].code}
                  {idx < Math.min(activeComboMoves.length, 6) - 1 ? '-' : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
