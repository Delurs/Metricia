import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadSupabaseConfig, mergeWithDefaultProfile, sanitizeDailyLog } from './storage';
import type { DailyLog, PersistedData, UserProfile, WaistCheckIn } from '../types/metricia';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = loadSupabaseConfig();
  if (!cfg) {
    cachedClient = null;
    cachedKey = '';
    return null;
  }
  const key = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = key;
  return cachedClient;
}

export function resetSupabaseClientCache(): void {
  cachedClient = null;
  cachedKey = '';
}

function toTimestamp(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export async function sendMagicLink(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured yet.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await client.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw error;
}

export async function signInWithGoogle(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured yet.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export interface MergedCloudResult {
  data: PersistedData;
  profile: UserProfile;
  pushedCount: number;
  pulledCount: number;
  cloudTotalLogs: number;
}

export async function syncWithCloud(
  userId: string,
  localData: PersistedData,
  localProfile: UserProfile,
): Promise<MergedCloudResult> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured.');

  const [logsRes, checkinsRes, profileRes] = await Promise.all([
    client.from('metricia_logs').select('date, payload, updated_at').eq('user_id', userId),
    client.from('metricia_checkins').select('date, waist_cm, photos_taken, updated_at').eq('user_id', userId),
    client.from('metricia_profiles').select('payload, updated_at').eq('user_id', userId).maybeSingle(),
  ]);

  if (logsRes.error) throw logsRes.error;
  if (checkinsRes.error) throw checkinsRes.error;
  if (profileRes.error) throw profileRes.error;

  // 1. Merge daily logs (last-write-wins by updatedAt)
  const mergedLogs: Record<string, DailyLog> = { ...localData.logs };
  const logsToPush: Array<{ user_id: string; date: string; payload: DailyLog; updated_at: string }> = [];
  const remoteLogsByDate = new Map<string, { payload: DailyLog; updatedAt: string }>();
  let pulledCount = 0;

  for (const row of logsRes.data ?? []) {
    if (!row.payload || typeof row.payload !== 'object' || Array.isArray(row.payload)) continue;
    const payload = sanitizeDailyLog(row.payload as Record<string, unknown>, row.date);
    if (!payload) continue;
    const remoteUpdated = String(row.updated_at || payload.updatedAt || '');
    remoteLogsByDate.set(payload.date, { payload, updatedAt: remoteUpdated });

    const local = mergedLogs[payload.date];
    if (!local || toTimestamp(remoteUpdated) > toTimestamp(local.updatedAt)) {
      mergedLogs[payload.date] = { ...payload, updatedAt: remoteUpdated || new Date().toISOString() };
      pulledCount++;
    }
  }

  for (const [date, log] of Object.entries(mergedLogs)) {
    const remote = remoteLogsByDate.get(date);
    if (!remote || toTimestamp(log.updatedAt) > toTimestamp(remote.updatedAt)) {
      logsToPush.push({
        user_id: userId,
        date,
        payload: log,
        updated_at: log.updatedAt || new Date().toISOString(),
      });
    }
  }

  // 2. Merge waist check-ins
  const checkinMap = new Map<string, WaistCheckIn>();
  for (const c of localData.checkins) checkinMap.set(c.date, c);
  const remoteCheckinDates = new Set<string>();
  for (const row of checkinsRes.data ?? []) {
    remoteCheckinDates.add(row.date);
    if (!checkinMap.has(row.date)) {
      pulledCount++;
    }
    checkinMap.set(row.date, {
      date: row.date,
      waistCm: Number(row.waist_cm),
      photosTaken: Boolean(row.photos_taken),
    });
  }
  const mergedCheckins = Array.from(checkinMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const checkinsToPush = mergedCheckins
    .filter((c) => !remoteCheckinDates.has(c.date))
    .map((c) => ({
      user_id: userId,
      date: c.date,
      waist_cm: c.waistCm,
      photos_taken: c.photosTaken,
      updated_at: new Date().toISOString(),
    }));

  // 3. Merge profile (prefer cloud profile if one exists, otherwise push local)
  let mergedProfile = localProfile;
  let shouldPushProfile = false;
  if (profileRes.data?.payload) {
    mergedProfile = mergeWithDefaultProfile(profileRes.data.payload as Partial<UserProfile>);
  } else {
    shouldPushProfile = true;
  }

  // Push any local-only or newer records up to Supabase and surface any errors
  const namedOps: Array<{ label: string; promise: PromiseLike<{ error: { message: string } | null }> }> = [];
  if (logsToPush.length > 0) {
    namedOps.push({
      label: 'daily logs',
      promise: client.from('metricia_logs').upsert(logsToPush, { onConflict: 'user_id,date' }),
    });
  }
  if (checkinsToPush.length > 0) {
    namedOps.push({
      label: 'waist check-ins',
      promise: client.from('metricia_checkins').upsert(checkinsToPush, { onConflict: 'user_id,date' }),
    });
  }
  if (shouldPushProfile) {
    namedOps.push({
      label: 'profile',
      promise: client.from('metricia_profiles').upsert(
        { user_id: userId, payload: mergedProfile, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      ),
    });
  }

  if (namedOps.length > 0) {
    const results = await Promise.all(namedOps.map((op) => op.promise));
    for (let i = 0; i < results.length; i++) {
      const err = results[i]?.error;
      if (err) {
        throw new Error(`Cloud save failed (${namedOps[i].label}): ${err.message}`);
      }
    }
  }

  return {
    data: { logs: mergedLogs, checkins: mergedCheckins },
    profile: mergedProfile,
    pushedCount: logsToPush.length + checkinsToPush.length + (shouldPushProfile ? 1 : 0),
    pulledCount,
    cloudTotalLogs: Object.keys(mergedLogs).length,
  };
}

function assertNoCloudError(label: string, error: { message: string } | null): void {
  if (error) {
    console.error(`[Metricia sync] ${label} failed:`, error.message);
    throw new Error(`Cloud sync (${label}) failed: ${error.message}`);
  }
}

export async function pushCloudDailyLog(userId: string, log: DailyLog): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('metricia_logs').upsert(
    { user_id: userId, date: log.date, payload: log, updated_at: log.updatedAt || new Date().toISOString() },
    { onConflict: 'user_id,date' },
  );
  assertNoCloudError('daily log', error);
}

export async function deleteCloudDailyLog(userId: string, date: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('metricia_logs').delete().eq('user_id', userId).eq('date', date);
  assertNoCloudError('delete log', error);
}

export async function pushCloudWaistCheckIn(userId: string, checkin: WaistCheckIn): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('metricia_checkins').upsert(
    {
      user_id: userId,
      date: checkin.date,
      waist_cm: checkin.waistCm,
      photos_taken: checkin.photosTaken,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,date' },
  );
  assertNoCloudError('waist check-in', error);
}

export async function deleteCloudWaistCheckIn(userId: string, date: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('metricia_checkins').delete().eq('user_id', userId).eq('date', date);
  assertNoCloudError('delete waist check-in', error);
}

export async function pushCloudProfile(userId: string, profile: UserProfile): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('metricia_profiles').upsert(
    { user_id: userId, payload: profile, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  );
  assertNoCloudError('profile', error);
}
