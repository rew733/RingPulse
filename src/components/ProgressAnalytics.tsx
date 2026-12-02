import { CalendarDays, Flame, TrendingUp } from 'lucide-react';
import type { Lang, SessionRecord } from '../types/boxing';

interface ProgressAnalyticsProps {
  lang: Lang;
  history: SessionRecord[];
}

function buildSparklinePoints(values: number[], width: number, height: number, invert = false): string {
  if (values.length === 0) return '';
  if (values.length === 1) return `${width / 2},${height / 2}`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const padX = 8;
  const padY = 10;
  return values
    .map((v, i) => {
      const x = padX + (i / (values.length - 1)) * (width - padX * 2);
      const ratio = (v - min) / span;
      const y = invert
        ? padY + ratio * (height - padY * 2)
        : height - padY - ratio * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function ProgressAnalytics({ lang, history }: ProgressAnalyticsProps) {
  // Build last 28 days commitment heatmap
  const today = new Date();
  const dayMap = new Map<string, { minutes: number; sessions: number }>();

  let totalMonthlyMinutes = 0;
  let totalKcal = 0;

  history.forEach((s) => {
    const key = s.dateIso.slice(0, 10);
    const mins = Math.max(1, Math.round(s.durationSec / 60));
    const cur = dayMap.get(key) ?? { minutes: 0, sessions: 0 };
    cur.minutes += mins;
    cur.sessions += 1;
    dayMap.set(key, cur);
    totalMonthlyMinutes += mins;
    totalKcal += Math.round((s.durationSec / 60) * 10.5);
  });

  const calendarDays: { key: string; dayNum: number; minutes: number; sessions: number }[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const entry = dayMap.get(key) ?? { minutes: 0, sessions: 0 };
    calendarDays.push({
      key,
      dayNum: d.getDate(),
      minutes: entry.minutes,
      sessions: entry.sessions,
    });
  }

  const activeDaysCount = calendarDays.filter((d) => d.sessions > 0).length;

  // Recent chronological slices (oldest -> newest) for SVG sparklines
  const chrono = [...history].slice(0, 12).reverse();
  const spmSeries = chrono.map((r) =>
    Math.round((r.strikes / Math.max(15, r.durationSec)) * 60)
  );
  const reactionSeries = chrono
    .filter((r) => r.bestReactionMs !== null)
    .map((r) => r.bestReactionMs as number);
  const accuracySeries = chrono.map((r) => r.accuracy);

  const chartW = 240;
  const chartH = 74;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-[#EF1F1F]" />
          <h3 className="text-base font-bold text-[#0B0D11]">
            {lang === 'ar'
              ? 'تقويم الالتزام وتحليلات التطور (آخر 28 يوماً)'
              : '28-Day Training Calendar & Progress Charts'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono-tabular text-[#475569]">
          <span>
            {lang === 'ar' ? `أيام التدريب: ${activeDaysCount}/28` : `Active Days: ${activeDaysCount}/28`}
          </span>
          <span className="font-bold text-[#059669]">
            {totalMonthlyMinutes} {lang === 'ar' ? 'دقيقة' : 'min'}
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-[#D97706]">
            <Flame className="w-3.5 h-3.5" />
            ~{totalKcal} kcal
          </span>
        </div>
      </div>

      {/* 28-Day Heatmap Grid */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4">
        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
          {calendarDays.map((day) => {
            const bg =
              day.minutes >= 15
                ? 'bg-[#059669] text-white border-[#047857]'
                : day.minutes >= 5
                ? 'bg-[#10B981] text-white border-[#059669]'
                : day.minutes > 0
                ? 'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]'
                : 'bg-white text-[#94A3B8] border-[#E2E8F0]';
            return (
              <div
                key={day.key}
                title={`${day.key} — ${day.sessions} ${lang === 'ar' ? 'جلسة' : 'sessions'} (${day.minutes}m)`}
                className={`aspect-square rounded-lg border flex flex-col items-center justify-center text-[10px] font-mono-tabular font-bold ${bg}`}
              >
                <span>{day.dayNum}</span>
                {day.sessions > 0 && <span className="text-[8px] opacity-90">{day.minutes}m</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Progress Trend Charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* SPM Trend */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0B0D11] inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#D97706]" />
              {lang === 'ar' ? 'معدل اللكمات (لكمة/د)' : 'Output Pace (SPM)'}
            </span>
            <span className="font-mono-tabular font-bold text-[#D97706]">
              {spmSeries.length > 0 ? spmSeries[spmSeries.length - 1] : '--'}
            </span>
          </div>
          {spmSeries.length >= 2 ? (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-16">
              <polyline
                fill="none"
                stroke="#D97706"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={buildSparklinePoints(spmSeries, chartW, chartH)}
              />
            </svg>
          ) : (
            <div className="h-16 flex items-center justify-center text-[11px] text-[#64748B]">
              {lang === 'ar' ? 'أكمل جلستين لعرض المنحنى' : 'Complete 2+ sessions for trend'}
            </div>
          )}
        </div>

        {/* Reaction ms Trend */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0B0D11]">
              {lang === 'ar' ? 'تطور رد الفعل (ms)' : 'Reaction Speed (ms)'}
            </span>
            <span className="font-mono-tabular font-bold text-[#0284C7]">
              {reactionSeries.length > 0 ? `${reactionSeries[reactionSeries.length - 1]}ms` : '--'}
            </span>
          </div>
          {reactionSeries.length >= 2 ? (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-16">
              <polyline
                fill="none"
                stroke="#0284C7"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={buildSparklinePoints(reactionSeries, chartW, chartH, true)}
              />
            </svg>
          ) : (
            <div className="h-16 flex items-center justify-center text-[11px] text-[#64748B]">
              {lang === 'ar' ? 'استخدم الكاميرا أو رد الفعل للتتبع' : 'Use Camera or Reaction mode'}
            </div>
          )}
        </div>

        {/* Accuracy Trend */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0B0D11]">
              {lang === 'ar' ? 'دقة الدفاع والتفادي (%)' : 'Defense Accuracy (%)'}
            </span>
            <span className="font-mono-tabular font-bold text-[#059669]">
              {accuracySeries.length > 0 ? `${accuracySeries[accuracySeries.length - 1]}%` : '--'}
            </span>
          </div>
          {accuracySeries.length >= 2 ? (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-16">
              <polyline
                fill="none"
                stroke="#059669"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={buildSparklinePoints(accuracySeries, chartW, chartH)}
              />
            </svg>
          ) : (
            <div className="h-16 flex items-center justify-center text-[11px] text-[#64748B]">
              {lang === 'ar' ? 'أكمل جلستين لعرض المنحنى' : 'Complete 2+ sessions for trend'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
