import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
} from './lib/storage';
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
    }

    notify(`Saved log for ${formatShortDate(log.date)} ✓`);
  }

  function handleAddFoodMacros(
    dateISO: string,
    added: { kcal: number; p: number; c: number; f: number },
    foodName: string,
  ) {
    const existing = data.logs[dateISO];
    const inferredDt = inferDayTypeFromDate(dateISO);
    const dtTarget = profile.dayTypes[existing?.dayType ?? inferredDt] ?? profile.dayTypes.mwf;
    const defaultSess = inferredDt === 'mwf' ? 'Rest Day' : SPLIT_PROGRAMS[profile.splitProgram].sessions[1];

    const updatedLog: DailyLog = existing
      ? {
          ...existing,
          calories: (existing.calories ?? 0) + added.kcal,
          protein: (existing.protein ?? 0) + added.p,
          carbs: (existing.carbs ?? 0) + added.c,
          fat: (existing.fat ?? 0) + added.f,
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
          calories: added.kcal,
          protein: added.p,
          carbs: added.c,
          fat: added.f,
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
    notify(`Added ${foodName} (+${added.kcal} kcal, +${added.p}g P) ✓`);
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
    notify('Profile & daily macro targets updated ✓');
  }

  function handleSaveGeminiKey(nextKey: string) {
    const clean = nextKey.trim();
    setGeminiApiKey(clean);
    saveGeminiApiKey(clean);
    notify(clean ? 'Gemini AI key saved in local browser ✓' : 'Gemini AI key removed');
  }

  function handleSaveCustomFood(food: FoodItem) {
    const filtered = customFoods.filter((c) => c.name.toLowerCase() !== food.name.toLowerCase());
    const next = [{ ...food, source: 'custom' as const }, ...filtered];
    setCustomFoods(next);
    saveCustomFoods(next);
    notify(`Saved "${food.name.split('(')[0].trim()}" to your offline foods ✓`);
  }

  function handleDeleteCustomFood(foodName: string) {
    const next = customFoods.filter((c) => c.name !== foodName);
    setCustomFoods(next);
    saveCustomFoods(next);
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

    const latestRemaining = getLatestLoggedWeight(nextLogs);
    const nextCurr = latestRemaining !== null ? latestRemaining : profile.startWeight;
    if (nextCurr !== profile.currentWeight) {
      const nextProf = { ...profile, currentWeight: nextCurr };
      setProfile(nextProf);
      saveProfile(nextProf);
    }

    notify(`Deleted log for ${formatShortDate(dateISO)}`);
  }

  function handleAddWaistCheckIn(checkin: WaistCheckIn) {
    const filtered = data.checkins.filter((c) => c.date !== checkin.date);
    const nextCheckins = [...filtered, checkin].sort((a, b) => a.date.localeCompare(b.date));
    const nextData: PersistedData = { ...data, checkins: nextCheckins };
    setData(nextData);
    savePersistedData(nextData);
    notify(`Saved bi-weekly waist check-in (${checkin.waistCm.toFixed(1)} cm) ✓`);
  }

  function handleDeleteWaistCheckIn(dateISO: string) {
    const nextData: PersistedData = {
      ...data,
      checkins: data.checkins.filter((c) => c.date !== dateISO),
    };
    setData(nextData);
    savePersistedData(nextData);
    notify('Removed waist check-in');
  }

  function handleCronometerCsvFile(file: File) {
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
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as {
          profile?: Partial<UserProfile>;
          logs?: Record<string, DailyLog>;
          checkins?: WaistCheckIn[];
        };
        if (!parsed || typeof parsed.logs !== 'object') {
          notify('Invalid Metricia JSON backup file');
          return;
        }
        const nextData: PersistedData = {
          logs: { ...data.logs, ...parsed.logs },
          checkins: Array.isArray(parsed.checkins) ? parsed.checkins : data.checkins,
        };
        setData(nextData);
        savePersistedData(nextData);

        if (parsed.profile) {
          const mergedProf = mergeWithDefaultProfile(parsed.profile);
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
    <div className="relative flex min-h-screen overflow-x-clip lg:h-screen lg:overflow-hidden">
      {/* Decorative Organic Emerald Waves (Top-Right & Right Edge, matching Mockup) */}
      <svg
        viewBox="0 0 760 520"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-0 z-0 h-[400px] w-[540px] select-none sm:w-[680px]"
      >
        <path
          d="M210 0C258 96 346 142 466 86C564 40 658 58 760 130V0H210Z"
          fill="var(--wave-primary)"
        />
        <path
          d="M420 0C470 156 598 228 760 170V380C684 316 590 338 518 260C444 180 392 84 420 0Z"
          fill="var(--wave-secondary)"
        />
      </svg>

      {/* Left Navigation Sidebar (+ Mobile Bottom Bar) */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setProfileOpen(true)}
        profile={profile}
        effectiveCurrentWeight={effectiveCurrentWeight}
        totalLogsCount={logsAsc.length}
      />

      {/* Main Single-Screen Command Center Workspace */}
      <div className="relative z-10 flex flex-1 flex-col pb-20 lg:h-screen lg:overflow-hidden lg:pb-0">
        <div className="mx-auto flex h-full w-full max-w-[1340px] flex-col px-4 pt-4 pb-4 sm:px-6 lg:px-8">
          <HeaderBar
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onOpenProfile={() => setProfileOpen(true)}
          />

          <main className="flex-1 min-h-0">
            <AnimatePresence mode="wait">
              {activeTab === 'today' && (
                <motion.div
                  key="tab-today"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="grid h-full min-h-0 grid-cols-1 gap-3.5 lg:grid-cols-12 lg:grid-rows-[minmax(0,1.12fr)_minmax(0,0.88fr)]"
                >
                  {/* Top-Left: Today's Log 2x2 Hub + Inline Module Workspace */}
                  <div className="min-h-0 lg:col-span-7">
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
                  <div className="min-h-0 lg:col-span-5">
                    <FitnessSummaryCard logsAsc={logsAsc} logsMap={data.logs} />
                  </div>

                  {/* Bottom-Left: Progress Overview Spline Chart */}
                  <div className="min-h-0 lg:col-span-7">
                    <ProgressOverviewCard logsAsc={logsAsc} startWeight={profile.startWeight} />
                  </div>

                  {/* Bottom-Right: Recent Activity Timeline */}
                  <div className="min-h-0 lg:col-span-5">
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
                  className="h-full min-h-0"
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
                  className="h-full min-h-0"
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
                  className="h-full min-h-0"
                >
                  <FoodAdvisorTab
                    selectedDate={selectedDate}
                    onChangeDate={setSelectedDate}
                    existingLog={data.logs[selectedDate]}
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
        onClose={() => setProfileOpen(false)}
        onSaveProfile={handleSaveProfile}
        onSaveGeminiApiKey={handleSaveGeminiKey}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
