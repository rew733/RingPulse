import type {
  FighterProfile,
  FighterRadarMetrics,
  FighterTier,
  Lang,
  SessionRecord,
} from '../types/boxing';

const PROFILE_KEY = 'ringpulse_fighter_profile_v1';

export interface BadgeDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
}

export const BADGE_CATALOG: BadgeDef[] = [
  {
    id: 'first_bell',
    nameAr: 'جرس البداية',
    nameEn: 'First Bell',
    descAr: 'إكمال أول جولة تدريبية',
    descEn: 'Complete your first training session',
  },
  {
    id: 'century_striker',
    nameAr: 'مئوية اللكمات',
    nameEn: '100-Punch Club',
    descAr: 'تسديد 100 لكمة في جلسة واحدة',
    descEn: 'Land 100+ strikes in a single session',
  },
  {
    id: 'reflex_viper',
    nameAr: 'رد فعل خاطف',
    nameEn: 'Viper Reflex',
    descAr: 'تسجيل سرعة رد فعل أقل من 380ms',
    descEn: 'Record reaction time under 380ms',
  },
  {
    id: 'iron_guard',
    nameAr: 'دفاع حديدي',
    nameEn: 'Iron Guard',
    descAr: 'إنهاء جولة بدون أي هبوط للدفاع',
    descEn: 'Finish a round with zero guard drops',
  },
  {
    id: 'streak_3',
    nameAr: 'انضباط 3 أيام',
    nameEn: '3-Day Streak',
    descAr: 'التدريب 3 أيام متتالية',
    descEn: 'Train 3 consecutive days',
  },
  {
    id: 'camp_finisher',
    nameAr: 'بطل المعسكر',
    nameEn: 'Camp Finisher',
    descAr: 'إتمام معسكر تدريبي متعدد الجولات',
    descEn: 'Complete a full multi-round camp',
  },
];

export const TIER_THRESHOLDS: {
  tier: FighterTier;
  minXp: number;
  nameAr: string;
  nameEn: string;
  color: string;
}[] = [
  { tier: 'amateur', minXp: 0, nameAr: 'هاوٍ', nameEn: 'Amateur', color: '#94A3B8' },
  { tier: 'contender', minXp: 400, nameAr: 'منافس', nameEn: 'Contender', color: '#38BDF8' },
  { tier: 'pro', minXp: 1200, nameAr: 'محترف', nameEn: 'Pro Fighter', color: '#10B981' },
  { tier: 'champion', minXp: 2800, nameAr: 'بطل الحلبة', nameEn: 'Champion', color: '#F59E0B' },
  { tier: 'legend', minXp: 6000, nameAr: 'أسطورة', nameEn: 'Legend', color: '#EF4444' },
];

export function getTierMeta(tier: FighterTier) {
  return TIER_THRESHOLDS.find((t) => t.tier === tier) ?? TIER_THRESHOLDS[0];
}

export function getNextTierMeta(xp: number) {
  for (const t of TIER_THRESHOLDS) {
    if (xp < t.minXp) return t;
  }
  return null;
}

export function computeTierForXp(xp: number): FighterTier {
  let current: FighterTier = 'amateur';
  for (const t of TIER_THRESHOLDS) {
    if (xp >= t.minXp) current = t.tier;
  }
  return current;
}

export function getDefaultFighterProfile(): FighterProfile {
  return {
    xp: 0,
    tier: 'amateur',
    dailyStreak: 0,
    lastTrainedDate: null,
    totalSessions: 0,
    bestRoundStrikes: 0,
    bestRoundPace: 28,
    bestReactionMs: null,
    badges: [],
    lastRadar: null,
  };
}

export function loadFighterProfile(): FighterProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return getDefaultFighterProfile();
    const parsed = JSON.parse(raw) as Partial<FighterProfile>;
    return { ...getDefaultFighterProfile(), ...parsed };
  } catch {
    return getDefaultFighterProfile();
  }
}

export function saveFighterProfile(profile: FighterProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

function clampScore(v: number): number {
  return Math.max(18, Math.min(99, Math.round(v)));
}

export function computeSessionRadar(input: {
  durationSec: number;
  strikes: number;
  dodges: number;
  hitsTaken: number;
  bestReactionMs: number | null;
  guardDrops: number;
  exactMatches: number;
}): FighterRadarMetrics {
  const mins = Math.max(0.25, input.durationSec / 60);
  const pace = input.strikes / mins; // strikes per minute

  const volume = clampScore(32 + pace * 1.15);
  const speed = clampScore(
    input.bestReactionMs !== null
      ? 105 - input.bestReactionMs * 0.085
      : 48 + Math.min(46, pace * 0.85)
  );
  const reflex = clampScore(
    input.bestReactionMs !== null
      ? 108 - input.bestReactionMs * 0.095
      : 52 + input.dodges * 3.5
  );
  const guard = clampScore(96 - input.guardDrops * 14);
  const totalDef = input.dodges + input.hitsTaken;
  const defense = clampScore(totalDef > 0 ? (input.dodges / totalDef) * 100 : 72);
  const timing = clampScore(
    input.strikes > 0
      ? 55 + (input.exactMatches / Math.max(1, input.strikes)) * 44
      : 60
  );

  const overall = Math.round((speed + reflex + guard + volume + defense + timing) / 6);

  return { speed, reflex, guard, volume, defense, timing, overall };
}

function getLocalDateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function isYesterday(prevDateKey: string | null, today: Date): boolean {
  if (!prevDateKey) return false;
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  return prevDateKey === getLocalDateKey(y);
}

export function applySessionToProfile(
  prev: FighterProfile,
  session: SessionRecord,
  options?: { completedCamp?: boolean }
): { profile: FighterProfile; xpEarned: number; newBadges: string[]; radar: FighterRadarMetrics } {
  const radar =
    session.radar ??
    computeSessionRadar({
      durationSec: session.durationSec,
      strikes: session.strikes,
      dodges: session.dodges,
      hitsTaken: session.hitsTaken,
      bestReactionMs: session.bestReactionMs,
      guardDrops: session.guardDrops ?? 0,
      exactMatches: session.exactMatches ?? 0,
    });

  const mins = Math.max(0.25, session.durationSec / 60);
  const pace = Math.round(session.strikes / mins);

  const xpEarned = Math.max(
    35,
    Math.round(
      session.durationSec * 0.4 +
        session.strikes * 1.4 +
        session.dodges * 4 +
        radar.overall * 0.9 +
        (options?.completedCamp ? 180 : 0)
    )
  );

  const today = new Date();
  const todayKey = getLocalDateKey(today);
  let dailyStreak = prev.dailyStreak;
  if (prev.lastTrainedDate !== todayKey) {
    dailyStreak = isYesterday(prev.lastTrainedDate, today) ? prev.dailyStreak + 1 : 1;
  }

  const nextXp = prev.xp + xpEarned;
  const nextTier = computeTierForXp(nextXp);

  const badges = new Set(prev.badges);
  const newBadges: string[] = [];
  const grant = (id: string) => {
    if (!badges.has(id)) {
      badges.add(id);
      newBadges.push(id);
    }
  };

  grant('first_bell');
  if (session.strikes >= 100) grant('century_striker');
  if (session.bestReactionMs !== null && session.bestReactionMs < 380) grant('reflex_viper');
  if ((session.guardDrops ?? 0) === 0 && session.durationSec >= 25) grant('iron_guard');
  if (dailyStreak >= 3) grant('streak_3');
  if (options?.completedCamp) grant('camp_finisher');

  const profile: FighterProfile = {
    xp: nextXp,
    tier: nextTier,
    dailyStreak,
    lastTrainedDate: todayKey,
    totalSessions: prev.totalSessions + 1,
    bestRoundStrikes: Math.max(prev.bestRoundStrikes, session.strikes),
    bestRoundPace: Math.max(prev.bestRoundPace, pace),
    bestReactionMs:
      session.bestReactionMs === null
        ? prev.bestReactionMs
        : prev.bestReactionMs === null
        ? session.bestReactionMs
        : Math.min(prev.bestReactionMs, session.bestReactionMs),
    badges: Array.from(badges),
    lastRadar: radar,
  };

  saveFighterProfile(profile);
  return { profile, xpEarned, newBadges, radar };
}

/** Export a high-res shareable Fighter Card PNG offline via Canvas */
export function downloadFighterCardPng(
  profile: FighterProfile,
  radar: FighterRadarMetrics,
  lang: Lang
) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const tier = getTierMeta(profile.tier);

  // Dark fighter card background
  const grad = ctx.createLinearGradient(0, 0, 720, 900);
  grad.addColorStop(0, '#0B0F17');
  grad.addColorStop(0.5, '#131926');
  grad.addColorStop(1, '#080A0F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 900);

  // Outer accent border
  ctx.strokeStyle = tier.color;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 680, 860);

  // Title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RINGPULSE FIGHTER CARD', 360, 85);

  ctx.fillStyle = tier.color;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${lang === 'ar' ? tier.nameAr : tier.nameEn} • ${profile.xp} XP`, 360, 128);

  // Overall Rating Circle
  ctx.fillStyle = 'rgba(220,38,38,0.18)';
  ctx.beginPath();
  ctx.arc(360, 225, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(String(radar.overall), 360, 240);
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('OVERALL', 360, 264);

  // 6-Axis Radar Chart
  const cx = 360;
  const cy = 500;
  const maxR = 165;
  const axes = [
    { label: lang === 'ar' ? 'السرعة' : 'SPEED', val: radar.speed },
    { label: lang === 'ar' ? 'رد الفعل' : 'REFLEX', val: radar.reflex },
    { label: lang === 'ar' ? 'الدفاع' : 'GUARD', val: radar.guard },
    { label: lang === 'ar' ? 'الحجم' : 'VOLUME', val: radar.volume },
    { label: lang === 'ar' ? 'التفادي' : 'DEFENSE', val: radar.defense },
    { label: lang === 'ar' ? 'التوقيت' : 'TIMING', val: radar.timing },
  ];

  // Grid rings
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  [0.33, 0.66, 1].forEach((scale) => {
    ctx.beginPath();
    axes.forEach((_, idx) => {
      const a = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
      const x = cx + Math.cos(a) * maxR * scale;
      const y = cy + Math.sin(a) * maxR * scale;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  });

  // Value polygon
  ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  axes.forEach((ax, idx) => {
    const a = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    const r = (ax.val / 100) * maxR;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 18px sans-serif';
  axes.forEach((ax, idx) => {
    const a = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    const x = cx + Math.cos(a) * (maxR + 36);
    const y = cy + Math.sin(a) * (maxR + 30);
    ctx.fillText(`${ax.label} ${ax.val}`, x, y);
  });

  // Footer metrics
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(
    `Streak: ${profile.dailyStreak}d   •   Best Pace: ${profile.bestRoundPace}/min   •   Sessions: ${profile.totalSessions}`,
    360,
    780
  );

  const link = document.createElement('a');
  link.download = `ringpulse-fighter-card-${radar.overall}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
