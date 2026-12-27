import { createDefaultProfile, SPLIT_PROGRAMS } from '../constants/defaults';
import type { DailyLog, FoodItem, PersistedData, ThemeMode, UserProfile } from '../types/metricia';

const DATA_KEY = 'metricia_data_v2';
const LEGACY_DATA_KEY = 'workout_journey_tracker_v1';
const PROFILE_KEY = 'metricia_profile_v2';
const LEGACY_PROFILE_KEY = 'workout_journey_profile_v2';
const THEME_KEY = 'metricia_theme_v2';
const LEGACY_THEME_KEY = 'workout_journey_theme_v1';
const GEMINI_KEY_STORAGE = 'metricia_gemini_api_key_v1';
const CUSTOM_FOODS_KEY = 'metricia_custom_foods_v1';
const SUPABASE_CONFIG_KEY = 'metricia_supabase_config_v1';

const memoryFallback = new Map<string, string>();
let persistentAvailable = true;

try {
  const probe = '__metricia_probe__';
  window.localStorage.setItem(probe, '1');
  window.localStorage.removeItem(probe);
} catch {
  persistentAvailable = false;
}

export function isLocalStoragePersistent(): boolean {
  return persistentAvailable;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    persistentAvailable = false;
    return memoryFallback.get(key) ?? null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    persistentAvailable = false;
    memoryFallback.set(key, val);
  }
}

export function loadTheme(): ThemeMode {
  const saved = safeGet(THEME_KEY) ?? safeGet(LEGACY_THEME_KEY);
  return saved === 'light' ? 'light' : 'dark';
}

export function saveTheme(mode: ThemeMode): void {
  safeSet(THEME_KEY, mode);
}

export function mergeWithDefaultProfile(partial?: Partial<UserProfile> | null): UserProfile {
  const def = createDefaultProfile();
  if (!partial || typeof partial !== 'object') return def;

  const splitProgram =
    partial.splitProgram && SPLIT_PROGRAMS[partial.splitProgram] ? partial.splitProgram : def.splitProgram;

  return {
    ...def,
    ...partial,
    splitProgram,
    dayTypes: {
      mwf: { ...def.dayTypes.mwf, ...(partial.dayTypes?.mwf ?? {}) },
      tthu: { ...def.dayTypes.tthu, ...(partial.dayTypes?.tthu ?? {}) },
      wknd: { ...def.dayTypes.wknd, ...(partial.dayTypes?.wknd ?? {}) },
    },
  };
}

export function loadProfile(): UserProfile {
  const raw = safeGet(PROFILE_KEY) ?? safeGet(LEGACY_PROFILE_KEY);
  if (!raw) return createDefaultProfile();
  try {
    return mergeWithDefaultProfile(JSON.parse(raw) as Partial<UserProfile>);
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: UserProfile): void {
  safeSet(PROFILE_KEY, JSON.stringify(profile));
}

const SAFE_ISO_DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function clampString(val: unknown, maxLen = 200): string {
  return typeof val === 'string' ? val.slice(0, maxLen) : '';
}

export function sanitizeDailyLog(raw: Record<string, unknown>, fallbackDate?: string): DailyLog | null {
  const candidateDate = typeof raw.date === 'string' ? raw.date.trim() : (fallbackDate ?? '').trim();
  if (!SAFE_ISO_DATE_RX.test(candidateDate) || UNSAFE_OBJECT_KEYS.has(candidateDate)) return null;

  const rawSession =
    typeof raw.session === 'string'
      ? raw.session
      : typeof raw.split === 'string'
        ? raw.split
        : 'Rest Day';
  const session = clampString(rawSession, 60) || 'Rest Day';
  const splitProgram =
    raw.splitProgram === 'arnold' || ['Chest/Back', 'Shoulders/Arms', 'Legs'].includes(session)
      ? 'arnold'
      : 'ant_post';

  const rawSupps =
    raw.supplements && typeof raw.supplements === 'object'
      ? (raw.supplements as Record<string, unknown>)
      : null;
  const supplements = rawSupps
    ? {
        creatineGrams:
          typeof rawSupps.creatineGrams === 'number' && Number.isFinite(rawSupps.creatineGrams)
            ? Math.min(50, Math.max(0, rawSupps.creatineGrams))
            : 0,
        fishOilSoftgels:
          typeof rawSupps.fishOilSoftgels === 'number' && Number.isFinite(rawSupps.fishOilSoftgels)
            ? Math.min(20, Math.max(0, Math.round(rawSupps.fishOilSoftgels)))
            : 0,
      }
    : undefined;

  const safeNum = (v: unknown, min: number, max: number): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null;

  const exercises = Array.isArray(raw.exercises)
    ? raw.exercises
        .slice(0, 40)
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          name: clampString(item.name, 120),
          weight:
            typeof item.weight === 'number' && Number.isFinite(item.weight)
              ? item.weight
              : clampString(item.weight, 80),
          weightUnit: (item.weightUnit === 'lbs' ? 'lbs' : 'kg') as 'kg' | 'lbs',
          reps: clampString(item.reps, 80),
        }))
    : [];

  return {
    date: candidateDate,
    dayType: raw.dayType === 'tthu' || raw.dayType === 'wknd' ? raw.dayType : 'mwf',
    targetKcal: safeNum(raw.targetKcal, 500, 15000) ?? 1600,
    targetProtein: safeNum(raw.targetProtein, 20, 600) ?? 145,
    morningWeight: safeNum(raw.morningWeight, 20, 400),
    sleepHours: safeNum(raw.sleepHours, 0, 24) ?? 7.5,
    energyLevel: safeNum(raw.energyLevel, 1, 10) ?? 7,
    calories: safeNum(raw.calories, 0, 25000),
    protein: safeNum(raw.protein, 0, 1000),
    carbs: safeNum(raw.carbs, 0, 2500),
    fat: safeNum(raw.fat, 0, 1000),
    supplements,
    splitProgram,
    session,
    exercises,
    feel:
      raw.feel === 'Strong' || raw.feel === 'Normal' || raw.feel === 'Fatigued' || raw.feel === 'Rest'
        ? raw.feel
        : 'Normal',
    cardioMode: raw.cardioMode === 'Rest' ? 'Rest' : 'Air Walker',
    cardioDuration: safeNum(raw.cardioDuration, 0, 600),
    cardioTimeFinished: clampString(raw.cardioTimeFinished, 20),
    cardioAvgHr: safeNum(raw.cardioAvgHr, 30, 240),
    cardioMaxHr: safeNum(raw.cardioMaxHr, 30, 250),
    inZone2: typeof raw.inZone2 === 'boolean' ? raw.inZone2 : null,
    watchKcal: safeNum(raw.watchKcal, 0, 10000),
    dailySteps: safeNum(raw.dailySteps, 0, 200000),
    updatedAt: clampString(raw.updatedAt, 40) || new Date().toISOString(),
  };
}

export function sanitizePersistedPayload(raw: unknown): PersistedData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as { logs?: unknown; checkins?: unknown };
  if (obj.logs !== undefined && (!obj.logs || typeof obj.logs !== 'object' || Array.isArray(obj.logs))) {
    return null;
  }

  const logs: Record<string, DailyLog> = Object.create(null) as Record<string, DailyLog>;
  if (obj.logs && typeof obj.logs === 'object') {
    const entries = Object.entries(obj.logs as Record<string, unknown>).slice(0, 5000);
    for (const [k, v] of entries) {
      if (UNSAFE_OBJECT_KEYS.has(k)) continue;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const norm = sanitizeDailyLog(v as Record<string, unknown>, k);
        if (norm) logs[norm.date] = norm;
      }
    }
  }

  const checkins = Array.isArray(obj.checkins)
    ? obj.checkins
        .slice(0, 1000)
        .filter(
          (c): c is { date: string; waistCm: number; photosTaken?: boolean } =>
            Boolean(
              c &&
                typeof c === 'object' &&
                typeof (c as { date?: unknown }).date === 'string' &&
                SAFE_ISO_DATE_RX.test((c as { date: string }).date) &&
                typeof (c as { waistCm?: unknown }).waistCm === 'number' &&
                Number.isFinite((c as { waistCm: number }).waistCm),
            ),
        )
        .map((c) => ({
          date: c.date,
          waistCm: Math.min(250, Math.max(30, Number(c.waistCm))),
          photosTaken: Boolean(c.photosTaken),
        }))
    : [];

  return { logs: { ...logs }, checkins };
}

export function loadPersistedData(): PersistedData {
  const raw = safeGet(DATA_KEY) ?? safeGet(LEGACY_DATA_KEY);
  if (!raw) return { logs: {}, checkins: [] };
  try {
    return sanitizePersistedPayload(JSON.parse(raw)) ?? { logs: {}, checkins: [] };
  } catch {
    return { logs: {}, checkins: [] };
  }
}

export function savePersistedData(data: PersistedData): void {
  safeSet(DATA_KEY, JSON.stringify(data));
}

export function loadGeminiApiKey(): string {
  return (safeGet(GEMINI_KEY_STORAGE) ?? '').trim();
}

export function saveGeminiApiKey(apiKey: string): void {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    try {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      memoryFallback.delete(GEMINI_KEY_STORAGE);
    }
    return;
  }
  safeSet(GEMINI_KEY_STORAGE, trimmed);
}

export function loadCustomFoods(): FoodItem[] {
  const raw = safeGet(CUSTOM_FOODS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FoodItem =>
        Boolean(item && typeof item === 'object' && typeof item.name === 'string' && typeof item.kcal === 'number'),
    );
  } catch {
    return [];
  }
}

export function saveCustomFoods(items: FoodItem[]): void {
  safeSet(CUSTOM_FOODS_KEY, JSON.stringify(items));
}

export interface SupabaseStoredConfig {
  url: string;
  anonKey: string;
}

export function loadSupabaseConfig(): SupabaseStoredConfig | null {
  const envUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }
  const raw = safeGet(SUPABASE_CONFIG_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SupabaseStoredConfig>;
    if (typeof parsed.url === 'string' && typeof parsed.anonKey === 'string' && parsed.url && parsed.anonKey) {
      return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function isSupabaseEnvConfigured(): boolean {
  return Boolean(
    String(import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
      String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  );
}

export function saveSupabaseConfig(cfg: SupabaseStoredConfig | null): void {
  if (!cfg || !cfg.url.trim() || !cfg.anonKey.trim()) {
    try {
      window.localStorage.removeItem(SUPABASE_CONFIG_KEY);
    } catch {
      memoryFallback.delete(SUPABASE_CONFIG_KEY);
    }
    return;
  }
  safeSet(
    SUPABASE_CONFIG_KEY,
    JSON.stringify({ url: cfg.url.trim().replace(/\/+$/, ''), anonKey: cfg.anonKey.trim() }),
  );
}
