import { Award, Download, Flame, Trophy, X } from 'lucide-react';
import type { FighterProfile, FighterRadarMetrics, Lang } from '../types/boxing';
import {
  BADGE_CATALOG,
  downloadFighterCardPng,
  getNextTierMeta,
  getTierMeta,
} from '../utils/fighterProfile';

interface FighterCardModalProps {
  open: boolean;
  lang: Lang;
  profile: FighterProfile;
  radar: FighterRadarMetrics;
  xpEarned?: number;
  newBadges?: string[];
  onClose: () => void;
}

export function FighterCardModal({
  open,
  lang,
  profile,
  radar,
  xpEarned = 0,
  newBadges = [],
  onClose,
}: FighterCardModalProps) {
  if (!open) return null;

  const tier = getTierMeta(profile.tier);
  const nextTier = getNextTierMeta(profile.xp);
  const prevMin = tier.minXp;
  const xpProgress = nextTier
    ? Math.min(100, Math.round(((profile.xp - prevMin) / Math.max(1, nextTier.minXp - prevMin)) * 100))
    : 100;

  const cx = 130;
  const cy = 126;
  const maxR = 82;

  const axes = [
    { key: 'speed', ar: 'السرعة', en: 'SPEED', val: radar.speed },
    { key: 'reflex', ar: 'رد الفعل', en: 'REFLEX', val: radar.reflex },
    { key: 'guard', ar: 'الدفاع', en: 'GUARD', val: radar.guard },
    { key: 'volume', ar: 'الحجم', en: 'VOLUME', val: radar.volume },
    { key: 'defense', ar: 'التفادي', en: 'DEFENSE', val: radar.defense },
    { key: 'timing', ar: 'التوقيت', en: 'TIMING', val: radar.timing },
  ];

  const polyPoints = (scale: number, useVals = false) =>
    axes
      .map((ax, idx) => {
        const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
        const r = useVals ? (ax.val / 100) * maxR : maxR * scale;
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#0D1118] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-[#121722]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5" style={{ color: tier.color }} />
            <div>
              <h2 className="text-base font-bold text-white">
                {lang === 'ar' ? 'بطاقة أداء الملاكم' : 'Fighter Performance Card'}
              </h2>
              <div className="text-xs font-semibold" style={{ color: tier.color }}>
                {lang === 'ar' ? tier.nameAr : tier.nameEn} • {profile.xp} XP
                {xpEarned > 0 && (
                  <span className="ms-1.5 text-[#10B981]">+{xpEarned} XP</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Overall + Radar Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex justify-center">
              <svg viewBox="0 0 260 252" className="w-60 h-56">
                {[0.33, 0.66, 1].map((s) => (
                  <polygon
                    key={s}
                    points={polyPoints(s)}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="1"
                  />
                ))}
                {axes.map((_, idx) => {
                  const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
                  return (
                    <line
                      key={idx}
                      x1={cx}
                      y1={cy}
                      x2={cx + Math.cos(angle) * maxR}
                      y2={cy + Math.sin(angle) * maxR}
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="1"
                    />
                  );
                })}
                <polygon
                  points={polyPoints(1, true)}
                  fill="rgba(220, 38, 38, 0.34)"
                  stroke="#EF4444"
                  strokeWidth="2.4"
                />
                {axes.map((ax, idx) => {
                  const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
                  const lx = cx + Math.cos(angle) * (maxR + 24);
                  const ly = cy + Math.sin(angle) * (maxR + 18);
                  return (
                    <text
                      key={ax.key}
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#E2E8F0"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {lang === 'ar' ? ax.ar : ax.en} {ax.val}
                    </text>
                  );
                })}
              </svg>
            </div>

            <div className="space-y-3">
              <div className="bg-[#141923] border border-white/[0.08] rounded-xl p-3.5 text-center">
                <div className="text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'التقييم العام للجولة' : 'Overall Rating'}
                </div>
                <div className="font-display text-5xl font-bold text-white mt-0.5">
                  {radar.overall}
                </div>
                <div className="text-[11px] font-semibold text-[#F59E0B] mt-1 inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar'
                      ? `سلسلة التدريب: ${profile.dailyStreak} أيام`
                      : `Daily Streak: ${profile.dailyStreak}d`}
                  </span>
                </div>
              </div>

              {/* Next Rank XP Bar */}
              <div className="bg-[#141923] border border-white/[0.08] rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#94A3B8]">
                    {nextTier
                      ? lang === 'ar'
                        ? `الرتبة التالية: ${nextTier.nameAr}`
                        : `Next: ${nextTier.nameEn}`
                      : lang === 'ar'
                      ? 'أعلى رتبة (أسطورة)'
                      : 'Max Rank Reached'}
                  </span>
                  <span className="font-mono-tabular text-white font-bold">{xpProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-all"
                    style={{ width: `${xpProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Newly Unlocked / Total Badges */}
          {profile.badges.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#F59E0B]" />
                <span>
                  {lang === 'ar'
                    ? `الشارات المفتوحة (${profile.badges.length}/${BADGE_CATALOG.length})`
                    : `Unlocked Badges (${profile.badges.length}/${BADGE_CATALOG.length})`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.badges.map((bid) => {
                  const def = BADGE_CATALOG.find((b) => b.id === bid);
                  if (!def) return null;
                  const isFresh = newBadges.includes(bid);
                  return (
                    <span
                      key={bid}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        isFresh
                          ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FEF3C7]'
                          : 'bg-[#161B26] border-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      {lang === 'ar' ? def.nameAr : def.nameEn}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => downloadFighterCardPng(profile, radar, lang)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'حفظ ومشاركة البطاقة (PNG)' : 'Download Fighter Card (PNG)'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl bg-[#161B26] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
