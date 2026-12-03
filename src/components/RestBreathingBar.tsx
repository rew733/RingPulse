import { FastForward, Wind } from 'lucide-react';
import type { Lang, SparringCornerAdvice } from '../types/boxing';

interface RestBreathingBarProps {
  lang: Lang;
  secondsLeft: number;
  totalRestSeconds: number;
  nextRoundNumber: number;
  totalRounds: number;
  nextRoundTitle: string | null;
  activeRestDrill: string | null;
  cornerCoachAdvice: SparringCornerAdvice | null;
  onSkipRest: () => void;
}

function getBreathPhase(elapsedSec: number, isAr: boolean): {
  label: string;
  sub: string;
  scaleClass: string;
  ringColor: string;
  progress: number;
} {
  const cycle = Math.max(0, elapsedSec) % 10;
  if (cycle < 4) {
    return {
      label: isAr ? 'شهيق عميق' : 'Inhale Deeply',
      sub: isAr ? 'من الأنف · 4 ثوانٍ' : 'Through nose · 4s',
      scaleClass: 'scale-100',
      ringColor: '#10B981',
      progress: (cycle + 1) / 4,
    };
  }
  if (cycle < 6) {
    return {
      label: isAr ? 'تثبيت هادئ' : 'Hold Steady',
      sub: isAr ? 'أرخِ الكتفين · ثانيتان' : 'Relax shoulders · 2s',
      scaleClass: 'scale-95',
      ringColor: '#F59E0B',
      progress: (cycle - 3) / 2,
    };
  }
  return {
    label: isAr ? 'زفير بطيء' : 'Slow Exhale',
    sub: isAr ? 'أخرج النفس بهدوء · 4 ثوانٍ' : 'Release slowly · 4s',
    scaleClass: 'scale-[0.82]',
    ringColor: '#38BDF8',
    progress: (cycle - 5) / 4,
  };
}

export function RestBreathingBar({
  lang,
  secondsLeft,
  totalRestSeconds,
  nextRoundNumber,
  totalRounds,
  nextRoundTitle,
  activeRestDrill,
  cornerCoachAdvice,
  onSkipRest,
}: RestBreathingBarProps) {
  const isAr = lang === 'ar';
  const safeTotal = Math.max(10, totalRestSeconds);
  const elapsed = Math.max(0, safeTotal - secondsLeft);
  const breath = getBreathPhase(elapsed, isAr);

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - Math.min(1, Math.max(0.08, breath.progress)));

  const coachingLine = cornerCoachAdvice
    ? isAr
      ? cornerCoachAdvice.adviceAr
      : cornerCoachAdvice.adviceEn
    : activeRestDrill ||
      (isAr
        ? 'أرخِ الذراعين وخذ أنفاساً عميقة لاستعادة النبض قبل الجرس.'
        : 'Shake out your arms and take deep nasal breaths before the bell.');

  return (
    <div
      role="region"
      aria-label={isAr ? 'موجّه التنفس والاستراحة بين الجولات' : 'Between-Round Rest & Breathing Guide'}
      className="shrink-0 bg-[#0B0D11] border-t border-white/12 px-3 sm:px-5 py-3 text-white"
    >
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Animated 4-2-4 Breathing Ring + Phase */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90" aria-hidden="true">
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="3.5"
              />
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke={breath.ringColor}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span
              className={`absolute inset-0 flex items-center justify-center transition-transform duration-700 ${breath.scaleClass}`}
            >
              <Wind className="w-4 h-4" style={{ color: breath.ringColor }} />
            </span>
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-extrabold" style={{ color: breath.ringColor }}>
                {breath.label}
              </span>
              <span className="text-xs text-white/60">{breath.sub}</span>
              <span className="text-xs font-mono-tabular font-bold text-white/80">
                · {secondsLeft}s
              </span>
            </div>
            <p className="text-xs text-white/80 leading-snug line-clamp-2">{coachingLine}</p>
            <div className="text-[11px] font-semibold text-white/55 font-mono-tabular">
              {isAr
                ? `الجولة القادمة: ${nextRoundNumber} / ${totalRounds}${
                    nextRoundTitle ? ` · ${nextRoundTitle}` : ''
                  }`
                : `Up Next: Round ${nextRoundNumber} / ${totalRounds}${
                    nextRoundTitle ? ` · ${nextRoundTitle}` : ''
                  }`}
            </div>
          </div>
        </div>

        {/* Right: Clean Skip Rest Action */}
        <button
          type="button"
          onClick={onSkipRest}
          className="min-h-[42px] shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>{isAr ? 'تخطي الاستراحة' : 'Skip Rest'}</span>
        </button>
      </div>
    </div>
  );
}
