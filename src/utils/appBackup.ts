export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_APP_ID = 'RingPulsePro';
const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2 MB safety cap

export const RINGPULSE_BACKUP_KEYS = {
  settings: 'ringpulse_settings_v7',
  fighterProfile: 'ringpulse_fighter_profile_v1',
  sessionHistory: 'ringpulse_session_history_v1',
  customCombos: 'ringpulse_custom_combos_v1',
  customCircuits: 'ringpulse_custom_circuits_v1',
  challengeRecords: 'ringpulse_challenge_records_v1',
  programProgress: 'ringpulse_programs_progress_v1',
  fightNightCareer: 'ringpulse_fight_night_career_v1',
  weeklyPlanDone: 'ringpulse_weekly_plan_done_v1',
  onboarding: 'ringpulse_onboarding_v1',
  fightCamp: 'ringpulse_fight_camp_v1',
} as const;

export type BackupKeyName = keyof typeof RINGPULSE_BACKUP_KEYS;
export type BackupStorageKey = (typeof RINGPULSE_BACKUP_KEYS)[BackupKeyName];

const EXPECTED_TYPES: Record<BackupStorageKey, 'object' | 'array'> = {
  ringpulse_settings_v7: 'object',
  ringpulse_fighter_profile_v1: 'object',
  ringpulse_session_history_v1: 'array',
  ringpulse_custom_combos_v1: 'array',
  ringpulse_custom_circuits_v1: 'array',
  ringpulse_challenge_records_v1: 'object',
  ringpulse_programs_progress_v1: 'object',
  ringpulse_fight_night_career_v1: 'object',
  ringpulse_weekly_plan_done_v1: 'array',
  ringpulse_onboarding_v1: 'object',
  ringpulse_fight_camp_v1: 'object',
};

const ALLOWED_KEYS = new Set<string>(Object.values(RINGPULSE_BACKUP_KEYS));

export interface RingPulseBackupEnvelope {
  app: typeof BACKUP_APP_ID;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  data: Partial<Record<BackupStorageKey, unknown>>;
}

export interface BackupSummary {
  exportedAt: string;
  keysCount: number;
  sessionsCount: number;
  customCombosCount: number;
  customCircuitsCount: number;
  xp: number;
  sanitizedData: Partial<Record<BackupStorageKey, unknown>>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (Array.isArray(value)) {
    return value.slice(0, 1000).map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripUnsafeKeys(v, depth + 1);
    }
    return clean;
  }
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value === null
  ) {
    return value;
  }
  return undefined;
}

function computeSummaryFromData(
  data: Partial<Record<BackupStorageKey, unknown>>,
  exportedAt: string
): BackupSummary {
  const history = data[RINGPULSE_BACKUP_KEYS.sessionHistory];
  const combos = data[RINGPULSE_BACKUP_KEYS.customCombos];
  const circuits = data[RINGPULSE_BACKUP_KEYS.customCircuits];
  const profile = data[RINGPULSE_BACKUP_KEYS.fighterProfile];

  const xpRaw =
    isPlainObject(profile) && typeof profile.xp === 'number' && Number.isFinite(profile.xp)
      ? Math.max(0, Math.round(profile.xp))
      : 0;

  return {
    exportedAt,
    keysCount: Object.keys(data).length,
    sessionsCount: Array.isArray(history) ? history.length : 0,
    customCombosCount: Array.isArray(combos) ? combos.length : 0,
    customCircuitsCount: Array.isArray(circuits) ? circuits.length : 0,
    xp: xpRaw,
    sanitizedData: data,
  };
}

export function buildAppBackup(): { envelope: RingPulseBackupEnvelope; summary: BackupSummary } {
  const data: Partial<Record<BackupStorageKey, unknown>> = {};

  for (const storageKey of Object.values(RINGPULSE_BACKUP_KEYS)) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const expected = EXPECTED_TYPES[storageKey];
      if (expected === 'array' && Array.isArray(parsed)) {
        data[storageKey] = stripUnsafeKeys(parsed);
      } else if (expected === 'object' && isPlainObject(parsed)) {
        data[storageKey] = stripUnsafeKeys(parsed);
      }
    } catch {
      // Skip malformed local entry
    }
  }

  const exportedAt = new Date().toISOString();
  const envelope: RingPulseBackupEnvelope = {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    data,
  };

  return {
    envelope,
    summary: computeSummaryFromData(data, exportedAt),
  };
}

export function downloadAppBackupFile(): { fileName: string; summary: BackupSummary } {
  const { envelope, summary } = buildAppBackup();
  const dateStamp = envelope.exportedAt.slice(0, 10);
  const fileName = `ringpulse-backup-${dateStamp}.json`;
  const jsonText = JSON.stringify(envelope, null, 2);

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return { fileName, summary };
}

export function parseAndValidateBackupText(
  rawText: string
): { ok: true; summary: BackupSummary } | { ok: false; errorAr: string; errorEn: string } {
  if (!rawText || rawText.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      errorAr: 'حجم ملف النسخة الاحتياطية غير صالح أو يتجاوز الحد المسموح (2MB).',
      errorEn: 'Backup file is empty or exceeds the 2MB safety limit.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      errorAr: 'تعذّر قراءة الملف: تأكد أنه ملف JSON صحيح صادر من RingPulse Pro.',
      errorEn: 'Invalid JSON file. Please select a valid RingPulse Pro backup.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      errorAr: 'صيغة الملف غير مدعومة.',
      errorEn: 'Unsupported backup file structure.',
    };
  }

  if (parsed.app !== BACKUP_APP_ID || parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      errorAr: 'هذا الملف ليس نسخة احتياطية متوافقة مع RingPulse Pro.',
      errorEn: 'This file is not a compatible RingPulse Pro backup.',
    };
  }

  if (!isPlainObject(parsed.data)) {
    return {
      ok: false,
      errorAr: 'ملف النسخة الاحتياطية لا يحتوي على بيانات صالحة.',
      errorEn: 'Backup file does not contain a valid data payload.',
    };
  }

  const sanitizedData: Partial<Record<BackupStorageKey, unknown>> = {};
  for (const [key, val] of Object.entries(parsed.data)) {
    if (!ALLOWED_KEYS.has(key)) continue;
    const typedKey = key as BackupStorageKey;
    const expected = EXPECTED_TYPES[typedKey];
    if (expected === 'array' && Array.isArray(val)) {
      sanitizedData[typedKey] = stripUnsafeKeys(val);
    } else if (expected === 'object' && isPlainObject(val)) {
      sanitizedData[typedKey] = stripUnsafeKeys(val);
    }
  }

  if (Object.keys(sanitizedData).length === 0) {
    return {
      ok: false,
      errorAr: 'لم يتم العثور على أي سجلات أو إعدادات قابلة للاستعادة داخل هذا الملف.',
      errorEn: 'No restorable RingPulse records or settings were found in this file.',
    };
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : new Date().toISOString();

  return {
    ok: true,
    summary: computeSummaryFromData(sanitizedData, exportedAt),
  };
}

export function applyAppBackup(sanitizedData: Partial<Record<BackupStorageKey, unknown>>): number {
  let restoredCount = 0;
  for (const [key, value] of Object.entries(sanitizedData)) {
    if (!ALLOWED_KEYS.has(key) || value === undefined) continue;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      restoredCount += 1;
    } catch {
      // Ignore storage quota errors per key
    }
  }
  return restoredCount;
}
