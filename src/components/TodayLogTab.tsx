import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { HEVY_ANTERIOR_TEMPLATE, SPLIT_PROGRAMS } from '../constants/defaults';
import {
  formatFriendlyDate,
  formatShortDate,
  inferDayTypeFromDate,
  shiftDateISO,
  todayLocalISO,
} from '../lib/dates';
import { buildDailyAdvisorPrescription } from '../lib/fatBurnEngine';
import { parseHevyWorkoutText } from '../lib/importers';
import { CardioSection } from './today/CardioSection';
import { CheckInSection } from './today/CheckInSection';
import { LiftingSection } from './today/LiftingSection';
import { NutritionSection } from './today/NutritionSection';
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
  logsAsc: DailyLog[];
  effectiveCurrentWeight: number;
  profile: UserProfile;
  onSaveLog: (log: DailyLog) => void;
  onChangeSplitPreference: (prog: SplitProgramId) => void;
  onImportCronometerFile: (file: File) => void;
  onNotify: (msg: string) => void;
  requestedModule?: LogModuleView | null;
  onClearRequestedModule?: () => void;
}

const makeRowId = () => `ex_${Math.random().toString(36).slice(2, 9)}`;
const emptyRow = (): ExerciseRow => ({ id: makeRowId(), name: '', weight: '', weightUnit: 'kg', reps: '' });

function numOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

const MODAL_TABS: Array<{
  id: Exclude<LogModuleView, 'overview'>;
  label: string;
  shortLabel: string;
  icon: typeof CalendarCheck2;
}> = [
  { id: 'checkin', label: 'Quick Check-In', shortLabel: 'Check-In', icon: CalendarCheck2 },
  { id: 'nutrition', label: 'Nutrition', shortLabel: 'Macros', icon: Utensils },
  { id: 'lifting', label: 'Lifting', shortLabel: 'Lifting', icon: Dumbbell },
  { id: 'cardio', label: 'Cardio', shortLabel: 'Cardio', icon: HeartPulse },
];

export function TodayLogTab({
  selectedDate,
  onChangeDate,
  existingLog,
  logsAsc,
  effectiveCurrentWeight,
  profile,
  onSaveLog,
  onChangeSplitPreference,
  onImportCronometerFile,
  onNotify,
  requestedModule,
  onClearRequestedModule,
}: TodayLogTabProps) {
  const [activeView, setActiveView] = useState<LogModuleView>('overview');

  const [dayType, setDayType] = useState<DayTypeId>('mwf');
  const [morningWeight, setMorningWeight] = useState('');
  const [sleepHours, setSleepHours] = useState(7.5);
  const [energyLevel, setEnergyLevel] = useState(7);

  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [creatineGrams, setCreatineGrams] = useState(0);
  const [fishOilSoftgels, setFishOilSoftgels] = useState(0);

  const [splitProgram, setSplitProgram] = useState<SplitProgramId>(profile.splitProgram);
  const [session, setSession] = useState('Rest Day');
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [feel, setFeel] = useState<Exclude<PerformanceFeel, 'Rest'>>('Normal');

  const [cardioMode, setCardioMode] = useState<CardioMode>('Air Walker');
  const [cardioDuration, setCardioDuration] = useState('');
  const [cardioTimeFinished, setCardioTimeFinished] = useState('');
  const [cardioAvgHr, setCardioAvgHr] = useState('');
  const [cardioMaxHr, setCardioMaxHr] = useState('');
  const [watchKcal, setWatchKcal] = useState('');
  const [dailySteps, setDailySteps] = useState('');

  useEffect(() => {
    if (requestedModule) {
      setActiveView(requestedModule);
      onClearRequestedModule?.();
    }
  }, [requestedModule, onClearRequestedModule]);

  useEffect(() => {
    if (activeView === 'overview') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveView('overview');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView]);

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
      setCreatineGrams(existingLog.supplements?.creatineGrams ?? 0);
      setFishOilSoftgels(existingLog.supplements?.fishOilSoftgels ?? 0);

      const prog = SPLIT_PROGRAMS[existingLog.splitProgram] ? existingLog.splitProgram : profile.splitProgram;
      const sess = existingLog.session || 'Rest Day';
      setSplitProgram(prog);
      setSession(sess);
      setExercises(
        existingLog.exercises?.length
          ? existingLog.exercises.map((ex) => ({
              id: makeRowId(),
              name: ex.name,
              weight: ex.weight === '' ? '' : String(ex.weight),
              weightUnit: ex.weightUnit === 'lbs' ? 'lbs' : 'kg',
              reps: ex.reps,
            }))
          : sess === 'Rest Day'
            ? []
            : [emptyRow()],
      );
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
      const prog = profile.splitProgram;
      const defaultSess = inferred === 'mwf' ? 'Rest Day' : SPLIT_PROGRAMS[prog].sessions[1];
      setDayType(inferred);
      setMorningWeight('');
      setSleepHours(7.5);
      setEnergyLevel(7);
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setCreatineGrams(0);
      setFishOilSoftgels(0);
      setSplitProgram(prog);
      setSession(defaultSess);
      setExercises(defaultSess === 'Rest Day' ? [] : [emptyRow()]);
      setFeel('Normal');
      setCardioMode('Air Walker');
      setCardioDuration('');
      setCardioTimeFinished('');
      setCardioAvgHr('');
      setCardioMaxHr('');
      setWatchKcal('');
      setDailySteps('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, existingLog]);

  useEffect(() => {
    setSplitProgram((cur) => {
      if (cur === profile.splitProgram) return cur;
      const valid = SPLIT_PROGRAMS[profile.splitProgram].sessions;
      setSession((prev) => (valid.includes(prev) ? prev : dayType === 'mwf' ? 'Rest Day' : valid[1]));
      return profile.splitProgram;
    });
  }, [profile.splitProgram, dayType]);

  const activeTarget = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;
  const calNum = Number(calories) || 0;
  const protNum = Number(protein) || 0;
  const parsedMw = parseFloat(morningWeight);
  const avgHrNum = numOrNull(cardioAvgHr);
  const isZone2 =
    cardioMode !== 'Rest' && avgHrNum !== null && avgHrNum >= profile.zone2Min && avgHrNum <= profile.zone2Max;

  function handleSelectDayType(dt: DayTypeId) {
    setDayType(dt);
    const hasTyped = exercises.some((e) => e.name.trim() || String(e.weight).trim() || e.reps.trim());
    if (!existingLog && !hasTyped) {
      if (dt === 'mwf') {
        setSession('Rest Day');
      } else if (session === 'Rest Day') {
        setSession(SPLIT_PROGRAMS[splitProgram].sessions[1]);
        if (exercises.length === 0) setExercises([emptyRow()]);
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
      if (nextSess !== 'Rest Day' && exercises.length === 0) setExercises([emptyRow()]);
    }
  }

  function handleSelectSession(sess: string) {
    setSession(sess);
    if (sess !== 'Rest Day' && exercises.length === 0) setExercises([emptyRow()]);
  }

  function handleParseHevyText(raw: string): boolean {
    const parsed = parseHevyWorkoutText(raw);
    if (parsed.length === 0) {
      onNotify("Couldn't detect sets — paste Hevy's 'Set 1: 20 kg x 7' workout text");
      return false;
    }
    setExercises(parsed.map((p) => ({ id: makeRowId(), ...p, weightUnit: 'kg' as WeightUnit })));
    onNotify(`Parsed ${parsed.length} exercise${parsed.length > 1 ? 's' : ''} from Hevy ✓`);
    return true;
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

  function handleChangeFishOilSoftgels(nextCount: number) {
    const clamped = Math.max(0, Math.min(6, nextCount));
    const delta = clamped - fishOilSoftgels;
    setFishOilSoftgels(clamped);

    // When daily meal calories/fat are already entered, sync Kirkland Fish Oil lipid footprint (10 kcal, 1g fat / softgel)
    const curCal = Number(calories);
    const curFat = Number(fat);
    if (delta !== 0 && calories.trim() !== '' && Number.isFinite(curCal) && curCal >= 50) {
      setCalories(String(Math.max(0, Math.round(curCal + delta * 10))));
      if (fat.trim() !== '' && Number.isFinite(curFat)) {
        setFat(String(Math.max(0, Number((curFat + delta * 1).toFixed(1)))));
      } else if (delta > 0) {
        setFat(String(clamped));
      }
    }
  }

  function saveCurrentLog(closeAfter = false) {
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

    onSaveLog({
      date: selectedDate,
      dayType,
      targetKcal: activeTarget.kcal,
      targetProtein: activeTarget.protein || 145,
      morningWeight: numOrNull(morningWeight),
      sleepHours,
      energyLevel,
      calories: numOrNull(calories),
      protein: numOrNull(protein),
      carbs: numOrNull(carbs),
      fat: numOrNull(fat),
      supplements: {
        creatineGrams,
        fishOilSoftgels,
      },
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
    });
    if (closeAfter) setActiveView('overview');
  }

  const isToday = selectedDate === todayLocalISO();
  const filledExercisesCount = exercises.filter((e) => e.name.trim()).length;

  const liveAdvisor = useMemo(() => {
    const draftLog: DailyLog = {
      date: selectedDate,
      dayType,
      targetKcal: activeTarget.kcal,
      targetProtein: activeTarget.protein || 145,
      morningWeight: numOrNull(morningWeight),
      sleepHours,
      energyLevel,
      calories: numOrNull(calories),
      protein: numOrNull(protein),
      carbs: numOrNull(carbs),
      fat: numOrNull(fat),
      supplements: { creatineGrams, fishOilSoftgels },
      splitProgram,
      session,
      exercises,
      feel: session === 'Rest Day' ? 'Rest' : feel,
      cardioMode,
      cardioDuration: numOrNull(cardioDuration),
      cardioTimeFinished,
      cardioAvgHr: avgHrNum,
      cardioMaxHr: numOrNull(cardioMaxHr),
      inZone2: cardioMode === 'Rest' || avgHrNum === null ? null : isZone2,
      watchKcal: numOrNull(watchKcal),
      dailySteps: numOrNull(dailySteps),
      updatedAt: existingLog?.updatedAt ?? '',
    };
    return buildDailyAdvisorPrescription(selectedDate, draftLog, logsAsc, profile, effectiveCurrentWeight);
  }, [
    selectedDate,
    dayType,
    activeTarget.kcal,
    activeTarget.protein,
    morningWeight,
    sleepHours,
    energyLevel,
    calories,
    protein,
    carbs,
    fat,
    creatineGrams,
    fishOilSoftgels,
    splitProgram,
    session,
    exercises,
    feel,
    cardioMode,
    cardioDuration,
    cardioTimeFinished,
    avgHrNum,
    cardioMaxHr,
    isZone2,
    watchKcal,
    dailySteps,
    existingLog?.updatedAt,
    logsAsc,
    profile,
    effectiveCurrentWeight,
  ]);

  const hubCards: Array<{
    id: Exclude<LogModuleView, 'overview'>;
    title: string;
    desc: string;
    icon: typeof CalendarCheck2;
    badge: string | null;
  }> = [
    {
      id: 'checkin',
      title: 'Quick Check-In',
      desc: 'Date, daily check-in and recovery information.',
      icon: CalendarCheck2,
      badge: !Number.isNaN(parsedMw)
        ? `${parsedMw.toFixed(1)} kg · ${sleepHours.toFixed(1)}h`
        : existingLog
          ? `Saved · ${sleepHours.toFixed(1)}h`
          : null,
    },
    {
      id: 'nutrition',
      title: 'Nutrition',
      desc: 'Macros, supplement stack & Cronometer import.',
      icon: Utensils,
      badge:
        calNum > 0 || protNum > 0
          ? `${calNum.toLocaleString()} kcal · ${protNum}g P${creatineGrams > 0 || fishOilSoftgels > 0 ? ' · Stack✓' : ''}`
          : creatineGrams > 0 || fishOilSoftgels > 0
            ? `Stack (${creatineGrams > 0 ? '5g Cr' : ''}${creatineGrams > 0 && fishOilSoftgels > 0 ? '+' : ''}${fishOilSoftgels > 0 ? `${fishOilSoftgels}×Ω3` : ''})`
            : null,
    },
    {
      id: 'lifting',
      title: 'Lifting',
      desc: 'Exercise entries and Hevy integration.',
      icon: Dumbbell,
      badge:
        session !== 'Rest Day'
          ? `${session.replace('/', ' / ')}${filledExercisesCount > 0 ? ` · ${filledExercisesCount} lift${filledExercisesCount > 1 ? 's' : ''}` : ''}`
          : null,
    },
    {
      id: 'cardio',
      title: 'Cardio',
      desc: 'Activity, duration and heart-rate logging.',
      icon: HeartPulse,
      badge:
        cardioMode !== 'Rest' && (numOrNull(cardioDuration) || avgHrNum)
          ? `${cardioMode}${cardioDuration ? ` · ${cardioDuration}m` : ''}${isZone2 ? ' · Z2✓' : ''}`
          : cardioMode === 'Rest'
            ? 'Rest Day'
            : null,
    },
  ];

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveCurrentLog(false);
        }}
        noValidate
        className="surface-card flex flex-col justify-between rounded-3xl p-4 lg:h-full lg:min-h-0 xl:p-5"
      >
        <div className="flex shrink-0 items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <CalendarDays className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h3 className="text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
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
              <p className="mt-0.5 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                Keep going! Log your daily activities and meals.
              </p>
            </div>
          </div>

          <div
            className="flex shrink-0 items-center rounded-full p-0.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--card-inner)', border: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
              aria-label="Previous day"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:opacity-80 sm:h-6 sm:w-6"
              style={{ color: 'var(--muted)' }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveView('checkin')}
              className="tabular-nums cursor-pointer whitespace-nowrap px-2 text-[11px] font-bold"
              style={{ color: isToday ? 'var(--emerald-text)' : 'var(--text)' }}
            >
              {isToday ? `Today, ${formatShortDate(selectedDate)}` : formatShortDate(selectedDate)}
            </button>
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
              aria-label="Next day"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:opacity-80 sm:h-6 sm:w-6"
              style={{ color: 'var(--muted)' }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="my-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:grid-rows-2 lg:my-2.5 lg:flex-1 lg:min-h-0">
          {hubCards.map((card) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.id}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.988 }}
                onClick={() => setActiveView(card.id)}
                className="surface-subcard group flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-3 text-left lg:h-full lg:py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ color: 'var(--emerald)', filter: 'drop-shadow(0 3px 8px var(--emerald-glow))' }}
                  >
                    <Icon className="h-6 w-6 stroke-[2.2] sm:h-7 sm:w-7" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[14px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                        {card.title}
                      </span>
                      {card.badge && (
                        <span
                          className="tabular-nums max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-bold sm:hidden xl:inline-block xl:px-1.5 xl:py-0.2"
                          style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                        >
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
                      {card.desc}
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
            );
          })}
        </div>

        <motion.button
          type="submit"
          whileHover={{ y: -1, filter: 'brightness(1.04)' }}
          whileTap={{ scale: 0.99 }}
          className="metricia-cta-btn shrink-0 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl py-3 text-sm font-extrabold tracking-tight sm:py-2.5 xl:py-3"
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

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeView !== 'overview' && (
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
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.98, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: 16 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                  className="surface-card flex h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:h-[640px] sm:max-h-[86dvh] sm:rounded-3xl"
                >
                  <div
                    className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 sm:gap-3 sm:px-7 sm:py-4"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10"
                        style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
                      >
                        <CalendarDays className="h-4 w-4 sm:h-5 sm:w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <h2 className="text-base font-extrabold tracking-tight sm:text-lg" style={{ color: 'var(--text)' }}>
                            Today&apos;s Log
                          </h2>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10.5px] font-bold sm:px-2.5 sm:text-xs"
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
                            <span className="sm:hidden">{existingLog ? '✓ Saved' : 'New'}</span>
                            <span className="hidden sm:inline">
                              {existingLog ? '✓ Saved Log Loaded' : 'New Daily Entry'}
                            </span>
                          </span>
                        </div>
                        <p className="truncate text-[11px] font-medium sm:text-xs" style={{ color: 'var(--muted)' }}>
                          {formatFriendlyDate(selectedDate)} &bull; {activeTarget.shortLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                      {!isToday && (
                        <button
                          type="button"
                          onClick={() => onChangeDate(todayLocalISO())}
                          className="cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:py-1.5 sm:text-xs"
                          style={{
                            backgroundColor: 'var(--emerald-soft)',
                            color: 'var(--emerald-text)',
                            border: '1px solid var(--emerald-border)',
                          }}
                        >
                          Today
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveView('overview')}
                        aria-label="Close modal"
                        className="surface-inset flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl hover:opacity-80"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div
                    className="grid shrink-0 grid-cols-4 gap-1.5 border-b px-3 py-2 sm:gap-2 sm:px-7 sm:py-3"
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
                          className="relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-[11px] font-extrabold sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-sm"
                          style={{ color: active ? 'var(--emerald-text)' : 'var(--text-secondary)' }}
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
                          <span className="relative z-10 truncate sm:hidden">{tab.shortLabel}</span>
                          <span className="relative z-10 hidden truncate sm:inline">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="metricia-scroll flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-7 sm:py-6"
                    style={{ scrollbarGutter: 'stable' }}
                  >
                    {activeView === 'checkin' && (
                      <CheckInSection
                        selectedDate={selectedDate}
                        onChangeDate={onChangeDate}
                        morningWeight={morningWeight}
                        onChangeWeight={setMorningWeight}
                        dayType={dayType}
                        onSelectDayType={handleSelectDayType}
                        sleepHours={sleepHours}
                        onChangeSleep={setSleepHours}
                        energyLevel={energyLevel}
                        onChangeEnergy={setEnergyLevel}
                        profile={profile}
                      />
                    )}
                    {activeView === 'nutrition' && (
                      <NutritionSection
                        activeTarget={activeTarget}
                        calories={calories}
                        protein={protein}
                        carbs={carbs}
                        fat={fat}
                        creatineGrams={creatineGrams}
                        fishOilSoftgels={fishOilSoftgels}
                        onChangeCalories={setCalories}
                        onChangeProtein={setProtein}
                        onChangeCarbs={setCarbs}
                        onChangeFat={setFat}
                        onChangeCreatineGrams={setCreatineGrams}
                        onChangeFishOilSoftgels={handleChangeFishOilSoftgels}
                        onImportCronometerFile={onImportCronometerFile}
                      />
                    )}
                    {activeView === 'lifting' && (
                      <LiftingSection
                        splitProgram={splitProgram}
                        session={session}
                        exercises={exercises}
                        feel={feel}
                        onSelectSplitProgram={handleSelectSplitProgram}
                        onSelectSession={handleSelectSession}
                        onUpdateExercises={setExercises}
                        onAddExercise={() => setExercises((prev) => [...prev, emptyRow()])}
                        onChangeFeel={setFeel}
                        onParseHevyText={handleParseHevyText}
                        onLoadAnteriorTemplate={handleLoadAnteriorTemplate}
                      />
                    )}
                    {activeView === 'cardio' && (
                      <CardioSection
                        cardioMode={cardioMode}
                        cardioDuration={cardioDuration}
                        cardioTimeFinished={cardioTimeFinished}
                        cardioAvgHr={cardioAvgHr}
                        cardioMaxHr={cardioMaxHr}
                        watchKcal={watchKcal}
                        dailySteps={dailySteps}
                        profile={profile}
                        isZone2={isZone2}
                        avgHrNum={avgHrNum}
                        onChangeMode={setCardioMode}
                        onChangeDuration={setCardioDuration}
                        onChangeTimeFinished={setCardioTimeFinished}
                        onChangeAvgHr={setCardioAvgHr}
                        onChangeMaxHr={setCardioMaxHr}
                        onChangeWatchKcal={setWatchKcal}
                        onChangeDailySteps={setDailySteps}
                      />
                    )}
                  </div>

                  {/* Live Daily Fat-Loss Advisor Prescription Strip */}
                  <div
                    className="flex shrink-0 items-start gap-2 border-t px-4 py-2.5 text-xs sm:items-center sm:px-7"
                    style={{
                      backgroundColor:
                        liveAdvisor.tone === 'coral'
                          ? 'color-mix(in srgb, var(--card-subtle) 84%, var(--coral) 16%)'
                          : liveAdvisor.tone === 'amber'
                            ? 'color-mix(in srgb, var(--card-subtle) 86%, var(--amber) 14%)'
                            : liveAdvisor.tone === 'sky'
                              ? 'color-mix(in srgb, var(--card-subtle) 88%, var(--sky) 12%)'
                              : 'color-mix(in srgb, var(--card-subtle) 86%, var(--emerald) 14%)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <span
                      className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide sm:mt-0"
                      style={
                        liveAdvisor.tone === 'coral'
                          ? { backgroundColor: 'var(--coral-soft)', color: 'var(--coral)' }
                          : liveAdvisor.tone === 'amber'
                            ? { backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }
                            : liveAdvisor.tone === 'sky'
                              ? { backgroundColor: 'var(--sky-soft)', color: 'var(--sky)' }
                              : { backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }
                      }
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>{liveAdvisor.tag}</span>
                    </span>
                    <p className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                      {liveAdvisor.message}
                    </p>
                  </div>

                  <div
                    className="safe-bottom-modal flex shrink-0 items-center justify-between gap-3 border-t px-4 pt-3 sm:px-7 sm:py-4"
                    style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--border)' }}
                  >
                    <span className="hidden text-xs sm:inline" style={{ color: 'var(--muted)' }}>
                      Switch tabs freely above — your entries stay ready until you save.
                    </span>
                    <div className="flex w-full items-center gap-2.5 sm:ml-auto sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setActiveView('overview')}
                        className="cursor-pointer rounded-2xl px-4 py-3 text-xs font-bold sm:py-2.5 sm:text-sm"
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
                        className="metricia-cta-btn flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold tracking-tight sm:flex-initial sm:px-6 sm:py-2.5 sm:text-sm"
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
