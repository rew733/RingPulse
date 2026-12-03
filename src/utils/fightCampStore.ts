export const FIGHT_CAMP_STORAGE_KEY = 'ringpulse_fight_camp_v1';

export interface WeighInEntry {
  id: string;
  dateIso: string;
  weightKg: number;
}

export interface RecoveryCheckIn {
  dateKey: string; // YYYY-MM-DD
  sleepHours: number; // 4..10
  soreness: 1 | 2 | 3 | 4 | 5; // 1 = fresh, 5 = very sore
  energy: 1 | 2 | 3 | 4 | 5; // 1 = drained, 5 = peak
  readinessScore: number; // 0..100
}

export interface FightCampData {
  targetWeightKg: number;
  weighIns: WeighInEntry[];
  recoveryLogs: RecoveryCheckIn[];
  wrapStyle: 'pro180' | 'quick120';
}

export interface WeightClassInfo {
  id: string;
  maxKg: number;
  nameAr: string;
  nameEn: string;
  limitLabel: string;
}

export const BOXING_WEIGHT_CLASSES: WeightClassInfo[] = [
  { id: 'fly', maxKg: 52.2, nameAr: 'وزن الذبابة', nameEn: 'Flyweight', limitLabel: '≤ 52.2 kg' },
  { id: 'bantam', maxKg: 55.3, nameAr: 'وزن الديك', nameEn: 'Bantamweight', limitLabel: '≤ 55.3 kg' },
  { id: 'feather', maxKg: 57.2, nameAr: 'وزن الريشة', nameEn: 'Featherweight', limitLabel: '≤ 57.2 kg' },
  { id: 'light', maxKg: 61.2, nameAr: 'الوزن الخفيف', nameEn: 'Lightweight', limitLabel: '≤ 61.2 kg' },
  { id: 'super_light', maxKg: 63.5, nameAr: 'فوق الخفيف', nameEn: 'Super Lightweight', limitLabel: '≤ 63.5 kg' },
  { id: 'welter', maxKg: 66.7, nameAr: 'وزن الوسط', nameEn: 'Welterweight', limitLabel: '≤ 66.7 kg' },
  { id: 'super_welter', maxKg: 69.9, nameAr: 'فوق الوسط', nameEn: 'Super Welterweight', limitLabel: '≤ 69.9 kg' },
  { id: 'middle', maxKg: 72.6, nameAr: 'الوزن المتوسط', nameEn: 'Middleweight', limitLabel: '≤ 72.6 kg' },
  { id: 'super_middle', maxKg: 76.2, nameAr: 'فوق المتوسط', nameEn: 'Super Middleweight', limitLabel: '≤ 76.2 kg' },
  { id: 'light_heavy', maxKg: 79.4, nameAr: 'خفيف الثقيل', nameEn: 'Light Heavyweight', limitLabel: '≤ 79.4 kg' },
  { id: 'cruiser', maxKg: 90.7, nameAr: 'وزن الكروزر', nameEn: 'Cruiserweight', limitLabel: '≤ 90.7 kg' },
  { id: 'heavy', maxKg: 999, nameAr: 'الوزن الثقيل', nameEn: 'Heavyweight', limitLabel: '90.7+ kg' },
];

export function getWeightClassForKg(kg: number): WeightClassInfo {
  const safe = Number.isFinite(kg) && kg > 0 ? kg : 75;
  return BOXING_WEIGHT_CLASSES.find((c) => safe <= c.maxKg) ?? BOXING_WEIGHT_CLASSES[BOXING_WEIGHT_CLASSES.length - 1];
}

export function computeReadinessScore(
  sleepHours: number,
  soreness: 1 | 2 | 3 | 4 | 5,
  energy: 1 | 2 | 3 | 4 | 5
): number {
  const sleepPts = Math.min(40, Math.max(8, Math.round(((sleepHours - 4) / 4.5) * 40)));
  const energyPts = Math.round(((energy - 1) / 4) * 35);
  const freshnessPts = Math.round(((5 - soreness) / 4) * 25);
  return Math.max(15, Math.min(100, sleepPts + energyPts + freshnessPts));
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadFightCampData(defaultWeightKg = 75): FightCampData {
  const safeDefault = Math.max(40, Math.min(160, Math.round(defaultWeightKg * 10) / 10));
  const fallback: FightCampData = {
    targetWeightKg: Math.max(45, Math.round((safeDefault - 2) * 10) / 10),
    weighIns: [],
    recoveryLogs: [],
    wrapStyle: 'pro180',
  };
  try {
    const raw = localStorage.getItem(FIGHT_CAMP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<FightCampData>;
    return {
      targetWeightKg:
        typeof parsed.targetWeightKg === 'number' && parsed.targetWeightKg >= 40 && parsed.targetWeightKg <= 160
          ? parsed.targetWeightKg
          : fallback.targetWeightKg,
      weighIns: Array.isArray(parsed.weighIns) ? parsed.weighIns.slice(-30) : [],
      recoveryLogs: Array.isArray(parsed.recoveryLogs) ? parsed.recoveryLogs.slice(-21) : [],
      wrapStyle: parsed.wrapStyle === 'quick120' ? 'quick120' : 'pro180',
    };
  } catch {
    return fallback;
  }
}

export function saveFightCampData(data: FightCampData): void {
  try {
    localStorage.setItem(
      FIGHT_CAMP_STORAGE_KEY,
      JSON.stringify({
        ...data,
        weighIns: data.weighIns.slice(-30),
        recoveryLogs: data.recoveryLogs.slice(-21),
      })
    );
  } catch {
    // ignore storage quota error
  }
}
