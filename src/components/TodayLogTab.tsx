import { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CalendarCheck2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Dumbbell,
  Flame,
  HeartPulse,
  Plus,
  Trash2,
  Upload,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { HEVY_ANTERIOR_TEMPLATE, SPLIT_PROGRAMS } from '../constants/defaults';
import {
  formatFriendlyDate,
  formatShortDate,
  inferDayTypeFromDate,
  shiftDateISO,
  todayLocalISO,
} from '../lib/dates';
import { parseHevyWorkoutText } from '../lib/importers';
import type {
  CardioMode,
  DailyLog,
  DayTypeId,
  ExerciseRow,
  PerformanceFeel,
  SplitProgramId,
  UserProfile,
  WeightUnit,
} from '../types/metricia';

export type LogModuleView = 'overview' | 'checkin' | 'nutrition' | 'lifting' | 'cardio';

interface TodayLogTabProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  existingLog: DailyLog | undefined;
  profile: UserProfile;
  onSaveLog: (log: DailyLog) => void;
  onChangeSplitPreference: (prog: SplitProgramId) => void;
  onImportCronometerFile: (file: File) => void;
  onNotify: (msg: string) => void;
  requestedModule?: LogModuleView | null;
  onClearRequestedModule?: () => void;
}

function makeRowId(): string {
  return `ex_${Math.random().toString(36).slice(2, 9)}`;
}

function numOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

const MODAL_TABS: Array<{
  id: Exclude<LogModuleView, 'overview'>;
  label: string;
  icon: typeof CalendarCheck2;
}> = [
  { id: 'checkin', label: 'Quick Check-In', icon: CalendarCheck2 },
  { id: 'nutrition', label: 'Nutrition', icon: Utensils },
  { id: 'lifting', label: 'Lifting', icon: Dumbbell },
  { id: 'cardio', label: 'Cardio', icon: HeartPulse },
];

export function TodayLogTab({
  selectedDate,
  onChangeDate,
  existingLog,
  profile,
  onSaveLog,
  onChangeSplitPreference,
  onImportCronometerFile,
  onNotify,
  requestedModule,
  onClearRequestedModule,
}: TodayLogTabProps) {
  const datalistId = useId();
  const [activeView, setActiveView] = useState<LogModuleView>('overview');

  // Form state
  const [dayType, setDayType] = useState<DayTypeId>('mwf');
  const [morningWeight, setMorningWeight] = useState<string>('');
  const [sleepHours, setSleepHours] = useState<number>(7.5);
  const [energyLevel, setEnergyLevel] = useState<number>(7);

  const [calories, setCalories] = useState<string>('');
  const [protein, setProtein] = useState<string>('');
  const [carbs, setCarbs] = useState<string>('');
  const [fat, setFat] = useState<string>('');

  const [splitProgram, setSplitProgram] = useState<SplitProgramId>(profile.splitProgram);
  const [session, setSession] = useState<string>('Rest Day');
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [feel, setFeel] = useState<Exclude<PerformanceFeel, 'Rest'>>('Normal');

  const [cardioMode, setCardioMode] = useState<CardioMode>('Air Walker');
  const [cardioDuration, setCardioDuration] = useState<string>('');
  const [cardioTimeFinished, setCardioTimeFinished] = useState<string>('');
  const [cardioAvgHr, setCardioAvgHr] = useState<string>('');
  const [cardioMaxHr, setCardioMaxHr] = useState<string>('');
  const [watchKcal, setWatchKcal] = useState<string>('');
  const [dailySteps, setDailySteps] = useState<string>('');

  const [hevyOpen, setHevyOpen] = useState(false);
  const [hevyRawText, setHevyRawText] = useState('');

  useEffect(() => {
    if (requestedModule) {
      setActiveView(requestedModule);
      onClearRequestedModule?.();
    }
  }, [requestedModule, onClearRequestedModule]);

  // Close expanded modal on Escape
  useEffect(() => {
    if (activeView === 'overview') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveView('overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView]);

  // Sync form whenever date or stored log for that date changes
  useEffect(() => {
    if (existingLog) {
      setDayType(existingLog.dayType);
      setMorningWeight(existingLog.morningWeight !== null ? String(existingLog.morningWeight) : '');
      setSleepHours(existingLog.sleepHours ?? 7.5);
      setEnergyLevel(existingLog.energyLevel ?? 7);

      setCalories(existingLog.calories !== null ? String(existingLog.calories) : '');
      setProtein(existingLog.protein !== null ? String(existingLog.protein) : '');
      setCarbs(existingLog.carbs !== null ? String(existingLog.carbs) : '');
      setFat(existingLog.fat !== null ? String(existingLog.fat) : '');

      const prog = SPLIT_PROGRAMS[existingLog.splitProgram] ? existingLog.splitProgram : profile.splitProgram;
      setSplitProgram(prog);
      const sess = existingLog.session || 'Rest Day';
      setSession(sess);
      if (existingLog.exercises && existingLog.exercises.length > 0) {
        setExercises(
          existingLog.exercises.map((ex) => ({
            id: makeRowId(),
            name: ex.name,
            weight: ex.weight === '' ? '' : String(ex.weight),
            weightUnit: ex.weightUnit === 'lbs' ? 'lbs' : 'kg',
            reps: ex.reps,
          })),
        );
      } else {
        setExercises(sess === 'Rest Day' ? [] : [{ id: makeRowId(), name: '', weight: '', weightUnit: 'kg', reps: '' }]);
      }
      setFeel(
        existingLog.feel === 'Strong' || existingLog.feel === 'Fatigued' || existingLog.feel === 'Normal'
          ? existingLog.feel
          : 'Normal',
      );

      setCardioMode(existingLog.cardioMode === 'Rest' ? 'Rest' : 'Air Walker');
      setCardioDuration(existingLog.cardioDuration !== null ? String(existingLog.cardioDuration) : '');
      setCardioTimeFinished(existingLog.cardioTimeFinished || '');
      setCardioAvgHr(existingLog.cardioAvgHr !== null ? String(existingLog.cardioAvgHr) : '');
      setCardioMaxHr(existingLog.cardioMaxHr !== null ? String(existingLog.cardioMaxHr) : '');
      setWatchKcal(existingLog.watchKcal !== null ? String(existingLog.watchKcal) : '');
      setDailySteps(existingLog.dailySteps !== null ? String(existingLog.dailySteps) : '');
    } else {
      const inferred = inferDayTypeFromDate(selectedDate);
      setDayType(inferred);
      setMorningWeight('');
      setSleepHours(7.5);
      setEnergyLevel(7);
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');

      const prog = profile.splitProgram;
      setSplitProgram(prog);
      const defaultSess = inferred === 'mwf' ? 'Rest Day' : SPLIT_PROGRAMS[prog].sessions[1];
      setSession(defaultSess);
      setExercises(defaultSess === 'Rest Day' ? [] : [{ id: makeRowId(), name: '', weight: '', weightUnit: 'kg', reps: '' }]);
      setFeel('Normal');

      setCardioMode('Air Walker');
      setCardioDuration('');
      setCardioTimeFinished('');
      setCardioAvgHr('');
      setCardioMaxHr('');
      setWatchKcal('');
      setDailySteps('');
    }
    // Intentionally omit profile.splitProgram here so switching splits mid-entry never wipes unsaved inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, existingLog]);

  // Sync splitProgram if changed externally via Profile Modal without wiping form fields
  useEffect(() => {
    setSplitProgram((cur) => {
      if (cur === profile.splitProgram) return cur;
      const valid = SPLIT_PROGRAMS[profile.splitProgram].sessions;
      setSession((prevSess) => (valid.includes(prevSess) ? prevSess : dayType === 'mwf' ? 'Rest Day' : valid[1]));
      return profile.splitProgram;
    });
  }, [profile.splitProgram, dayType]);

  const activeTarget = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;
  const splitConfig = SPLIT_PROGRAMS[splitProgram];

  // Derived nutrition metrics
  const calNum = Number(calories) || 0;
  const protNum = Number(protein) || 0;

  const calPct = Math.round((calNum / activeTarget.kcal) * 100);
  const calFillPct = Math.min(100, Math.max(0, (calNum / activeTarget.kcal) * 100));
  const calDiff = activeTarget.kcal - calNum;
  const calBarColor =
    calDiff < -120 ? 'var(--coral)' : calDiff < 100 && calNum > 0 ? 'var(--amber)' : 'var(--emerald)';

  const protTarget = activeTarget.protein || 145;
  const protPct = Math.round((protNum / protTarget) * 100);
  const protFillPct = Math.min(100, Math.max(0, (protNum / protTarget) * 100));
  const protHit = protNum >= protTarget;

  // Derived weight delta
  const parsedMw = parseFloat(morningWeight);
  const mwDelta = !Number.isNaN(parsedMw) ? parsedMw - profile.startWeight : null;

  // Derived Zone 2 status
  const avgHrNum = numOrNull(cardioAvgHr);
  const isZone2 =
    cardioMode !== 'Rest' && avgHrNum !== null && avgHrNum >= profile.zone2Min && avgHrNum <= profile.zone2Max;

  function handleSelectDayType(dt: DayTypeId) {
    setDayType(dt);
    const hasTypedExercises = exercises.some((e) => e.name.trim() || e.weight !== '' || e.reps.trim());
    if (!existingLog && !hasTypedExercises) {
      if (dt === 'mwf') {
        setSession('Rest Day');
      } else if (session === 'Rest Day') {
        const nextSess = SPLIT_PROGRAMS[splitProgram].sessions[1];
        setSession(nextSess);
        if (exercises.length === 0) {
          setExercises([{ id: makeRowId(), name: '', weight: '', reps: '' }]);
        }
      }
    }
  }

  function handleSelectSplitProgram(prog: SplitProgramId) {
    setSplitProgram(prog);
    onChangeSplitPreference(prog);
    const valid = SPLIT_PROGRAMS[prog].sessions;
    if (!valid.includes(session)) {
      const nextSess = dayType === 'mwf' ? 'Rest Day' : valid[1];
      setSession(nextSess);
      if (nextSess !== 'Rest Day' && exercises.length === 0) {
        setExercises([{ id: makeRowId(), name: '', weight: '', reps: '' }]);
      }
    }
  }

  function handleSelectSession(sess: string) {
    setSession(sess);
    if (sess !== 'Rest Day' && exercises.length === 0) {
      setExercises([{ id: makeRowId(), name: '', weight: '', reps: '' }]);
    }
  }

  function handleParseHevy() {
    const parsed = parseHevyWorkoutText(hevyRawText);
    if (parsed.length === 0) {
      onNotify("Couldn't detect sets — paste Hevy's 'Set 1: 20 kg x 7' workout text");
      return;
    }
    setExercises(parsed.map((p) => ({ id: makeRowId(), ...p, weight: String(p.weight ?? ''), weightUnit: 'kg' as WeightUnit })));
    setHevyRawText('');
    setHevyOpen(false);
    onNotify(`Parsed ${parsed.length} exercise${parsed.length > 1 ? 's' : ''} from Hevy ✓`);
  }

  function handleLoadAnteriorTemplate() {
    setExercises(
      HEVY_ANTERIOR_TEMPLATE.map((item) => ({
        id: makeRowId(),
        ...item,
        weight: item.weight === '' ? '' : String(item.weight),
        weightUnit: 'kg' as WeightUnit,
      })),
    );
    onNotify('Loaded your 8 Anterior exercises ✓');
  }

  function saveCurrentLog(closeModalAfter = false) {
    const cleanExercises =
      session === 'Rest Day'
        ? []
        : exercises
            .map((r) => ({
              name: r.name.trim(),
              weight: String(r.weight ?? '').trim(),
              weightUnit: (r.weightUnit === 'lbs' ? 'lbs' : 'kg') as WeightUnit,
              reps: r.reps.trim(),
            }))
            .filter((r) => r.name || r.weight !== '' || r.reps);

    const log: DailyLog = {
      date: selectedDate,
      dayType,
      targetKcal: activeTarget.kcal,
      targetProtein: protTarget,
      morningWeight: numOrNull(morningWeight),
      sleepHours,
      energyLevel,
      calories: numOrNull(calories),
      protein: numOrNull(protein),
      carbs: numOrNull(carbs),
      fat: numOrNull(fat),
      splitProgram,
      session,
      exercises: cleanExercises,
      feel: session === 'Rest Day' ? 'Rest' : feel,
      cardioMode,
      cardioDuration: numOrNull(cardioDuration),
      cardioTimeFinished,
      cardioAvgHr: avgHrNum,
      cardioMaxHr: numOrNull(cardioMaxHr),
      inZone2: cardioMode === 'Rest' || avgHrNum === null ? null : isZone2,
      watchKcal: numOrNull(watchKcal),
      dailySteps: numOrNull(dailySteps),
      updatedAt: new Date().toISOString(),
    };

    onSaveLog(log);
    if (closeModalAfter) {
      setActiveView('overview');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    saveCurrentLog(false);
  }

  const isToday = selectedDate === todayLocalISO();
  const filledExercisesCount = exercises.filter((e) => e.name.trim()).length;

  // Compact live status badges for the 2x2 overview cards
  const checkInStatus = !Number.isNaN(parsedMw)
    ? `${parsedMw.toFixed(1)} kg · ${sleepHours.toFixed(1)}h`
    : existingLog
      ? `Saved · ${sleepHours.toFixed(1)}h`
      : null;

  const nutritionStatus =
    calNum > 0 || protNum > 0
      ? `${calNum.toLocaleString()} kcal · ${protNum}g P`
      : null;

  const liftingStatus =
    session !== 'Rest Day'
      ? `${session.replace('/', ' / ')}${filledExercisesCount > 0 ? ` · ${filledExercisesCount} lift${filledExercisesCount > 1 ? 's' : ''}` : ''}`
      : null;

  const cardioStatus =
    cardioMode !== 'Rest' && (numOrNull(cardioDuration) || avgHrNum)
      ? `${cardioMode}${cardioDuration ? ` · ${cardioDuration}m` : ''}${isZone2 ? ' · Z2✓' : ''}`
      : cardioMode === 'Rest'
        ? 'Rest Day'
        : null;

  const modalOpen = activeView !== 'overview';

  return (
    <>
      {/* ====================================================================
          BENTO DASHBOARD 2×2 HUB CARD (ALWAYS STABLE & SINGLE-SCREEN)
          ==================================================================== */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="surface-card flex h-full min-h-0 flex-col justify-between rounded-3xl p-4 xl:p-5"
      >
        {/* Card Header */}
        <div className="shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="flex items-start gap-3">
              <span
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
              >
                <CalendarDays className="h-4 w-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    className="text-[15px] font-extrabold tracking-tight sm:text-base"
                    style={{ color: 'var(--text)' }}
                  >
                    Today&apos;s Log
                  </h3>
                  {existingLog && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--emerald-soft)',
                        color: 'var(--emerald-text)',
                        border: '1px solid var(--emerald-border)',
                      }}
                    >
                      Saved ✓
                    </span>
                  )}
                </div>
                <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
                  Keep going! Log your daily activities and meals.
                </p>
              </div>
            </div>

            {/* Compact Date Stepper */}
            <div
              className="flex items-center rounded-full p-0.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--card-inner)',
                border: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
                aria-label="Previous day"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors hover:opacity-80"
                style={{ color: 'var(--muted)' }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveView('checkin')}
                title="Click to open Quick Check-In & Date Picker"
                className="tabular-nums cursor-pointer px-2 text-[11px] font-bold"
                style={{ color: isToday ? 'var(--emerald-text)' : 'var(--text)' }}
              >
                {isToday ? `Today, ${formatShortDate(selectedDate)}` : formatShortDate(selectedDate)}
              </button>
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
                aria-label="Next day"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors hover:opacity-80"
                style={{ color: 'var(--muted)' }}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 2×2 Sub-Cards Grid */}
        <div className="my-2.5 grid flex-1 min-h-0 grid-cols-1 gap-2.5 sm:grid-cols-2 sm:grid-rows-2">
          {/* 1. Quick Check-In Card */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.988 }}
            onClick={() => setActiveView('checkin')}
            className="surface-subcard group flex h-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--emerald)', filter: 'drop-shadow(0 3px 8px var(--emerald-glow))' }}
              >
                <CalendarCheck2 className="h-7 w-7 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                    Quick Check-In
                  </span>
                  {checkInStatus && (
                    <span
                      className="tabular-nums hidden shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold xl:inline-block"
                      style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                    >
                      {checkInStatus}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                  Date, daily check-in and recovery information.
                </p>
              </div>
            </div>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5"
              style={{
                backgroundColor: 'var(--chevron-circle)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>

          {/* 2. Nutrition Card */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.988 }}
            onClick={() => setActiveView('nutrition')}
            className="surface-subcard group flex h-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--emerald)', filter: 'drop-shadow(0 3px 8px var(--emerald-glow))' }}
              >
                <Utensils className="h-7 w-7 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                    Nutrition
                  </span>
                  {nutritionStatus && (
                    <span
                      className="tabular-nums hidden shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold xl:inline-block"
                      style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                    >
                      {nutritionStatus}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                  Nutrition tracking and Cronometer import.
                </p>
              </div>
            </div>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5"
              style={{
                backgroundColor: 'var(--chevron-circle)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>

          {/* 3. Lifting Card */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.988 }}
            onClick={() => setActiveView('lifting')}
            className="surface-subcard group flex h-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--emerald)', filter: 'drop-shadow(0 3px 8px var(--emerald-glow))' }}
              >
                <Dumbbell className="h-7 w-7 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                    Lifting
                  </span>
                  {liftingStatus && (
                    <span
                      className="tabular-nums hidden shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold xl:inline-block"
                      style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                    >
                      {liftingStatus}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                  Exercise entries and Hevy integration.
                </p>
              </div>
            </div>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5"
              style={{
                backgroundColor: 'var(--chevron-circle)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>

          {/* 4. Cardio Card */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.988 }}
            onClick={() => setActiveView('cardio')}
            className="surface-subcard group flex h-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--emerald)', filter: 'drop-shadow(0 3px 8px var(--emerald-glow))' }}
              >
                <HeartPulse className="h-7 w-7 stroke-[2.2]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                    Cardio
                  </span>
                  {cardioStatus && (
                    <span
                      className="tabular-nums hidden shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold xl:inline-block"
                      style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                    >
                      {cardioStatus}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                  Activity, duration and heart-rate logging.
                </p>
              </div>
            </div>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5"
              style={{
                backgroundColor: 'var(--chevron-circle)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </motion.button>
        </div>

        {/* Prominent Mint-Seafoam Gradient Save CTA matching Mockup */}
        <motion.button
          type="submit"
          whileHover={{ y: -1, filter: 'brightness(1.04)' }}
          whileTap={{ scale: 0.99 }}
          className="metricia-cta-btn shrink-0 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl py-2.5 text-sm font-extrabold tracking-tight transition-all xl:py-3"
        >
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full"
            style={{ backgroundColor: '#06261a', color: '#5ef2b6' }}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
          <span>Save Today&apos;s Log</span>
        </motion.button>
      </form>

      {/* ====================================================================
          SPACIOUS FULL-SIZE LOGGING COMMAND MODAL (PORTALED TO BODY)
          ==================================================================== */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {modalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setActiveView('overview');
                }}
                role="dialog"
                aria-modal="true"
                aria-label="Today's Log Editor"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 10 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                  className="surface-card flex h-[640px] max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl shadow-2xl"
                >
                  {/* Modal Top Header */}
                  <div
                    className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-7"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                      >
                        <CalendarDays className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                            Today&apos;s Log
                          </h2>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={
                              existingLog
                                ? {
                                    backgroundColor: 'var(--emerald-soft)',
                                    color: 'var(--emerald-text)',
                                    border: '1px solid var(--emerald-border)',
                                  }
                                : {
                                    backgroundColor: 'var(--card-inner)',
                                    color: 'var(--muted)',
                                    border: '1px solid var(--border)',
                                  }
                            }
                          >
                            {existingLog ? '✓ Saved Log Loaded' : 'New Daily Entry'}
                          </span>
                        </div>
                        <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                          {formatFriendlyDate(selectedDate)} &bull; {activeTarget.label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isToday && (
                        <button
                          type="button"
                          onClick={() => onChangeDate(todayLocalISO())}
                          className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--emerald-soft)',
                            color: 'var(--emerald-text)',
                            border: '1px solid var(--emerald-border)',
                          }}
                        >
                          Jump to Today
                        </button>
                      )}

                      <div
                        className="flex items-center rounded-full p-1 text-xs font-bold"
                        style={{ backgroundColor: 'var(--card-inner)', border: '1px solid var(--border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
                          aria-label="Previous day"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:opacity-80"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span
                          className="tabular-nums px-2.5 text-xs font-bold"
                          style={{ color: isToday ? 'var(--emerald-text)' : 'var(--text)' }}
                        >
                          {isToday ? `Today, ${formatShortDate(selectedDate)}` : formatShortDate(selectedDate)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
                          aria-label="Next day"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:opacity-80"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveView('overview')}
                        aria-label="Close modal"
                        className="surface-inset flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-opacity hover:opacity-80"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Spacious 4-Module Switcher Bar */}
                  <div
                    className="grid shrink-0 grid-cols-2 gap-2 border-b px-5 py-3 sm:grid-cols-4 sm:px-7"
                    style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--border)' }}
                  >
                    {MODAL_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = activeView === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveView(tab.id)}
                          className="relative flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-extrabold transition-colors sm:text-sm"
                          style={{
                            color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                          }}
                        >
                          {active && (
                            <motion.div
                              layoutId="metricia-log-modal-tab"
                              transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                              className="absolute inset-0 rounded-2xl"
                              style={{
                                backgroundColor: 'var(--emerald-soft)',
                                border: '1.5px solid var(--emerald)',
                              }}
                            />
                          )}
                          <Icon className="relative z-10 h-4 w-4 shrink-0" />
                          <span className="relative z-10 truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Spacious Scrollable Module Body */}
                  <div
                    className="metricia-scroll flex-1 min-h-0 overflow-y-auto px-5 py-6 sm:px-7"
                    style={{ scrollbarGutter: 'stable' }}
                  >
                    {/* 1. QUICK CHECK-IN MODULE */}
                    {activeView === 'checkin' && (
                      <motion.div
                        key="modal-checkin"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-5"
                      >
                        {/* Date & Morning Weight */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="logDateInput"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Log Date
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
                                aria-label="Previous day"
                                className="surface-inset flex h-[48px] w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:opacity-85"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                <ChevronLeft className="h-4 w-4" />
                              </button>
                              <input
                                id="logDateInput"
                                type="date"
                                value={selectedDate}
                                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                                className="metricia-input tabular-nums"
                                style={{ minHeight: '48px', fontSize: '0.96rem' }}
                              />
                              <button
                                type="button"
                                onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
                                aria-label="Next day"
                                className="surface-inset flex h-[48px] w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:opacity-85"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="morningWeightInput"
                                className="text-xs font-bold sm:text-sm"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                Morning Weight (Empty Stomach)
                              </label>
                              <span
                                className="tabular-nums text-xs font-bold"
                                style={{
                                  color: mwDelta !== null && mwDelta <= 0 ? 'var(--emerald-text)' : 'var(--muted)',
                                }}
                              >
                                {mwDelta !== null
                                  ? `${mwDelta > 0 ? '+' : ''}${mwDelta.toFixed(1)} kg vs ${profile.startWeight.toFixed(1)} kg`
                                  : `Start: ${profile.startWeight.toFixed(1)} kg`}
                              </span>
                            </div>
                            <div className="relative flex items-center">
                              <input
                                id="morningWeightInput"
                                type="number"
                                step="0.1"
                                min="35"
                                max="250"
                                value={morningWeight}
                                onChange={(e) => setMorningWeight(e.target.value)}
                                placeholder={profile.currentWeight.toFixed(1)}
                                className="metricia-input tabular-nums pr-14"
                                style={{ minHeight: '48px', fontSize: '1.02rem' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-sm font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                kg
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Day-Type Selector Cards */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                              Day Type
                            </span>
                            <span className="text-xs" style={{ color: 'var(--muted)' }}>
                              Automatically sets today&apos;s calorie &amp; macro targets
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {(['mwf', 'tthu', 'wknd'] as DayTypeId[]).map((dtId) => {
                              const dt = profile.dayTypes[dtId];
                              const active = dayType === dtId;
                              return (
                                <button
                                  key={dtId}
                                  type="button"
                                  onClick={() => handleSelectDayType(dtId)}
                                  className="flex cursor-pointer flex-col items-start rounded-2xl p-4 text-left transition-all"
                                  style={{
                                    backgroundColor: active ? 'var(--emerald-soft)' : 'var(--card-inner)',
                                    border: active ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                                  }}
                                >
                                  <span
                                    className="text-sm font-extrabold"
                                    style={{ color: active ? 'var(--emerald-text)' : 'var(--text)' }}
                                  >
                                    {dt.label}
                                  </span>
                                  <span className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                                    {dt.subtitle}
                                  </span>
                                  <span
                                    className="tabular-nums mt-2 rounded-full px-2.5 py-0.5 text-xs font-bold"
                                    style={{
                                      backgroundColor: active ? 'rgba(44, 224, 152, 0.16)' : 'var(--input)',
                                      color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                                    }}
                                  >
                                    {dt.kcal.toLocaleString()} kcal &bull; {dt.protein}P / {dt.carbs}C / {dt.fat}F
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Sleep & Energy Sliders */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="sleepRange"
                                className="text-xs font-bold sm:text-sm"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                Hours Slept
                              </label>
                              <span
                                className="tabular-nums rounded-full px-3 py-1 text-xs font-extrabold"
                                style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                              >
                                {sleepHours.toFixed(1)} hrs
                              </span>
                            </div>
                            <input
                              id="sleepRange"
                              type="range"
                              min="3"
                              max="12"
                              step="0.5"
                              value={sleepHours}
                              onChange={(e) => setSleepHours(Number(e.target.value))}
                              className="metricia-slider"
                            />
                            <div className="flex justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
                              <span>3 hrs</span>
                              <span>Target: 7.5–8.5 hrs</span>
                              <span>12 hrs</span>
                            </div>
                          </div>

                          <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="energyRange"
                                className="text-xs font-bold sm:text-sm"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                Energy &amp; Readiness
                              </label>
                              <span
                                className="tabular-nums rounded-full px-3 py-1 text-xs font-extrabold"
                                style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                              >
                                {energyLevel} / 10
                              </span>
                            </div>
                            <input
                              id="energyRange"
                              type="range"
                              min="1"
                              max="10"
                              step="1"
                              value={energyLevel}
                              onChange={(e) => setEnergyLevel(Number(e.target.value))}
                              className="metricia-slider"
                            />
                            <div className="flex justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
                              <span>1 (Low)</span>
                              <span>5 (Moderate)</span>
                              <span>10 (Peak)</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* 2. NUTRITION MODULE */}
                    {activeView === 'nutrition' && (
                      <motion.div
                        key="modal-nutrition"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-extrabold sm:text-base" style={{ color: 'var(--text)' }}>
                              Daily Calories &amp; Macros
                            </h3>
                            <p className="text-xs" style={{ color: 'var(--muted)' }}>
                              Matched to <strong>{activeTarget.label}</strong> ({activeTarget.kcal.toLocaleString()}{' '}
                              kcal &bull; {protTarget}g P / {activeTarget.carbs}g C / {activeTarget.fat}g F)
                            </p>
                          </div>

                          <label
                            title="Import Cronometer Daily Nutrition or Servings CSV"
                            className="flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors"
                            style={{
                              backgroundColor: 'var(--emerald-soft)',
                              color: 'var(--emerald-text)',
                              border: '1px solid var(--emerald-border)',
                            }}
                          >
                            <Upload className="h-4 w-4" />
                            <span>Import Cronometer CSV</span>
                            <input
                              type="file"
                              accept=".csv,text/csv"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onImportCronometerFile(file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        {/* Primary Calorie & Protein Progress Cards */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
                            <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                              <label
                                htmlFor="caloriesField"
                                className="flex items-center gap-1.5"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                <Flame className="h-4 w-4" style={{ color: calBarColor }} />
                                <span>Logged Calories</span>
                              </label>
                              <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                                {calNum.toLocaleString()} / {activeTarget.kcal.toLocaleString()} kcal
                              </span>
                            </div>
                            <div className="relative flex items-center">
                              <input
                                id="caloriesField"
                                type="number"
                                min="0"
                                max="15000"
                                step="1"
                                value={calories}
                                onChange={(e) => setCalories(e.target.value)}
                                placeholder={String(activeTarget.kcal)}
                                className="metricia-input tabular-nums pr-16"
                                style={{ minHeight: '48px', fontSize: '1.05rem' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-sm font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                kcal
                              </span>
                            </div>
                            <div
                              className="h-2.5 w-full overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--track)' }}
                            >
                              <motion.div
                                initial={false}
                                animate={{ width: `${calFillPct}%` }}
                                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: calBarColor }}
                              />
                            </div>
                            <div
                              className="tabular-nums flex items-center justify-between text-xs font-semibold"
                              style={{ color: 'var(--muted)' }}
                            >
                              <span>
                                {calNum === 0
                                  ? `${activeTarget.kcal.toLocaleString()} kcal daily budget`
                                  : calDiff >= 0
                                    ? `${calDiff.toLocaleString()} kcal remaining`
                                    : `+${Math.abs(calDiff).toLocaleString()} kcal over target`}
                              </span>
                              <span>{calPct}%</span>
                            </div>
                          </div>

                          <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
                            <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                              <label htmlFor="proteinField" style={{ color: 'var(--text-secondary)' }}>
                                Protein
                              </label>
                              <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
                                {protNum} / {protTarget} g
                              </span>
                            </div>
                            <div className="relative flex items-center">
                              <input
                                id="proteinField"
                                type="number"
                                min="0"
                                max="600"
                                step="1"
                                value={protein}
                                onChange={(e) => setProtein(e.target.value)}
                                placeholder={String(protTarget)}
                                className="metricia-input tabular-nums pr-12"
                                style={{ minHeight: '48px', fontSize: '1.05rem' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-sm font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                g
                              </span>
                            </div>
                            <div
                              className="h-2.5 w-full overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--track)' }}
                            >
                              <motion.div
                                initial={false}
                                animate={{ width: `${protFillPct}%` }}
                                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: protHit ? 'var(--emerald)' : 'var(--sky)' }}
                              />
                            </div>
                            <div
                              className="tabular-nums flex items-center justify-between text-xs font-semibold"
                              style={{ color: 'var(--muted)' }}
                            >
                              <span style={{ color: protHit ? 'var(--emerald-text)' : 'var(--muted)' }}>
                                {protHit
                                  ? `Target hit (+${protNum - protTarget}g)`
                                  : `${protTarget - protNum}g left to reach ${protTarget}g`}
                              </span>
                              <span>{protPct}%</span>
                            </div>
                          </div>
                        </div>

                        {/* Carbs & Fat */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                              <label htmlFor="carbsField" style={{ color: 'var(--text-secondary)' }}>
                                Carbs (g)
                              </label>
                              <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
                                Target: {activeTarget.carbs} g
                              </span>
                            </div>
                            <div className="relative flex items-center">
                              <input
                                id="carbsField"
                                type="number"
                                min="0"
                                max="1500"
                                step="1"
                                value={carbs}
                                onChange={(e) => setCarbs(e.target.value)}
                                placeholder={String(activeTarget.carbs)}
                                className="metricia-input tabular-nums pr-12"
                                style={{ minHeight: '48px', fontSize: '1rem' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-sm font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                g
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
                              <label htmlFor="fatField" style={{ color: 'var(--text-secondary)' }}>
                                Fat
                              </label>
                              <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
                                Target: {activeTarget.fat} g
                              </span>
                            </div>
                            <div className="relative flex items-center">
                              <input
                                id="fatField"
                                type="number"
                                min="0"
                                max="500"
                                step="1"
                                value={fat}
                                onChange={(e) => setFat(e.target.value)}
                                placeholder={String(activeTarget.fat)}
                                className="metricia-input tabular-nums pr-12"
                                style={{ minHeight: '48px', fontSize: '1rem' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-sm font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                g
                              </span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* 3. LIFTING MODULE */}
                    {activeView === 'lifting' && (
                      <motion.div
                        key="modal-lifting"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1.5">
                            <span
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Active Session
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {splitConfig.sessions.map((sess) => {
                                const active = session === sess;
                                return (
                                  <button
                                    key={sess}
                                    type="button"
                                    onClick={() => handleSelectSession(sess)}
                                    className="cursor-pointer whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all sm:text-sm"
                                    style={
                                      active
                                        ? {
                                            backgroundColor: 'var(--emerald-soft)',
                                            color: 'var(--emerald-text)',
                                            border: '1.5px solid var(--emerald)',
                                          }
                                        : {
                                            backgroundColor: 'var(--card-inner)',
                                            color: 'var(--text-secondary)',
                                            border: '1px solid var(--border)',
                                          }
                                    }
                                  >
                                    {sess.replace('/', ' / ')}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Split Switcher */}
                          <div className="space-y-1.5">
                            <span
                              className="block text-xs font-bold sm:text-right"
                              style={{ color: 'var(--muted)' }}
                            >
                              Training Split
                            </span>
                            <div className="surface-inset inline-flex rounded-xl p-1">
                              {(['ant_post', 'arnold'] as SplitProgramId[]).map((progId) => {
                                const active = splitProgram === progId;
                                return (
                                  <button
                                    key={progId}
                                    type="button"
                                    onClick={() => handleSelectSplitProgram(progId)}
                                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all"
                                    style={
                                      active
                                        ? {
                                            backgroundColor: 'var(--emerald-soft)',
                                            color: 'var(--emerald-text)',
                                            border: '1px solid var(--emerald-border)',
                                          }
                                        : { color: 'var(--muted)', border: '1px solid transparent' }
                                    }
                                  >
                                    {SPLIT_PROGRAMS[progId].label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {session === 'Rest Day' ? (
                          <div
                            className="surface-inset rounded-2xl px-5 py-8 text-center text-sm"
                            style={{ borderStyle: 'dashed', color: 'var(--muted)' }}
                          >
                            Active recovery / non-lifting day selected. Choose a session pill above anytime to log your
                            working sets.
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <datalist id={datalistId}>
                              {splitConfig.suggestions.map((name) => (
                                <option key={name} value={name} />
                              ))}
                            </datalist>

                            {/* Column Headers on Desktop */}
                            <div
                              className="hidden grid-cols-12 gap-2.5 px-1 text-xs font-bold sm:grid"
                              style={{ color: 'var(--muted)' }}
                            >
                              <span className="col-span-5">Exercise Name</span>
                              <span className="col-span-3">Weight</span>
                              <span className="col-span-3">Sets / Reps</span>
                              <span className="col-span-1 text-right">Remove</span>
                            </div>

                            <div className="space-y-2.5">
                              {exercises.map((row, index) => {
                                const unit: WeightUnit = row.weightUnit === 'lbs' ? 'lbs' : 'kg';
                                return (
                                  <div key={row.id} className="grid grid-cols-12 items-center gap-2.5">
                                    <div className="col-span-12 sm:col-span-5">
                                      <input
                                        type="text"
                                        list={datalistId}
                                        value={row.name}
                                        onChange={(e) =>
                                          setExercises((prev) =>
                                            prev.map((item) =>
                                              item.id === row.id ? { ...item, name: e.target.value } : item,
                                            ),
                                          )
                                        }
                                        placeholder={`Exercise ${index + 1} (e.g. Bench Press (Dumbbell))`}
                                        className="metricia-input text-sm"
                                        style={{ minHeight: '46px' }}
                                      />
                                    </div>
                                    <div className="relative col-span-5 flex items-center sm:col-span-3">
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        value={row.weight}
                                        onChange={(e) =>
                                          setExercises((prev) =>
                                            prev.map((item) =>
                                              item.id === row.id ? { ...item, weight: e.target.value } : item,
                                            ),
                                          )
                                        }
                                        placeholder="e.g. 18, 20.5, 20.5"
                                        className="metricia-input tabular-nums pr-14 text-sm"
                                        style={{ minHeight: '46px' }}
                                      />
                                      <button
                                        type="button"
                                        title={`Switch unit (${unit === 'kg' ? 'click for lbs' : 'click for kg'})`}
                                        onClick={() =>
                                          setExercises((prev) =>
                                            prev.map((item) =>
                                              item.id === row.id
                                                ? { ...item, weightUnit: item.weightUnit === 'lbs' ? 'kg' : 'lbs' }
                                                : item,
                                            ),
                                          )
                                        }
                                        className="absolute right-2 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors"
                                        style={{
                                          backgroundColor: 'var(--emerald-soft)',
                                          color: 'var(--emerald-text)',
                                          border: '1px solid var(--emerald-border)',
                                        }}
                                      >
                                        {unit}
                                      </button>
                                    </div>
                                    <div className="col-span-5 sm:col-span-3">
                                      <input
                                        type="text"
                                        value={row.reps}
                                        onChange={(e) =>
                                          setExercises((prev) =>
                                            prev.map((item) =>
                                              item.id === row.id ? { ...item, reps: e.target.value } : item,
                                            ),
                                          )
                                        }
                                        placeholder="e.g. 8, 10, 10"
                                        className="metricia-input tabular-nums text-sm"
                                        style={{ minHeight: '46px' }}
                                      />
                                    </div>
                                    <div className="col-span-2 flex justify-end sm:col-span-1">
                                      <button
                                        type="button"
                                        onClick={() => setExercises((prev) => prev.filter((item) => item.id !== row.id))}
                                        aria-label="Remove exercise"
                                        className="surface-inset flex h-[46px] w-11 cursor-pointer items-center justify-center rounded-xl transition-colors hover:opacity-80"
                                        style={{ color: 'var(--muted)' }}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExercises((prev) => [...prev, { id: makeRowId(), name: '', weight: '', reps: '' }])
                                  }
                                  className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                                  style={{
                                    backgroundColor: 'var(--card-inner)',
                                    color: 'var(--text)',
                                    border: '1px dashed var(--border-strong)',
                                  }}
                                >
                                  <Plus className="h-4 w-4" />
                                  <span>Add Exercise</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setHevyOpen((v) => !v)}
                                  className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                                  style={{
                                    backgroundColor: hevyOpen ? 'var(--sky-soft)' : 'var(--card-inner)',
                                    color: hevyOpen ? 'var(--sky)' : 'var(--text-secondary)',
                                    border: `1px solid ${hevyOpen ? 'var(--sky-border)' : 'var(--border)'}`,
                                  }}
                                >
                                  <ClipboardPaste className="h-4 w-4" />
                                  <span>Paste from Hevy</span>
                                </button>

                                {session === 'Anterior' && (
                                  <button
                                    type="button"
                                    onClick={handleLoadAnteriorTemplate}
                                    className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                                    style={{
                                      backgroundColor: 'var(--emerald-soft)',
                                      color: 'var(--emerald-text)',
                                      border: '1px solid var(--emerald-border)',
                                    }}
                                  >
                                    <Zap className="h-4 w-4" />
                                    <span>Load My Anterior Routine</span>
                                  </button>
                                )}
                              </div>

                              {/* Feel Pills */}
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                                  Feel:
                                </span>
                                {(['Strong', 'Normal', 'Fatigued'] as const).map((f) => {
                                  const active = feel === f;
                                  return (
                                    <button
                                      key={f}
                                      type="button"
                                      onClick={() => setFeel(f)}
                                      className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all"
                                      style={{
                                        backgroundColor: active ? 'var(--emerald-soft)' : 'var(--card-inner)',
                                        color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                                        border: `1px solid ${active ? 'var(--emerald-border)' : 'var(--border)'}`,
                                      }}
                                    >
                                      {f === 'Strong' ? '💪 Strong' : f === 'Normal' ? '⚡ Normal' : '😮‍💨 Fatigued'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Hevy Paste Drawer */}
                            <AnimatePresence initial={false}>
                              {hevyOpen && (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="surface-subcard space-y-3 rounded-2xl p-4">
                                    <div>
                                      <div className="text-xs font-extrabold sm:text-sm">
                                        Paste Completed Hevy Workout Summary
                                      </div>
                                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                                        Skips warm-up sets, converts lbs → kg automatically, and summarizes working sets
                                      </p>
                                    </div>
                                    <textarea
                                      value={hevyRawText}
                                      onChange={(e) => setHevyRawText(e.target.value)}
                                      rows={4}
                                      placeholder={`Bench Press (Dumbbell)\nSet 1: 20 kg x 7\nSet 2: 20 kg x 7\nSet 3: 20 kg x 6`}
                                      className="metricia-input font-mono-num text-xs"
                                    />
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setHevyOpen(false)}
                                        className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold"
                                        style={{ backgroundColor: 'var(--input)', color: 'var(--muted)' }}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleParseHevy}
                                        className="metricia-cta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold"
                                      >
                                        Parse into Exercises
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* 4. CARDIO MODULE */}
                    {activeView === 'cardio' && (
                      <motion.div
                        key="modal-cardio"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            {(['Air Walker', 'Rest'] as CardioMode[]).map((mode) => {
                              const active = cardioMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => setCardioMode(mode)}
                                  className="cursor-pointer rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all sm:text-sm"
                                  style={
                                    active
                                      ? {
                                          backgroundColor: 'var(--emerald-soft)',
                                          color: 'var(--emerald-text)',
                                          border: '1.5px solid var(--emerald)',
                                        }
                                      : {
                                          backgroundColor: 'var(--card-inner)',
                                          color: 'var(--text-secondary)',
                                          border: '1px solid var(--border)',
                                        }
                                  }
                                >
                                  {mode === 'Air Walker' ? '🏃 Air Walker' : '🛋️ Cardio Rest'}
                                </button>
                              );
                            })}
                          </div>

                          <span
                            className="tabular-nums flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold"
                            style={
                              cardioMode === 'Rest' || avgHrNum === null
                                ? {
                                    backgroundColor: 'var(--card-inner)',
                                    color: 'var(--muted)',
                                    border: '1px solid var(--border)',
                                  }
                                : isZone2
                                  ? {
                                      backgroundColor: 'var(--emerald-soft)',
                                      color: 'var(--emerald-text)',
                                      border: '1px solid var(--emerald-border)',
                                    }
                                  : {
                                      backgroundColor: 'var(--amber-soft)',
                                      color: 'var(--amber)',
                                      border: '1px solid var(--amber-border)',
                                    }
                            }
                          >
                            <Activity className="h-4 w-4" />
                            <span>
                              {cardioMode === 'Rest'
                                ? 'Cardio Rest Day'
                                : avgHrNum === null
                                  ? `Target Zone 2: ${profile.zone2Min}–${profile.zone2Max} BPM`
                                  : isZone2
                                    ? `✓ Zone 2 Locked (${avgHrNum} BPM)`
                                    : avgHrNum < profile.zone2Min
                                      ? `Below Zone 2 (${avgHrNum} BPM)`
                                      : `Above Zone 2 (${avgHrNum} BPM)`}
                            </span>
                          </span>
                        </div>

                        <div
                          className="grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-4"
                          style={{ opacity: cardioMode === 'Rest' ? 0.45 : 1 }}
                        >
                          <div className="space-y-1.5">
                            <label
                              htmlFor="cardioDurField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Duration
                            </label>
                            <div className="relative flex items-center">
                              <input
                                id="cardioDurField"
                                type="number"
                                min="0"
                                max="300"
                                value={cardioDuration}
                                onChange={(e) => setCardioDuration(e.target.value)}
                                placeholder="35"
                                className="metricia-input tabular-nums pr-12"
                                style={{ minHeight: '48px' }}
                              />
                              <span
                                className="pointer-events-none absolute right-3.5 text-xs font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                min
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="cardioTimeField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Time Finished
                            </label>
                            <input
                              id="cardioTimeField"
                              type="time"
                              value={cardioTimeFinished}
                              onChange={(e) => setCardioTimeFinished(e.target.value)}
                              className="metricia-input tabular-nums"
                              style={{ minHeight: '48px' }}
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="avgHrField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Average HR
                            </label>
                            <div className="relative flex items-center">
                              <input
                                id="avgHrField"
                                type="number"
                                min="40"
                                max="220"
                                value={cardioAvgHr}
                                onChange={(e) => setCardioAvgHr(e.target.value)}
                                placeholder="128"
                                className="metricia-input tabular-nums pr-13"
                                style={{ minHeight: '48px' }}
                              />
                              <span
                                className="pointer-events-none absolute right-3.5 text-xs font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                BPM
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="maxHrField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Max HR
                            </label>
                            <div className="relative flex items-center">
                              <input
                                id="maxHrField"
                                type="number"
                                min="40"
                                max="230"
                                value={cardioMaxHr}
                                onChange={(e) => setCardioMaxHr(e.target.value)}
                                placeholder="142"
                                className="metricia-input tabular-nums pr-13"
                                style={{ minHeight: '48px' }}
                              />
                              <span
                                className="pointer-events-none absolute right-3.5 text-xs font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                BPM
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="watchKcalField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Watch Displayed Burn (Amazfit Bip 6)
                            </label>
                            <div className="relative flex items-center">
                              <input
                                id="watchKcalField"
                                type="number"
                                min="0"
                                max="5000"
                                value={watchKcal}
                                onChange={(e) => setWatchKcal(e.target.value)}
                                placeholder="240"
                                className="metricia-input tabular-nums pr-14"
                                style={{ minHeight: '48px' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-xs font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                kcal
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="stepsField"
                              className="block text-xs font-bold sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Total Daily Steps
                            </label>
                            <div className="relative flex items-center">
                              <input
                                id="stepsField"
                                type="number"
                                min="0"
                                max="100000"
                                value={dailySteps}
                                onChange={(e) => setDailySteps(e.target.value)}
                                placeholder="8500"
                                className="metricia-input tabular-nums pr-16"
                                style={{ minHeight: '48px' }}
                              />
                              <span
                                className="pointer-events-none absolute right-4 text-xs font-bold"
                                style={{ color: 'var(--muted)' }}
                              >
                                steps
                              </span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Modal Bottom Action Bar */}
                  <div
                    className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-4 sm:px-7"
                    style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--border)' }}
                  >
                    <span className="hidden text-xs sm:inline" style={{ color: 'var(--muted)' }}>
                      Switch tabs freely above — your entries stay ready until you save.
                    </span>

                    <div className="ml-auto flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveView('overview')}
                        className="cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-bold sm:text-sm"
                        style={{
                          backgroundColor: 'var(--card-inner)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        Done
                      </button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -1, filter: 'brightness(1.04)' }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => saveCurrentLog(true)}
                        className="metricia-cta-btn flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-2.5 text-xs font-extrabold tracking-tight sm:text-sm"
                      >
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full"
                          style={{ backgroundColor: '#06261a', color: '#5ef2b6' }}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <span>Save Today&apos;s Log</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
