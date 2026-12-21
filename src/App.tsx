import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HeaderBar } from './components/HeaderBar';
import { HistoryTab } from './components/HistoryTab';
import { ProfileModal } from './components/ProfileModal';
import { ProgressTab } from './components/ProgressTab';
import { Toast } from './components/Toast';
import { TodayLogTab } from './components/TodayLogTab';
import { getLatestLoggedWeight, getSortedLogsAsc } from './lib/analytics';
import { formatShortDate, todayLocalISO } from './lib/dates';
import { exportFullBackupJson, exportLogsToCsv, importCronometerCsv } from './lib/importers';
import {
  loadPersistedData,
  loadProfile,
  loadTheme,
  mergeWithDefaultProfile,
  savePersistedData,
  saveProfile,
  saveTheme,
} from './lib/storage';
import type {
  DailyLog,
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

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayLocalISO());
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
      meta.setAttribute('content', theme === 'dark' ? '#0b0d11' : '#f5f7fa');
    }
  }, [theme]);

  // Keyboard shortcuts: Alt+1 / Alt+2 / Alt+3 for instant tab switching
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

  function handleEditHistoryDate(dateISO: string) {
    setSelectedDate(dateISO);
    setActiveTab('today');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="relative min-h-screen pb-16">
      {/* Subtle Top Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80"
        style={{ background: 'var(--glow-top)' }}
      />

      <div className="relative mx-auto max-w-[940px] px-4 pt-6 sm:px-6">
        <HeaderBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenProfile={() => setProfileOpen(true)}
          profile={profile}
          effectiveCurrentWeight={effectiveCurrentWeight}
          totalLogsCount={logsAsc.length}
        />

        {/* Fluent Spring-Crossfade Tab Viewport */}
        <main>
          <AnimatePresence mode="wait">
            {activeTab === 'today' && (
              <motion.div
                key="tab-today"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <TodayLogTab
                  selectedDate={selectedDate}
                  onChangeDate={setSelectedDate}
                  existingLog={data.logs[selectedDate]}
                  profile={profile}
                  onSaveLog={handleSaveDailyLog}
                  onChangeSplitPreference={handleChangeSplitPreference}
                  onImportCronometerFile={handleCronometerCsvFile}
                  onNotify={notify}
                />
              </motion.div>
            )}

            {activeTab === 'progress' && (
              <motion.div
                key="tab-progress"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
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
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <HistoryTab
                  logsAsc={logsAsc}
                  profile={profile}
                  onEditDate={handleEditHistoryDate}
                  onDeleteDate={handleDeleteHistoryDate}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      <ProfileModal
        open={profileOpen}
        profile={profile}
        effectiveCurrentWeight={effectiveCurrentWeight}
        latestLoggedWeight={getLatestLoggedWeight(data.logs)}
        onClose={() => setProfileOpen(false)}
        onSaveProfile={handleSaveProfile}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
