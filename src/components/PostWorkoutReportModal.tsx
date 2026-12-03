import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Flame,
  Loader2,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type { AiSessionAnalysis, Lang, PunchBreakdown, SessionRecord } from '../types/boxing';
import { requestAiSessionAnalysis } from '../services/aiCoachClient';

interface PostWorkoutReportModalProps {
  open: boolean;
  lang: Lang;
  record: SessionRecord | null;
  weightKg: number;
  recentAvgStrikes?: number;
  onOpenFighterCard: () => void;
  onClose: () => void;
}

const MODE_LABELS: Record<string, { ar: string; en: string }> = {
  shadow: { ar: 'ملاكمة الظل', en: 'Shadowboxing' },
  mitts: { ar: 'تدريب الكفوف', en: 'Focus Mitts' },
  heavybag: { ar: 'الكيس الثقيل', en: 'Heavy Bag' },
  cobra: { ar: 'كيس الكوبرا', en: 'Cobra Reflex Bag' },
  doubleend: { ar: 'الكرة المزدوجة 3D', en: 'Double-End Bag 3D' },
  speedbag: { ar: 'كرة السرعة', en: 'Speed Bag' },
  slipbag: { ar: 'كيس التفادي', en: 'Slip Bag' },
  sticks: { ar: 'عصي التفادي', en: 'Sparring Sticks' },
  timingrope: { ar: 'حبل التوقيت', en: 'Timing Rope' },
  counter: { ar: 'التفادي والكاونتر', en: 'Counter Punching' },
  tactics: { ar: 'خدع التكتيك', en: 'Tactics & Feints' },
  reaction: { ar: 'انفجار رد الفعل', en: 'Reaction Burst' },
  conditioning: { ar: 'اللياقة ونط الحبل', en: 'HIIT & Jump Rope' },
  combos: { ar: 'الكومبو والإتقان', en: 'Combo Mastery' },
  sparring: { ar: 'اسبارنج حي AI', en: 'Live AI Sparring' },
  headfoot: { ar: 'الرأس والقدمين', en: 'Head & Footwork' },
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function estimateCaloriesKcal(
  mode: SessionRecord['mode'],
  durationSec: number,
  strikes: number,
  weightKg: number
): number {
  const safeWeight = Math.max(40, Math.min(160, weightKg || 75));
  const metByMode: Record<string, number> = {
    shadow: 7.8,
    mitts: 9.2,
    heavybag: 10.4,
    cobra: 8.6,
    doubleend: 9.1,
    speedbag: 8.2,
    slipbag: 8.0,
    sticks: 8.0,
    timingrope: 10.6,
    counter: 9.0,
    tactics: 8.2,
    reaction: 8.5,
    conditioning: 11.2,
    combos: 8.4,
    sparring: 10.8,
    headfoot: 7.4,
  };
  const baseMet = metByMode[mode] ?? 8.5;
  const paceBonus = Math.min(2.2, (strikes / Math.max(1, durationSec / 60)) * 0.025);
  const kcalPerMin = ((baseMet + paceBonus) * 3.5 * safeWeight) / 200;
  return Math.max(1, Math.round((kcalPerMin * durationSec) / 60));
}

export function computeCoachAnalysis(record: SessionRecord): {
  scoreOutOf10: number;
  tipAr: string;
  tipEn: string;
} {
  const spm = Math.round((record.strikes / Math.max(15, record.durationSec)) * 60);
  const guardDrops = record.guardDrops ?? 0;
  const radarScore = record.radar?.overall ?? Math.min(96, 62 + Math.round(spm * 0.45));
  const scoreOutOf10 = Number(Math.min(10, Math.max(5.0, radarScore / 10)).toFixed(1));

  if (guardDrops >= 3) {
    return {
      scoreOutOf10,
      tipAr: `هبط دفاعك ${guardDrops} مرات خلال الجلسة — ركّز في الجلسة القادمة على إعادة يديك للذقن فور كل لكمة.`,
      tipEn: `Your guard dropped ${guardDrops} times — focus next session on snapping both hands back to your chin after every punch.`,
    };
  }
  if (record.bestReactionMs !== null && record.bestReactionMs <= 340) {
    return {
      scoreOutOf10,
      tipAr: `رد فعل صاعق (${record.bestReactionMs}ms)! ارفع سرعة الإيقاع بمقدار 0.10x لتحدي نفسك أكثر في الجولة القادمة.`,
      tipEn: `Lightning reaction (${record.bestReactionMs}ms)! Bump tempo +0.10x next session to push your reflex ceiling.`,
    };
  }
  const pb = record.punchBreakdown;
  if (pb && record.strikes >= 12 && pb.hook + pb.uppercut < Math.max(2, record.strikes * 0.15)) {
    return {
      scoreOutOf10,
      tipAr: 'اعتمدت كثيراً على اللكمات المستقيمة — أضف المزيد من الهوك والأبركت لكسر دفاع الخصم وتنويع زواياك.',
      tipEn: 'Heavy straight-punch focus today — weave in more hooks and uppercuts next round to open new angles.',
    };
  }
  if (spm >= 45) {
    return {
      scoreOutOf10,
      tipAr: `كثافة هجومية ممتازة (${spm} لكمة/دقيقة) ودقة دفاع ${record.accuracy}%! استعد لزيادة عدد الجولات.`,
      tipEn: `Relentless pace (${spm} SPM) with ${record.accuracy}% defense accuracy! You are ready to add another round.`,
    };
  }
  return {
    scoreOutOf10,
    tipAr: 'أداء متوازن وثابت! حافظ على انتظام التنفس (الزفير مع كل لكمة) وارفع إيقاع الكومبو تدريجياً.',
    tipEn: 'Solid, composed session! Keep exhaling crisply on every punch and build combo tempo gradually.',
  };
}

function downloadReportPng(
  record: SessionRecord,
  lang: Lang,
  calories: number,
  scoreOutOf10: number,
  tip: string
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep athletic carbon backdrop
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#090B0E');
  bg.addColorStop(0.55, '#111622');
  bg.addColorStop(1, '#080A0E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // Subtle crimson top accent bar
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, 1080, 10);

  // Brand header
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('RINGPULSE', 72, 92);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 24px sans-serif';
  const modeMeta = MODE_LABELS[record.mode] ?? { ar: record.mode, en: record.mode };
  ctx.fillText(
    `${lang === 'ar' ? modeMeta.ar : modeMeta.en} · ${formatDuration(record.durationSec)}`,
    72,
    136
  );

  // Overall Rating Circle
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(920, 118, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${scoreOutOf10.toFixed(1)}`, 920, 128);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('/ 10', 920, 156);
  ctx.textAlign = 'left';

  // Program banner if present
  if (record.programTitleEn) {
    ctx.fillStyle = '#182032';
    ctx.fillRect(72, 180, 936, 62);
    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(
      `PROGRAM COMPLETED · ${record.programTitleEn} (Day ${record.programDayNumber ?? 1})`,
      96,
      220
    );
  }

  // 4 Key Metric Cards
  const spm = Math.round((record.strikes / Math.max(15, record.durationSec)) * 60);
  const cards = [
    { label: 'TOTAL STRIKES', value: `${record.strikes}`, color: '#FFFFFF' },
    { label: 'PACE (SPM)', value: `${spm}`, color: '#F59E0B' },
    { label: 'ACCURACY', value: `${record.accuracy}%`, color: '#10B981' },
    { label: 'CALORIES', value: `${calories} kcal`, color: '#38BDF8' },
  ];

  cards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 72 + col * 484;
    const y = 280 + row * 185;
    ctx.fillStyle = '#131926';
    ctx.fillRect(x, y, 452, 155);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 452, 155);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(c.label, x + 32, y + 52);

    ctx.fillStyle = c.color;
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(c.value, x + 32, y + 122);
  });

  // Punch Distribution bars
  const pb: PunchBreakdown = record.punchBreakdown ?? {
    jab: Math.round(record.strikes * 0.36),
    cross: Math.round(record.strikes * 0.28),
    hook: Math.round(record.strikes * 0.2),
    uppercut: Math.round(record.strikes * 0.1),
    body: Math.max(0, record.strikes - Math.round(record.strikes * 0.94)),
  };
  const totalPb = Math.max(1, pb.jab + pb.cross + pb.hook + pb.uppercut + pb.body);
  const rows = [
    { label: 'JAB (1)', val: pb.jab, color: '#38BDF8' },
    { label: 'CROSS (2)', val: pb.cross, color: '#DC2626' },
    { label: 'HOOKS (3/4)', val: pb.hook, color: '#F59E0B' },
    { label: 'UPPERCUTS (5/6)', val: pb.uppercut, color: '#10B981' },
    { label: 'BODY SHOTS', val: pb.body, color: '#A78BFA' },
  ];

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('PUNCH DISTRIBUTION', 72, 710);

  rows.forEach((r, i) => {
    const y = 755 + i * 74;
    const pct = Math.round((r.val / totalPb) * 100);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(r.label, 72, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${r.val} (${pct}%)`, 1008, y);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(72, y + 16, 936, 18);
    ctx.fillStyle = r.color;
    ctx.fillRect(72, y + 16, Math.max(8, Math.round((936 * pct) / 100)), 18);
  });

  // Coach Tip Box
  ctx.fillStyle = '#131926';
  ctx.fillRect(72, 1140, 936, 138);
  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('COACH NOTE', 100, 1184);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(tip.slice(0, 82), 100, 1228);
  if (tip.length > 82) {
    ctx.fillText(tip.slice(82, 164), 100, 1260);
  }

  const link = document.createElement('a');
  link.download = `ringpulse-report-${new Date(record.dateIso).toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function PostWorkoutReportModal({
  open,
  lang,
  record,
  weightKg,
  recentAvgStrikes = 0,
  onOpenFighterCard,
  onClose,
}: PostWorkoutReportModalProps) {
  const [aiAnalysis, setAiAnalysis] = useState<AiSessionAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setAiAnalysis(null);
    setAiError(null);
    setAiLoading(false);
  }, [record?.id, open]);

  if (!open || !record) return null;

  const handleRunDeepAi = async () => {
    setAiLoading(true);
    setAiError(null);
    const res = await requestAiSessionAnalysis(record, recentAvgStrikes);
    setAiLoading(false);
    if (res.analysis) {
      setAiAnalysis(res.analysis);
    } else if (res.error) {
      setAiError(res.error);
    }
  };

  const modeMeta = MODE_LABELS[record.mode] ?? { ar: record.mode, en: record.mode };
  const spm = Math.round((record.strikes / Math.max(15, record.durationSec)) * 60);
  const calories =
    record.caloriesKcal ??
    estimateCaloriesKcal(record.mode, record.durationSec, record.strikes, weightKg);
  const analysis = computeCoachAnalysis(record);
  const scoreOutOf10 = record.scoreOutOf10 ?? analysis.scoreOutOf10;
  const coachTip =
    lang === 'ar'
      ? record.coachTipAr ?? analysis.tipAr
      : record.coachTipEn ?? analysis.tipEn;

  const pb: PunchBreakdown = record.punchBreakdown ?? {
    jab: Math.round(record.strikes * 0.36),
    cross: Math.round(record.strikes * 0.28),
    hook: Math.round(record.strikes * 0.2),
    uppercut: Math.round(record.strikes * 0.1),
    body: Math.max(0, record.strikes - Math.round(record.strikes * 0.94)),
  };
  const totalPb = Math.max(1, pb.jab + pb.cross + pb.hook + pb.uppercut + pb.body);

  const punchRows = [
    { key: 'jab', ar: 'جاب (1)', en: 'Jab (1)', count: pb.jab, color: '#38BDF8' },
    { key: 'cross', ar: 'كروس (2)', en: 'Cross (2)', count: pb.cross, color: '#DC2626' },
    { key: 'hook', ar: 'هوك (3 / 4)', en: 'Hooks (3 / 4)', count: pb.hook, color: '#F59E0B' },
    {
      key: 'uppercut',
      ar: 'أبركت (5 / 6)',
      en: 'Uppercuts (5 / 6)',
      count: pb.uppercut,
      color: '#10B981',
    },
    { key: 'body', ar: 'لكمات الجسم', en: 'Body Shots', count: pb.body, color: '#A78BFA' },
  ];

  const roundStrikes =
    record.roundStrikes && record.roundStrikes.length > 0
      ? record.roundStrikes
      : [record.strikes];
  const maxRoundStrike = Math.max(1, ...roundStrikes);

  const guardDrops = record.guardDrops ?? 0;
  const guardDiscipline = Math.max(40, 100 - guardDrops * 12);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92dvh] bg-[#0B0F17] border-t sm:border border-white/12 rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-xs font-semibold text-[#F59E0B] flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'تقرير ما بعد الحصة' : 'Post-Workout Breakdown'}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
              {lang === 'ar' ? modeMeta.ar : modeMeta.en} ·{' '}
              <span className="font-mono-tabular text-[#CBD5E1]">
                {formatDuration(record.durationSec)}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-end">
              <div className="font-mono-tabular text-2xl font-black text-white leading-none">
                {scoreOutOf10.toFixed(1)}
                <span className="text-xs font-semibold text-[#94A3B8]">/10</span>
              </div>
              {record.xpEarned !== undefined && record.xpEarned > 0 && (
                <div className="font-mono-tabular text-[11px] font-bold text-[#10B981] mt-0.5">
                  +{record.xpEarned} XP
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/12 text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Analytics Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Program Day Completed Banner */}
          {record.programTitleAr && (
            <div className="bg-[#064E3B]/35 border border-[#10B981]/45 rounded-2xl px-4 py-3 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-[#ECFDF5]">
                  {lang === 'ar'
                    ? `تم إكمال اليوم ${record.programDayNumber ?? 1} من البرنامج!`
                    : `Program Day ${record.programDayNumber ?? 1} Completed!`}
                </div>
                <div className="text-[#A7F3D0] mt-0.5">
                  {lang === 'ar' ? record.programTitleAr : record.programTitleEn}
                </div>
              </div>
            </div>
          )}

          {/* 4 Primary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#111723] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[11px] text-[#94A3B8]">
                {lang === 'ar' ? 'إجمالي اللكمات' : 'Total Strikes'}
              </div>
              <div className="font-mono-tabular text-2xl font-black text-white mt-1">
                {record.strikes}
              </div>
            </div>

            <div className="bg-[#111723] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[11px] text-[#94A3B8]">
                {lang === 'ar' ? 'الوتيرة (لكمة/د)' : 'Pace (SPM)'}
              </div>
              <div className="font-mono-tabular text-2xl font-black text-[#F59E0B] mt-1">
                {spm}
              </div>
            </div>

            <div className="bg-[#111723] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[11px] text-[#94A3B8]">
                {lang === 'ar' ? 'دقة الدفاع' : 'Defense Acc'}
              </div>
              <div className="font-mono-tabular text-2xl font-black text-[#10B981] mt-1">
                {record.accuracy}%
              </div>
            </div>

            <div className="bg-[#111723] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>{lang === 'ar' ? 'السعرات المحروقة' : 'Calories'}</span>
              </div>
              <div className="font-mono-tabular text-2xl font-black text-[#38BDF8] mt-1">
                {calories}
                <span className="text-xs font-semibold text-[#94A3B8] ms-1">kcal</span>
              </div>
            </div>
          </div>

          {/* Secondary Reflex & Guard Discipline Strip */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="bg-[#101521] border border-white/[0.07] rounded-xl px-3 py-2.5 flex items-center justify-between">
              <span className="text-[#94A3B8] flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
                {lang === 'ar' ? 'انضباط الجارد' : 'Guard'}
              </span>
              <span className="font-mono-tabular font-bold text-white">{guardDiscipline}%</span>
            </div>
            <div className="bg-[#101521] border border-white/[0.07] rounded-xl px-3 py-2.5 flex items-center justify-between">
              <span className="text-[#94A3B8] flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                {lang === 'ar' ? 'أسرع رد' : 'Reaction'}
              </span>
              <span className="font-mono-tabular font-bold text-[#F59E0B]">
                {record.bestReactionMs ? `${record.bestReactionMs}ms` : '--'}
              </span>
            </div>
            <div className="bg-[#101521] border border-white/[0.07] rounded-xl px-3 py-2.5 flex items-center justify-between">
              <span className="text-[#94A3B8]">{lang === 'ar' ? 'التفاديات' : 'Dodges'}</span>
              <span className="font-mono-tabular font-bold text-[#10B981]">{record.dodges}</span>
            </div>
          </div>

          {/* Punch Breakdown Distribution */}
          <div className="bg-[#101521] border border-white/[0.08] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-bold text-white">
                {lang === 'ar' ? 'توزيع أنواع اللكمات' : 'Punch Type Breakdown'}
              </h3>
              <span className="text-[#94A3B8] font-mono-tabular">
                {record.strikes} {lang === 'ar' ? 'لكمة' : 'total'}
              </span>
            </div>
            <div className="space-y-2.5">
              {punchRows.map((row) => {
                const pct = record.strikes > 0 ? Math.round((row.count / totalPb) * 100) : 0;
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#E2E8F0]">
                        {lang === 'ar' ? row.ar : row.en}
                      </span>
                      <span className="font-mono-tabular text-[#CBD5E1]">
                        {row.count} · {pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-Round Intensity Chart */}
          <div className="bg-[#101521] border border-white/[0.08] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-white">
              {lang === 'ar' ? 'شدة الأداء لكل جولة (اللكمات)' : 'Per-Round Strike Output'}
            </h3>
            <div className="flex items-end gap-2.5 h-24 pt-2">
              {roundStrikes.map((val, idx) => {
                const heightPct = Math.max(12, Math.round((val / maxRoundStrike) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-mono-tabular text-[11px] font-bold text-[#CBD5E1]">
                      {val}
                    </span>
                    <div className="w-full max-w-[44px] bg-white/[0.07] rounded-t-lg h-full flex items-end overflow-hidden">
                      <div
                        className="w-full bg-gradient-to-t from-[#DC2626] to-[#F59E0B] rounded-t-lg transition-all duration-300"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      R{idx + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Smart Coach Analysis + Deep AI Fight Breakdown */}
          <div className="bg-[#131926] border border-[#F59E0B]/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#FEF3C7]">
                    {lang === 'ar' ? 'توصية المدرب للجلسة القادمة' : 'Coach Insight for Next Session'}
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{coachTip}</p>
                </div>
              </div>
              {!aiAnalysis && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleRunDeepAi}
                  className="shrink-0 px-3 py-2 rounded-xl bg-[#0C263B] hover:bg-[#123654] border border-[#38BDF8]/45 text-[11px] font-bold text-[#BAE6FD] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                  )}
                  <span>{lang === 'ar' ? 'تحليل عميق AI' : 'Deep AI Report'}</span>
                </button>
              )}
            </div>

            {aiError && (
              <div className="text-[11px] text-[#FCA5A5] bg-[#450A0A]/50 border border-[#EF4444]/35 rounded-xl px-3 py-2">
                {aiError}
              </div>
            )}

            {aiAnalysis && (
              <div className="pt-2.5 border-t border-white/[0.08] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">
                    {lang === 'ar' ? aiAnalysis.headlineAr : aiAnalysis.headlineEn}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/10 text-[#38BDF8]">
                    {aiAnalysis.source === 'gemini'
                      ? lang === 'ar'
                        ? 'مدرب AI سحابي'
                        : 'Cloud AI Coach'
                      : lang === 'ar'
                      ? 'تحليل محلي أوفلاين'
                      : 'Offline Local'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="bg-[#064E3B]/25 border border-[#10B981]/30 rounded-xl p-2.5">
                    <div className="text-[10px] font-bold text-[#34D399] mb-0.5">
                      {lang === 'ar' ? 'أبرز نقطة قوة' : 'Top Strength'}
                    </div>
                    <p className="text-[#E2E8F0] leading-relaxed">
                      {lang === 'ar' ? aiAnalysis.strengthAr : aiAnalysis.strengthEn}
                    </p>
                  </div>
                  <div className="bg-[#78350F]/25 border border-[#F59E0B]/30 rounded-xl p-2.5">
                    <div className="text-[10px] font-bold text-[#FBBF24] mb-0.5">
                      {lang === 'ar' ? 'نقطة التحسين الأهم' : 'Key Adjustment'}
                    </div>
                    <p className="text-[#E2E8F0] leading-relaxed">
                      {lang === 'ar' ? aiAnalysis.fixAr : aiAnalysis.fixEn}
                    </p>
                  </div>
                </div>
                <div className="bg-[#0C1D2E]/50 border border-[#38BDF8]/25 rounded-xl px-3 py-2 text-[#BAE6FD]">
                  <strong className="text-white">
                    {lang === 'ar' ? 'التمرين المقترح القادم:' : 'Next Recommended Drill:'}
                  </strong>{' '}
                  {lang === 'ar' ? aiAnalysis.nextDrillAr : aiAnalysis.nextDrillEn}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#0B0F17] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadReportPng(record, lang, calories, scoreOutOf10, analysis.tipEn)
            }
            className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151C2B] hover:bg-[#1E273B] border border-white/12 text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#38BDF8]" />
            <span>{lang === 'ar' ? 'حفظ التقرير (PNG)' : 'Save Report PNG'}</span>
          </button>

          <div className="flex items-center gap-2 flex-1 sm:flex-none justify-end">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFighterCard();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151C2B] hover:bg-[#1E273B] border border-[#F59E0B]/35 text-xs font-bold text-[#FEF3C7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#F59E0B]" />
              <span>{lang === 'ar' ? 'بطاقة الملاكم' : 'Fighter Card'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'تم' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
