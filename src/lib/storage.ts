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

function normalizeLegacyLog(raw: Record<string, unknown>): DailyLog | null {
  const date = typeof raw.date === 'string' ? raw.date : null;
  if (!date) return null;
  const session =
    typeof raw.session === 'string'
      ? raw.session
      : typeof raw.split === 'string'
        ? raw.split
        : 'Rest Day';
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
        creatineGrams: typeof rawSupps.creatineGrams === 'number' ? Math.max(0, rawSupps.creatineGrams) : 0,
        fishOilSoftgels:
          typeof rawSupps.fishOilSoftgels === 'number' ? Math.max(0, Math.round(rawSupps.fishOilSoftgels)) : 0,
      }
    : undefined;

  return {
    date,
    dayType: raw.dayType === 'tthu' || raw.dayType === 'wknd' ? raw.dayType : 'mwf',
    targetKcal: typeof raw.targetKcal === 'number' ? raw.targetKcal : 1600,
    targetProtein: typeof raw.targetProtein === 'number' ? raw.targetProtein : 145,
    morningWeight: typeof raw.morningWeight === 'number' ? raw.morningWeight : null,
    sleepHours: typeof raw.sleepHours === 'number' ? raw.sleepHours : 7.5,
    energyLevel: typeof raw.energyLevel === 'number' ? raw.energyLevel : 7,
    calories: typeof raw.calories === 'number' ? raw.calories : null,
    protein: typeof raw.protein === 'number' ? raw.protein : null,
    carbs: typeof raw.carbs === 'number' ? raw.carbs : null,
    fat: typeof raw.fat === 'number' ? raw.fat : null,
    supplements,
    splitProgram,
    session,
    exercises: Array.isArray(raw.exercises)
      ? (raw.exercises as Array<{ name: string; weight: number | ''; reps: string }>)
      : [],
    feel:
      raw.feel === 'Strong' || raw.feel === 'Normal' || raw.feel === 'Fatigued' || raw.feel === 'Rest'
        ? raw.feel
        : 'Normal',
    cardioMode: raw.cardioMode === 'Rest' ? 'Rest' : 'Air Walker',
    cardioDuration: typeof raw.cardioDuration === 'number' ? raw.cardioDuration : null,
    cardioTimeFinished: typeof raw.cardioTimeFinished === 'string' ? raw.cardioTimeFinished : '',
    cardioAvgHr: typeof raw.cardioAvgHr === 'number' ? raw.cardioAvgHr : null,
    cardioMaxHr: typeof raw.cardioMaxHr === 'number' ? raw.cardioMaxHr : null,
    inZone2: typeof raw.inZone2 === 'boolean' ? raw.inZone2 : null,
    watchKcal: typeof raw.watchKcal === 'number' ? raw.watchKcal : null,
    dailySteps: typeof raw.dailySteps === 'number' ? raw.dailySteps : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function loadPersistedData(): PersistedData {
  const raw = safeGet(DATA_KEY) ?? safeGet(LEGACY_DATA_KEY);
  if (!raw) return { logs: {}, checkins: [] };
  try {
    const parsed = JSON.parse(raw) as { logs?: Record<string, Record<string, unknown>>; checkins?: unknown[] };
    const logs: Record<string, DailyLog> = {};
    if (parsed.logs && typeof parsed.logs === 'object') {
      for (const [k, v] of Object.entries(parsed.logs)) {
        if (v && typeof v === 'object') {
          const norm = normalizeLegacyLog({ ...v, date: (v as { date?: string }).date ?? k });
          if (norm) logs[norm.date] = norm;
        }
      }
    }
    const checkins = Array.isArray(parsed.checkins)
      ? parsed.checkins
          .filter((c): c is { date: string; waistCm: number; photosTaken?: boolean } =>
            Boolean(c && typeof c === 'object' && 'date' in c && 'waistCm' in c),
          )
          .map((c) => ({
            date: String(c.date),
            waistCm: Number(c.waistCm),
            photosTaken: Boolean(c.photosTaken),
          }))
      : [];
    return { logs, checkins };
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
