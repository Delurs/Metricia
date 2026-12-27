import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CompanionBanner } from './components/CompanionBanner';
import { FitnessSummaryCard } from './components/FitnessSummaryCard';
import { FoodAdvisorTab } from './components/FoodAdvisorTab';
import { HeaderBar } from './components/HeaderBar';
import { HistoryTab } from './components/HistoryTab';
import { ProfileModal } from './components/ProfileModal';
import { ProgressOverviewCard } from './components/ProgressOverviewCard';
import { ProgressTab } from './components/ProgressTab';
import { RecentActivityCard } from './components/RecentActivityCard';
import { SidebarNav } from './components/SidebarNav';
import { Toast } from './components/Toast';
import { TodayLogTab, type LogModuleView } from './components/TodayLogTab';
import { SPLIT_PROGRAMS } from './constants/defaults';
import { getLatestLoggedWeight, getSortedLogsAsc } from './lib/analytics';
import { buildCompanionTips } from './lib/companion';
import { formatShortDate, inferDayTypeFromDate, todayLocalISO } from './lib/dates';
import { exportFullBackupJson, exportLogsToCsv, importCronometerCsv } from './lib/importers';
import {
  loadCustomFoods,
  loadGeminiApiKey,
  loadPersistedData,
  loadProfile,
  loadTheme,
  mergeWithDefaultProfile,
  saveCustomFoods,
  saveGeminiApiKey,
  savePersistedData,
  saveProfile,
  saveTheme,
  sanitizePersistedPayload,
} from './lib/storage';
import {
  deleteCloudCustomFood,
  deleteCloudDailyLog,
  deleteCloudWaistCheckIn,
  getSupabaseClient,
  pushCloudCustomFood,
  pushCloudDailyLog,
  pushCloudProfile,
  pushCloudWaistCheckIn,
  syncWithCloud,
} from './lib/supabase';
import type {
  DailyLog,
  FoodItem,
  PersistedData,
  SplitProgramId,
  TabId,
  ThemeMode,
  UserProfile,
  WaistCheckIn,
} from './types/metricia';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [data, setData] = useState<PersistedData>(() => loadPersistedData());
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => loadGeminiApiKey());
  const [customFoods, setCustomFoods] = useState<FoodItem[]>(() => loadCustomFoods());

  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [cloudEmail, setCloudEmail] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string | null>(null);
  const [cloudConfigTick, setCloudConfigTick] = useState(0);

  const dataRef = useRef(data);
  const profileRef = useRef(profile);
  const customFoodsRef = useRef(customFoods);
  dataRef.current = data;
  profileRef.current = profile;
  customFoodsRef.current = customFoods;

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayLocalISO());
  const [requestedModule, setRequestedModule] = useState<LogModuleView | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2700);
  }, []);

  const runCloudSync = useCallback(
    async (userId: string, silent = false) => {
      setCloudSyncing(true);
      try {
        const merged = await syncWithCloud(
          userId,
          dataRef.current,
          profileRef.current,
          customFoodsRef.current,
        );
        setData(merged.data);
        savePersistedData(merged.data);
        setProfile(merged.profile);
        saveProfile(merged.profile);
        setCustomFoods(merged.customFoods);
        saveCustomFoods(merged.customFoods);

        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setLastSyncedLabel(`Synced ${timeStr}`);
        if (!silent) {
          if (merged.pulledCount === 0 && merged.pushedCount === 0 && merged.cloudTotalLogs === 0) {
            notify('Connected, but cloud has 0 logs yet — sign in & Sync on your device with logs first');
          } else {
            notify(`Synced with cloud ✓ (${merged.pulledCount} pulled, ${merged.pushedCount} pushed)`);
          }
        }
      } catch (err) {
        setLastSyncedLabel('Sync error');
        if (!silent) {
          notify(err instanceof Error ? err.message : 'Cloud sync failed');
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    [notify],
  );

  // Supabase auth session listener
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setCloudUserId(null);
      setCloudEmail(null);
      return;
    }

    let cancelled = false;
    void client.auth.getSession().then(({ data: sessionData }) => {
      if (cancelled) return;
      const user = sessionData.session?.user ?? null;
      setCloudUserId(user?.id ?? null);
      setCloudEmail(user?.email ?? null);
      if (user?.id) {
        void runCloudSync(user.id, true);
      }
    });

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setCloudUserId(user?.id ?? null);
      setCloudEmail(user?.email ?? null);
      if (user?.id) {
        void runCloudSync(user.id, true);
      }
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, [cloudConfigTick, runCloudSync]);

  // Sync HTML class & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0b1117' : '#f2f7f5');
    }
  }, [theme]);

  // Keyboard shortcuts: Alt+1..4 for instant tab switching
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key === '1') {
        e.preventDefault();
        setActiveTab('today');
      } else if (e.key === '2') {
        e.preventDefault();
        setActiveTab('progress');
      } else if (e.key === '3') {
        e.preventDefault();
        setActiveTab('history');
      } else if (e.key === '4') {
        e.preventDefault();
        setActiveTab('advisor');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const logsAsc = useMemo(() => getSortedLogsAsc(data.logs), [data.logs]);

  const effectiveCurrentWeight = useMemo(() => {
    const latest = getLatestLoggedWeight(data.logs);
    return latest !== null ? latest : profile.currentWeight;
  }, [data.logs, profile.currentWeight]);

  const companionTips = useMemo(
    () => buildCompanionTips(activeTab, data.logs, logsAsc, profile, selectedDate),
    [activeTab, data.logs, logsAsc, profile, selectedDate],
  );

  function handleSaveDailyLog(log: DailyLog) {
    const nextData: PersistedData = {
      ...data,
      logs: {
        ...data.logs,
        [log.date]: log,
      },
    };
    setData(nextData);
    savePersistedData(nextData);

    if (log.morningWeight !== null) {
      const nextProf = { ...profile, currentWeight: log.morningWeight };
      setProfile(nextProf);
      saveProfile(nextProf);
      if (cloudUserId) void pushCloudProfile(cloudUserId, nextProf);
    }

    if (cloudUserId) void pushCloudDailyLog(cloudUserId, log);
    notify(`Saved log for ${formatShortDate(log.date)} ✓`);
  }

  function handleAddFoodMacros(
    dateISO: string,
    added: {
      kcal: number;
      p: number;
      c: number;
      f: number;
      creatineGrams?: number;
      fishOilSoftgels?: number;
    },
    foodName: string,
  ) {
    const existing = data.logs[dateISO];
    const inferredDt = inferDayTypeFromDate(dateISO);
    const dtTarget = profile.dayTypes[existing?.dayType ?? inferredDt] ?? profile.dayTypes.mwf;
    const defaultSess = inferredDt === 'mwf' ? 'Rest Day' : SPLIT_PROGRAMS[profile.splitProgram].sessions[1];

    const prevSupps = existing?.supplements ?? { creatineGrams: 0, fishOilSoftgels: 0 };
    const nextSupps = {
      creatineGrams: added.creatineGrams
        ? Math.max(prevSupps.creatineGrams, added.creatineGrams)
        : prevSupps.creatineGrams,
      fishOilSoftgels: added.fishOilSoftgels
        ? prevSupps.fishOilSoftgels + added.fishOilSoftgels
        : prevSupps.fishOilSoftgels,
    };

    const nextCalories =
      existing?.calories !== null && existing?.calories !== undefined
        ? existing.calories + added.kcal
        : added.kcal > 0
          ? added.kcal
          : null;

    const updatedLog: DailyLog = existing
      ? {
          ...existing,
          calories: nextCalories,
          protein:
            existing.protein !== null || added.p > 0 ? (existing.protein ?? 0) + added.p : null,
          carbs: existing.carbs !== null || added.c > 0 ? (existing.carbs ?? 0) + added.c : null,
          fat: existing.fat !== null || added.f > 0 ? (existing.fat ?? 0) + added.f : null,
          supplements: nextSupps,
          updatedAt: new Date().toISOString(),
        }
      : {
          date: dateISO,
          dayType: inferredDt,
          targetKcal: dtTarget.kcal,
          targetProtein: dtTarget.protein || 145,
          morningWeight: null,
          sleepHours: 7.5,
          energyLevel: 7,
          calories: added.kcal > 0 ? added.kcal : null,
          protein: added.p > 0 ? added.p : null,
          carbs: added.c > 0 ? added.c : null,
          fat: added.f > 0 ? added.f : null,
          supplements: nextSupps,
          splitProgram: profile.splitProgram,
          session: defaultSess,
          exercises: [],
          feel: defaultSess === 'Rest Day' ? 'Rest' : 'Normal',
          cardioMode: 'Air Walker',
          cardioDuration: null,
          cardioTimeFinished: '',
          cardioAvgHr: null,
          cardioMaxHr: null,
          inZone2: null,
          watchKcal: null,
          dailySteps: null,
          updatedAt: new Date().toISOString(),
        };

    const nextData: PersistedData = {
      ...data,
      logs: {
        ...data.logs,
        [dateISO]: updatedLog,
      },
    };
    setData(nextData);
    savePersistedData(nextData);
    if (cloudUserId) void pushCloudDailyLog(cloudUserId, updatedLog);
    const macroSummary =
      added.creatineGrams
        ? `(${added.creatineGrams}g Pure Form Creatine logged)`
        : added.fishOilSoftgels
          ? `(+${added.fishOilSoftgels * 300}mg Omega-3, +${added.kcal} kcal, +${added.f}g F)`
          : `(+${added.kcal} kcal, +${added.p}g P)`;
    notify(`Added ${foodName} ${macroSummary} ✓`);
  }

  function handleChangeSplitPreference(prog: SplitProgramId) {
    if (profile.splitProgram === prog) return;
    const nextProf = { ...profile, splitProgram: prog };
    setProfile(nextProf);
    saveProfile(nextProf);
  }

  function handleSaveProfile(nextProf: UserProfile) {
    setProfile(nextProf);
    saveProfile(nextProf);
    if (cloudUserId) void pushCloudProfile(cloudUserId, nextProf);
    notify('Profile & daily macro targets updated ✓');
  }

  function handleSaveGeminiKey(nextKey: string) {
    const clean = nextKey.trim();
    setGeminiApiKey(clean);
    saveGeminiApiKey(clean);
    notify(clean ? 'Gemini AI key saved in local browser ✓' : 'Gemini AI key removed');
  }

  function handleSaveCustomFood(food: FoodItem) {
    const saved: FoodItem = { ...food, source: 'custom' as const };
    const filtered = customFoods.filter((c) => c.name.toLowerCase() !== food.name.toLowerCase());
    const next = [saved, ...filtered];
    setCustomFoods(next);
    saveCustomFoods(next);
    if (cloudUserId) void pushCloudCustomFood(cloudUserId, saved);
    notify(`Saved "${food.name.split('(')[0].trim()}" to your offline foods ✓`);
  }

  function handleDeleteCustomFood(foodName: string) {
    const next = customFoods.filter((c) => c.name !== foodName);
    setCustomFoods(next);
    saveCustomFoods(next);
    if (cloudUserId) void deleteCloudCustomFood(cloudUserId, foodName);
    notify('Removed saved food');
  }

  function handleEditHistoryDate(dateISO: string) {
    setSelectedDate(dateISO);
    setRequestedModule('checkin');
    setActiveTab('today');
  }

  function handleSelectRecentDate(dateISO: string) {
    setSelectedDate(dateISO);
    setRequestedModule('checkin');
    setActiveTab('today');
  }

  function handleDeleteHistoryDate(dateISO: string) {
    const nextLogs = { ...data.logs };
    delete nextLogs[dateISO];
    const nextData: PersistedData = { ...data, logs: nextLogs };
    setData(nextData);
    savePersistedData(nextData);
    if (cloudUserId) void deleteCloudDailyLog(cloudUserId, dateISO);

    const latestRemaining = getLatestLoggedWeight(nextLogs);
    const nextCurr = latestRemaining !== null ? latestRemaining : profile.startWeight;
    if (nextCurr !== profile.currentWeight) {
      const nextProf = { ...profile, currentWeight: nextCurr };
      setProfile(nextProf);
      saveProfile(nextProf);
      if (cloudUserId) void pushCloudProfile(cloudUserId, nextProf);
    }

    notify(`Deleted log for ${formatShortDate(dateISO)}`);
  }

  function handleAddWaistCheckIn(checkin: WaistCheckIn) {
    const filtered = data.checkins.filter((c) => c.date !== checkin.date);
    const nextCheckins = [...filtered, checkin].sort((a, b) => a.date.localeCompare(b.date));
    const nextData: PersistedData = { ...data, checkins: nextCheckins };
    setData(nextData);
    savePersistedData(nextData);
    if (cloudUserId) void pushCloudWaistCheckIn(cloudUserId, checkin);
    notify(`Saved bi-weekly waist check-in (${checkin.waistCm.toFixed(1)} cm) ✓`);
  }

  function handleDeleteWaistCheckIn(dateISO: string) {
    const nextData: PersistedData = {
      ...data,
      checkins: data.checkins.filter((c) => c.date !== dateISO),
    };
    setData(nextData);
    savePersistedData(nextData);
    if (cloudUserId) void deleteCloudWaistCheckIn(cloudUserId, dateISO);
    notify('Removed waist check-in');
  }

  function handleCronometerCsvFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      notify('CSV file is too large (max 5 MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = importCronometerCsv(String(reader.result ?? ''), data.logs, profile);
        const nextData: PersistedData = { ...data, logs: result.updatedLogs };
        setData(nextData);
        savePersistedData(nextData);
        notify(`Imported ${result.importedDays} day${result.importedDays > 1 ? 's' : ''} from Cronometer CSV ✓`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not parse Cronometer CSV');
      }
    };
    reader.readAsText(file);
  }

  function handleImportJsonFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      notify('JSON backup file is too large (max 5 MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rawParsed = JSON.parse(String(reader.result ?? '')) as unknown;
        const cleanData = sanitizePersistedPayload(rawParsed);
        if (!cleanData || !rawParsed || typeof rawParsed !== 'object' || !('logs' in rawParsed)) {
          notify('Invalid Metricia JSON backup file');
          return;
        }

        const checkinByDate = new Map<string, WaistCheckIn>();
        for (const c of data.checkins) checkinByDate.set(c.date, c);
        for (const c of cleanData.checkins) checkinByDate.set(c.date, c);

        const nextData: PersistedData = {
          logs: { ...data.logs, ...cleanData.logs },
          checkins: Array.from(checkinByDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
        };
        setData(nextData);
        savePersistedData(nextData);

        const rawProfile = (rawParsed as { profile?: unknown }).profile;
        if (rawProfile && typeof rawProfile === 'object' && !Array.isArray(rawProfile)) {
          const mergedProf = mergeWithDefaultProfile(rawProfile as Partial<UserProfile>);
          setProfile(mergedProf);
          saveProfile(mergedProf);
        }
        notify('JSON backup restored ✓');
      } catch {
        notify('Failed to read JSON backup file');
      }
    };
    reader.readAsText(file);
  }

  function handleExportCsv() {
    if (logsAsc.length === 0) {
      notify('No daily logs to export yet');
      return;
    }
    exportLogsToCsv(logsAsc, profile);
    notify('Exported CSV logs ✓');
  }

  function handleExportJson() {
    exportFullBackupJson(data, profile);
    notify('Exported full JSON backup ✓');
  }

  return (
    <div className="relative flex min-h-[100dvh] overflow-x-clip lg:h-screen lg:overflow-hidden">
      {/* Minimalist ambient background: soft emerald aurora + faint dot grid */}
      <div aria-hidden="true" className="metricia-bg pointer-events-none fixed inset-0 z-0" />

      {/* Left Navigation Sidebar (+ Mobile Bottom Bar) */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setProfileOpen(true)}
        profile={profile}
        effectiveCurrentWeight={effectiveCurrentWeight}
        totalLogsCount={logsAsc.length}
      />

      {/* Main Command Center Workspace (natural scroll on mobile, zero-scroll 100vh on desktop) */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pb-24 lg:h-screen lg:overflow-hidden lg:pb-0">
        <div className="mx-auto flex w-full max-w-[1340px] flex-1 flex-col px-3.5 pt-3.5 pb-4 sm:px-6 sm:pt-4 lg:h-full lg:min-h-0 lg:px-8">
          <HeaderBar
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          />

          <CompanionBanner tips={companionTips} contextKey={activeTab} />

          <main className="flex-1 lg:min-h-0">
            <AnimatePresence mode="wait">
              {activeTab === 'today' && (
                <motion.div
                  key="tab-today"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 gap-3.5 lg:h-full lg:min-h-0 lg:grid-cols-12 lg:grid-rows-[minmax(0,1.12fr)_minmax(0,0.88fr)]"
                >
                  {/* Top-Left: Today's Log 2x2 Hub + Inline Module Workspace */}
                  <div className="min-w-0 lg:col-span-7 lg:min-h-0">
                    <TodayLogTab
                      selectedDate={selectedDate}
                      onChangeDate={setSelectedDate}
                      existingLog={data.logs[selectedDate]}
                      profile={profile}
                      onSaveLog={handleSaveDailyLog}
                      onChangeSplitPreference={handleChangeSplitPreference}
                      onImportCronometerFile={handleCronometerCsvFile}
                      onNotify={notify}
                      requestedModule={requestedModule}
                      onClearRequestedModule={() => setRequestedModule(null)}
                    />
                  </div>

                  {/* Top-Right: Your Fitness Summary Ring & Telemetry */}
                  <div className="min-w-0 lg:col-span-5 lg:min-h-0">
                    <FitnessSummaryCard logsAsc={logsAsc} logsMap={data.logs} />
                  </div>

                  {/* Bottom-Left: Progress Overview Spline Chart */}
                  <div className="min-w-0 lg:col-span-7 lg:min-h-0">
                    <ProgressOverviewCard logsAsc={logsAsc} startWeight={profile.startWeight} />
                  </div>

                  {/* Bottom-Right: Recent Activity Timeline */}
                  <div className="min-w-0 lg:col-span-5 lg:min-h-0">
                    <RecentActivityCard
                      logsAsc={logsAsc}
                      onViewAll={() => setActiveTab('history')}
                      onSelectDate={handleSelectRecentDate}
                    />
                  </div>
                </motion.div>
              )}

              {activeTab === 'progress' && (
                <motion.div
                  key="tab-progress"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:h-full lg:min-h-0"
                >
                  <ProgressTab
                    logsAsc={logsAsc}
                    logsMap={data.logs}
                    checkins={data.checkins}
                    profile={profile}
                    onAddWaistCheckIn={handleAddWaistCheckIn}
                    onDeleteWaistCheckIn={handleDeleteWaistCheckIn}
                    onExportCsv={handleExportCsv}
                    onExportJson={handleExportJson}
                    onImportJsonFile={handleImportJsonFile}
                    onImportCronometerFile={handleCronometerCsvFile}
                    onNotify={notify}
                  />
                </motion.div>
              )}

              {activeTab === 'history' && (
                <motion.div
                  key="tab-history"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:h-full lg:min-h-0"
                >
                  <HistoryTab
                    logsAsc={logsAsc}
                    profile={profile}
                    onEditDate={handleEditHistoryDate}
                    onDeleteDate={handleDeleteHistoryDate}
                  />
                </motion.div>
              )}

              {activeTab === 'advisor' && (
                <motion.div
                  key="tab-advisor"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:h-full lg:min-h-0"
                >
                  <FoodAdvisorTab
                    selectedDate={selectedDate}
                    onChangeDate={setSelectedDate}
                    existingLog={data.logs[selectedDate]}
                    logsAsc={logsAsc}
                    effectiveCurrentWeight={effectiveCurrentWeight}
                    profile={profile}
                    geminiApiKey={geminiApiKey}
                    customFoods={customFoods}
                    onSaveGeminiApiKey={handleSaveGeminiKey}
                    onSaveCustomFood={handleSaveCustomFood}
                    onDeleteCustomFood={handleDeleteCustomFood}
                    onAddFoodMacros={handleAddFoodMacros}
                    onNotify={notify}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>
      </div>

      <ProfileModal
        open={profileOpen}
        profile={profile}
        effectiveCurrentWeight={effectiveCurrentWeight}
        latestLoggedWeight={getLatestLoggedWeight(data.logs)}
        geminiApiKey={geminiApiKey}
        cloudEmail={cloudEmail}
        cloudSyncing={cloudSyncing}
        lastSyncedLabel={lastSyncedLabel}
        onSyncNow={() => cloudUserId && void runCloudSync(cloudUserId, false)}
        onCloudConfigChanged={() => setCloudConfigTick((t) => t + 1)}
        onNotify={notify}
        onClose={() => setProfileOpen(false)}
        onSaveProfile={handleSaveProfile}
        onSaveGeminiApiKey={handleSaveGeminiKey}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
