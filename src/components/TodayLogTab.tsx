import { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Dumbbell,
  Flame,
  HeartPulse,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Utensils,
  Zap,
} from 'lucide-react';
import { HEVY_ANTERIOR_TEMPLATE, SPLIT_PROGRAMS } from '../constants/defaults';
import { formatFriendlyDate, inferDayTypeFromDate, shiftDateISO, todayLocalISO } from '../lib/dates';
import { evaluateFoodFit, searchFoodDatabase } from '../lib/foodAdvisor';
import { parseHevyWorkoutText } from '../lib/importers';
import type {
  CardioMode,
  DailyLog,
  DayTypeId,
  ExerciseRow,
  FoodItem,
  PerformanceFeel,
  SplitProgramId,
  UserProfile,
} from '../types/metricia';

interface TodayLogTabProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  existingLog: DailyLog | undefined;
  profile: UserProfile;
  onSaveLog: (log: DailyLog) => void;
  onChangeSplitPreference: (prog: SplitProgramId) => void;
  onImportCronometerFile: (file: File) => void;
  onNotify: (msg: string) => void;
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

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const } },
};

export function TodayLogTab({
  selectedDate,
  onChangeDate,
  existingLog,
  profile,
  onSaveLog,
  onChangeSplitPreference,
  onImportCronometerFile,
  onNotify,
}: TodayLogTabProps) {
  const datalistId = useId();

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

  // Utility drawers
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [foodQuery, setFoodQuery] = useState('');
  const [foodSearching, setFoodSearching] = useState(false);
  const [foodResults, setFoodResults] = useState<FoodItem[]>([]);
  const [selectedFoodIdx, setSelectedFoodIdx] = useState(0);
  const [foodPortionMult, setFoodPortionMult] = useState<string>('1');

  const [hevyOpen, setHevyOpen] = useState(false);
  const [hevyRawText, setHevyRawText] = useState('');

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
            weight: ex.weight,
            reps: ex.reps,
          })),
        );
      } else {
        setExercises(sess === 'Rest Day' ? [] : [{ id: makeRowId(), name: '', weight: '', reps: '' }]);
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
      setExercises(defaultSess === 'Rest Day' ? [] : [{ id: makeRowId(), name: '', weight: '', reps: '' }]);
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
  const carbsNum = Number(carbs) || 0;
  const fatNum = Number(fat) || 0;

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

  // Food advisor evaluation
  const selectedFood = foodResults[selectedFoodIdx] ?? null;
  const foodEval = selectedFood
    ? evaluateFoodFit(
        selectedFood,
        parseFloat(foodPortionMult) || 1,
        calNum,
        protNum,
        activeTarget,
        profile.dayTypes.wknd.kcal,
      )
    : null;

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

  async function handleFoodSearch() {
    if (!foodQuery.trim()) {
      onNotify('Type a food name or barcode first');
      return;
    }
    setFoodSearching(true);
    const matches = await searchFoodDatabase(foodQuery);
    setFoodSearching(false);
    if (matches.length === 0) {
      setFoodResults([]);
      onNotify(`No match found for "${foodQuery.trim()}" — try a brand name or barcode`);
      return;
    }
    setFoodResults(matches);
    setSelectedFoodIdx(0);
    setFoodPortionMult('1');
  }

  function handleAddAdvisedFood() {
    if (!selectedFood || !foodEval) return;
    setCalories(String(Math.round(calNum + foodEval.scaledKcal)));
    setProtein(String(Math.round(protNum + foodEval.scaledP)));
    setCarbs(String(Math.round(carbsNum + foodEval.scaledC)));
    setFat(String(Math.round(fatNum + foodEval.scaledF)));
    onNotify(`Added ${selectedFood.name.split('(')[0].trim()} to Today's Nutrition ✓`);
  }

  function handleParseHevy() {
    const parsed = parseHevyWorkoutText(hevyRawText);
    if (parsed.length === 0) {
      onNotify("Couldn't detect sets — paste Hevy's 'Set 1: 20 kg x 7' workout text");
      return;
    }
    setExercises(parsed.map((p) => ({ id: makeRowId(), ...p })));
    setHevyRawText('');
    setHevyOpen(false);
    onNotify(`Parsed ${parsed.length} exercise${parsed.length > 1 ? 's' : ''} from Hevy ✓`);
  }

  function handleLoadAnteriorTemplate() {
    setExercises(HEVY_ANTERIOR_TEMPLATE.map((item) => ({ id: makeRowId(), ...item })));
    onNotify('Loaded your 8 Anterior exercises ✓');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanExercises =
      session === 'Rest Day'
        ? []
        : exercises
            .map((r) => ({
              name: r.name.trim(),
              weight: r.weight,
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
  }

  const isToday = selectedDate === todayLocalISO();

  return (
    <motion.form
      onSubmit={handleSubmit}
      noValidate
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.055 } } }}
      className="space-y-4"
    >
      {/* ====================================================================
          1. QUICK CHECK-IN
          ==================================================================== */}
      <motion.section variants={CARD_VARIANTS} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold"
              style={{ backgroundColor: 'var(--pill)', color: 'var(--text)' }}
            >
              1
            </span>
            <div>
              <h2 className="text-base font-bold tracking-tight">Quick Check-In</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {formatFriendlyDate(selectedDate)}
              </p>
            </div>
          </div>

          <span
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={
              existingLog
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : {
                    backgroundColor: 'var(--pill)',
                    color: 'var(--muted)',
                    border: '1px solid var(--border)',
                  }
            }
          >
            {existingLog ? '✓ Saved Log Loaded' : 'New Daily Entry'}
          </span>
        </div>

        {/* Date Stepper + Morning Weight */}
        <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <label htmlFor="logDateInput">Date</label>
              {!isToday && (
                <button
                  type="button"
                  onClick={() => onChangeDate(todayLocalISO())}
                  className="cursor-pointer font-bold hover:underline"
                  style={{ color: 'var(--emerald-text)' }}
                >
                  Jump to Today
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
                aria-label="Previous day"
                className="surface-inset flex h-[46px] w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors hover:opacity-85"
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
              />
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
                aria-label="Next day"
                className="surface-inset flex h-[46px] w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors hover:opacity-85"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <label htmlFor="morningWeightInput">Morning Weight (Empty Stomach)</label>
              <span className="tabular-nums text-[11px]" style={{ color: mwDelta !== null && mwDelta <= 0 ? 'var(--emerald-text)' : 'var(--muted)' }}>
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
                className="metricia-input tabular-nums pr-12"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                kg
              </span>
            </div>
          </div>
        </div>

        {/* Day-Type Selector Cards with Shared Layout Ring */}
        <div className="mb-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            <span>Day Type</span>
            <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
              Auto-adjusts calorie & macro targets
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {(['mwf', 'tthu', 'wknd'] as DayTypeId[]).map((dtId) => {
              const dt = profile.dayTypes[dtId];
              const active = dayType === dtId;
              return (
                <motion.button
                  key={dtId}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => handleSelectDayType(dtId)}
                  className="relative flex cursor-pointer flex-col items-start rounded-xl p-3.5 text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--emerald-soft)' : 'var(--pill)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="metricia-daytype-outline"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="pointer-events-none absolute inset-0 rounded-xl"
                      style={{ border: '1.5px solid var(--emerald)' }}
                    />
                  )}
                  <span
                    className="text-xs font-bold sm:text-[13px]"
                    style={{ color: active ? 'var(--emerald-text)' : 'var(--text)' }}
                  >
                    {dt.label}
                  </span>
                  <span className="tabular-nums mt-0.5 text-[11.5px] font-medium" style={{ color: 'var(--muted)' }}>
                    {dt.kcal.toLocaleString()} kcal · {dt.protein}P / {dt.carbs}C / {dt.fat}F
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Sleep & Energy Sliders */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="surface-inset flex flex-col gap-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <label htmlFor="sleepRange" style={{ color: 'var(--text-secondary)' }}>
                Hours Slept
              </label>
              <span
                className="tabular-nums rounded-full px-2.5 py-0.5 text-xs font-bold"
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
          </div>

          <div className="surface-inset flex flex-col gap-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <label htmlFor="energyRange" style={{ color: 'var(--text-secondary)' }}>
                Energy Level
              </label>
              <span
                className="tabular-nums rounded-full px-2.5 py-0.5 text-xs font-bold"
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
          </div>
        </div>
      </motion.section>

      {/* ====================================================================
          2. NUTRITION + CRONOMETER CSV + "CAN I EAT THIS?" ADVISOR
          ==================================================================== */}
      <motion.section variants={CARD_VARIANTS} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold"
              style={{ backgroundColor: 'var(--pill)', color: 'var(--text)' }}
            >
              2
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold tracking-tight">
                <span>Nutrition</span>
                <Utensils className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
              </h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Live macro budget matched to {activeTarget.shortLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              title="Import Cronometer Daily Nutrition or Servings CSV"
              className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--pill)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border)',
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Cronometer CSV</span>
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

            <button
              type="button"
              onClick={() => setAdvisorOpen((v) => !v)}
              className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
              style={
                advisorOpen
                  ? {
                      backgroundColor: 'var(--sky-soft)',
                      color: 'var(--sky)',
                      border: '1px solid var(--sky-border)',
                    }
                  : {
                      backgroundColor: 'var(--pill)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border)',
                    }
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Can I Eat This?</span>
            </button>
          </div>
        </div>

        {/* Primary Calorie & Protein Live Progress Cards */}
        <div className="mb-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="surface-inset flex flex-col gap-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <label htmlFor="caloriesField" className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <Flame className="h-3.5 w-3.5" style={{ color: calBarColor }} />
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
                className="metricia-input tabular-nums pr-14"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                kcal
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
              <motion.div
                initial={false}
                animate={{ width: `${calFillPct}%` }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                className="h-full rounded-full"
                style={{ backgroundColor: calBarColor }}
              />
            </div>
            <div className="tabular-nums flex items-center justify-between text-[11.5px] font-medium" style={{ color: 'var(--muted)' }}>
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

          <div className="surface-inset flex flex-col gap-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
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
                className="metricia-input tabular-nums pr-10"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                g
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
              <motion.div
                initial={false}
                animate={{ width: `${protFillPct}%` }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                className="h-full rounded-full"
                style={{ backgroundColor: protHit ? 'var(--emerald)' : 'var(--sky-line)' }}
              />
            </div>
            <div className="tabular-nums flex items-center justify-between text-[11.5px] font-medium" style={{ color: 'var(--muted)' }}>
              <span style={{ color: protHit ? 'var(--emerald-text)' : 'var(--muted)' }}>
                {protHit ? `Target hit (+${protNum - protTarget}g)` : `${protTarget - protNum}g left to hit ${protTarget}g`}
              </span>
              <span>{protPct}%</span>
            </div>
          </div>
        </div>

        {/* Carbs & Fat */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <label htmlFor="carbsField">Carbs</label>
              <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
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
                className="metricia-input tabular-nums pr-10"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                g
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <label htmlFor="fatField">Fat</label>
              <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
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
                className="metricia-input tabular-nums pr-10"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                g
              </span>
            </div>
          </div>
        </div>

        {/* Collapsible "Can I Eat This?" Smart Food Advisor */}
        <AnimatePresence initial={false}>
          {advisorOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="surface-inset mt-4 space-y-3 rounded-2xl p-4" style={{ borderColor: 'var(--sky-border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text)' }}>
                      &ldquo;Can I Eat This?&rdquo; Smart Budget Check
                    </h3>
                    <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
                      Queries Open Food Facts + Philippine staples against your remaining calories &amp; protein (0 AI tokens)
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={foodQuery}
                    onChange={(e) => setFoodQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleFoodSearch();
                      }
                    }}
                    placeholder='Ask "Can I eat this Doritos?", "SkyFlakes", "Chickenjoy", or barcode...'
                    className="metricia-input text-sm"
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => void handleFoodSearch()}
                    disabled={foodSearching}
                    className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--sky-soft)',
                      color: 'var(--sky)',
                      border: '1px solid var(--sky-border)',
                    }}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{foodSearching ? 'Checking...' : 'Check'}</span>
                  </motion.button>
                </div>

                {foodResults.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {foodResults.map((item, idx) => {
                      const active = idx === selectedFoodIdx;
                      const short = item.name.length > 34 ? `${item.name.slice(0, 32)}…` : item.name;
                      return (
                        <button
                          key={`${item.name}_${idx}`}
                          type="button"
                          onClick={() => setSelectedFoodIdx(idx)}
                          className="cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--sky-soft)',
                                  color: 'var(--sky)',
                                  border: '1px solid var(--sky-border)',
                                }
                              : {
                                  backgroundColor: 'var(--card)',
                                  color: 'var(--text-secondary)',
                                  border: '1px solid var(--border)',
                                }
                          }
                        >
                          {short} ({item.kcal} kcal)
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedFood && foodEval && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="surface-card space-y-2.5 rounded-xl p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                          {selectedFood.name}
                        </div>
                        <div className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
                          {selectedFood.serving} × {foodPortionMult || 1} →{' '}
                          <strong style={{ color: 'var(--text)' }}>{foodEval.scaledKcal} kcal</strong> · {foodEval.scaledP}g P /{' '}
                          {foodEval.scaledC}g C / {foodEval.scaledF}g F
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                          Portion ×
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          max="10"
                          value={foodPortionMult}
                          onChange={(e) => setFoodPortionMult(e.target.value)}
                          className="metricia-input tabular-nums text-center text-xs"
                          style={{ width: '68px', minHeight: '34px', padding: '4px 8px' }}
                        />
                        <span
                          className="rounded-full px-2.5 py-1 text-xs font-bold"
                          style={
                            foodEval.tone === 'green'
                              ? {
                                  backgroundColor: 'var(--emerald-soft)',
                                  color: 'var(--emerald-text)',
                                  border: '1px solid var(--emerald-border)',
                                }
                              : foodEval.tone === 'amber'
                                ? {
                                    backgroundColor: 'var(--amber-soft)',
                                    color: 'var(--amber)',
                                    border: '1px solid var(--amber-border)',
                                  }
                                : {
                                    backgroundColor: 'var(--coral-soft)',
                                    color: 'var(--coral)',
                                    border: '1px solid var(--coral-border)',
                                  }
                          }
                        >
                          {foodEval.verdictLabel}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text)' }}>{foodEval.headline}</strong> {foodEval.detail}
                    </p>

                    <div className="flex justify-end">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={handleAddAdvisedFood}
                        className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          color: 'var(--emerald-text)',
                          border: '1px solid var(--emerald-border)',
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add to Today&apos;s Nutrition</span>
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* ====================================================================
          3. LIFTING (ANTERIOR/POSTERIOR OR ARNOLD SPLIT + HEVY PASTE)
          ==================================================================== */}
      <motion.section variants={CARD_VARIANTS} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold"
              style={{ backgroundColor: 'var(--pill)', color: 'var(--text)' }}
            >
              3
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold tracking-tight">
                <span>Lifting</span>
                <Dumbbell className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
              </h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Switch split anytime — preference persists automatically
              </p>
            </div>
          </div>

          {/* Segmented Split Toggle with Shared Layout Glider */}
          <div className="surface-inset inline-flex rounded-xl p-1">
            {(['ant_post', 'arnold'] as SplitProgramId[]).map((progId) => {
              const active = splitProgram === progId;
              return (
                <button
                  key={progId}
                  type="button"
                  onClick={() => handleSelectSplitProgram(progId)}
                  className="relative cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors"
                  style={{ color: active ? 'var(--sky)' : 'var(--muted)' }}
                >
                  {active && (
                    <motion.div
                      layoutId="metricia-split-seg"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute inset-0 rounded-lg"
                      style={{
                        backgroundColor: 'var(--sky-soft)',
                        border: '1px solid var(--sky-border)',
                      }}
                    />
                  )}
                  <span className="relative z-10">{SPLIT_PROGRAMS[progId].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Session Pills */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Session
          </span>
          <div className="flex flex-wrap gap-2">
            {splitConfig.sessions.map((sess) => {
              const active = session === sess;
              return (
                  <button
                    key={sess}
                    type="button"
                    onClick={() => handleSelectSession(sess)}
                    className="relative cursor-pointer whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition-colors sm:text-[13px]"
                  style={{
                    backgroundColor: active ? 'transparent' : 'var(--pill)',
                    color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                    border: active ? '1px solid transparent' : '1px solid var(--border)',
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="metricia-session-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-xl"
                      style={{
                        backgroundColor: 'var(--emerald-soft)',
                        border: '1px solid var(--emerald-border)',
                      }}
                    />
                  )}
                  <span className="relative z-10">{sess.replace('/', ' / ')}</span>
                </button>
              );
            })}
          </div>
        </div>

        {session === 'Rest Day' ? (
          <div
            className="surface-inset mt-4 rounded-xl px-4 py-3 text-xs"
            style={{ borderStyle: 'dashed', color: 'var(--muted)' }}
          >
            Active recovery / non-lifting day selected. Tap a session above anytime to log working sets.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <datalist id={datalistId}>
              {splitConfig.suggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            {/* Animated Exercise Rows */}
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {exercises.map((row, index) => (
                  <motion.div
                    key={row.id}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="grid grid-cols-12 items-center gap-2"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <input
                        type="text"
                        list={datalistId}
                        value={row.name}
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, name: e.target.value } : item)),
                          )
                        }
                        placeholder={`Exercise ${index + 1} (e.g., Bench Press (Dumbbell))`}
                        className="metricia-input text-sm"
                      />
                    </div>
                    <div className="relative col-span-5 flex items-center sm:col-span-3">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="600"
                        value={row.weight}
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((item) =>
                              item.id === row.id
                                ? { ...item, weight: e.target.value === '' ? '' : Number(e.target.value) }
                                : item,
                            ),
                          )
                        }
                        placeholder="0"
                        className="metricia-input tabular-nums pr-10 text-sm"
                      />
                      <span className="pointer-events-none absolute right-3 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                        kg
                      </span>
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <input
                        type="text"
                        value={row.reps}
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((item) => (item.id === row.id ? { ...item, reps: e.target.value } : item)),
                          )
                        }
                        placeholder="Reps (e.g. 7, 7, 6)"
                        className="metricia-input tabular-nums text-sm"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => setExercises((prev) => prev.filter((item) => item.id !== row.id))}
                        aria-label="Remove exercise"
                        className="flex h-[46px] w-10 cursor-pointer items-center justify-center rounded-xl transition-colors"
                        style={{
                          backgroundColor: 'var(--pill)',
                          color: 'var(--muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Action Buttons: + Add Exercise | Paste from Hevy | Load Anterior Routine */}
            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setExercises((prev) => [...prev, { id: makeRowId(), name: '', weight: '', reps: '' }])}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors"
                style={{
                  backgroundColor: 'var(--pill)',
                  color: 'var(--text)',
                  border: '1px dashed var(--border-strong)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Exercise</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setHevyOpen((v) => !v)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors"
                style={
                  hevyOpen
                    ? {
                        backgroundColor: 'var(--sky-soft)',
                        color: 'var(--sky)',
                        border: '1px solid var(--sky-border)',
                      }
                    : {
                        backgroundColor: 'var(--pill)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border)',
                      }
                }
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>Paste from Hevy</span>
              </motion.button>

              {session === 'Anterior' && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={handleLoadAnteriorTemplate}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors"
                  style={{
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Load My Anterior Routine</span>
                </motion.button>
              )}
            </div>

            {/* Collapsible Hevy Paste Drawer */}
            <AnimatePresence initial={false}>
              {hevyOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="surface-inset space-y-2.5 rounded-2xl p-4">
                    <div>
                      <h3 className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                        Paste Completed Hevy Workout Summary
                      </h3>
                      <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
                        Skips warm-up sets, converts lbs → kg automatically, and condenses working sets into clean rows
                      </p>
                    </div>
                    <textarea
                      value={hevyRawText}
                      onChange={(e) => setHevyRawText(e.target.value)}
                      placeholder={`Bench Press (Dumbbell)\nSet 1: 20 kg x 7\nSet 2: 20 kg x 7\nSet 3: 20 kg x 6`}
                      className="metricia-input font-mono-num text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setHevyOpen(false)}
                        className="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--pill)', color: 'var(--muted)' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleParseHevy}
                        className="cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          color: 'var(--emerald-text)',
                          border: '1px solid var(--emerald-border)',
                        }}
                      >
                        Parse into Exercises
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Performance Feel Pills */}
            <div className="space-y-1.5 pt-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Performance Feel
              </span>
              <div className="flex flex-wrap gap-2">
                {(['Strong', 'Normal', 'Fatigued'] as const).map((f) => {
                  const active = feel === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFeel(f)}
                      className="relative cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: active ? 'transparent' : 'var(--pill)',
                        color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                        border: active ? '1px solid transparent' : '1px solid var(--border)',
                      }}
                    >
                      {active && (
                        <motion.div
                          layoutId="metricia-feel-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                          className="absolute inset-0 rounded-xl"
                          style={{
                            backgroundColor: 'var(--emerald-soft)',
                            border: '1px solid var(--emerald-border)',
                          }}
                        />
                      )}
                      <span className="relative z-10">
                        {f === 'Strong' ? '💪 Strong' : f === 'Normal' ? '⚡ Normal' : '😮‍💨 Fatigued'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </motion.section>

      {/* ====================================================================
          4. CARDIO (AIR WALKER & AMAZFIT BIP 6 STATS)
          ==================================================================== */}
      <motion.section variants={CARD_VARIANTS} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold"
              style={{ backgroundColor: 'var(--pill)', color: 'var(--text)' }}
            >
              4
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold tracking-tight">
                <span>Cardio (Air Walker &amp; Amazfit Bip 6)</span>
                <HeartPulse className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
              </h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                30–45 min Zone 2 ({profile.zone2Min}–{profile.zone2Max} BPM) · Finish 1.5–2 hrs before bed
              </p>
            </div>
          </div>

          {/* Live Zone 2 Auto-Tag */}
          <span
            className="tabular-nums flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
            style={
              cardioMode === 'Rest' || avgHrNum === null
                ? { backgroundColor: 'var(--pill)', color: 'var(--muted)', border: '1px solid var(--border)' }
                : isZone2
                  ? {
                      backgroundColor: 'var(--emerald-soft)',
                      color: 'var(--emerald-text)',
                      border: '1px solid var(--emerald-border)',
                    }
                  : avgHrNum < profile.zone2Min
                    ? {
                        backgroundColor: 'var(--sky-soft)',
                        color: 'var(--sky)',
                        border: '1px solid var(--sky-border)',
                      }
                    : {
                        backgroundColor: 'var(--amber-soft)',
                        color: 'var(--amber)',
                        border: '1px solid var(--amber-border)',
                      }
            }
          >
            <Activity className="h-3.5 w-3.5" />
            <span>
              {cardioMode === 'Rest'
                ? 'Cardio Rest'
                : avgHrNum === null
                  ? `Zone 2: ${profile.zone2Min}–${profile.zone2Max} BPM`
                  : isZone2
                    ? `✓ Zone 2 Locked (${avgHrNum} BPM)`
                    : avgHrNum < profile.zone2Min
                      ? `Below Zone 2 (${avgHrNum} BPM)`
                      : `Above Zone 2 (${avgHrNum} BPM)`}
            </span>
          </span>
        </div>

        {/* Mode Toggle: Air Walker | Rest */}
        <div className="mb-4 space-y-1.5">
          <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Mode
          </span>
          <div className="flex flex-wrap gap-2">
            {(['Air Walker', 'Rest'] as CardioMode[]).map((mode) => {
              const active = cardioMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCardioMode(mode)}
                  className="relative cursor-pointer whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition-colors sm:text-[13px]"
                  style={{
                    backgroundColor: active ? 'transparent' : 'var(--pill)',
                    color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                    border: active ? '1px solid transparent' : '1px solid var(--border)',
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId="metricia-cardio-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute inset-0 rounded-xl"
                      style={{
                        backgroundColor: 'var(--emerald-soft)',
                        border: '1px solid var(--emerald-border)',
                      }}
                    />
                  )}
                  <span className="relative z-10">{mode === 'Air Walker' ? '🏃 Air Walker' : '🛋️ Rest'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="mb-3.5 grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-4"
          style={{ opacity: cardioMode === 'Rest' ? 0.45 : 1 }}
        >
          <div className="space-y-1.5">
            <label htmlFor="cardioDurField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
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
              />
              <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                min
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cardioTimeField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Time Finished
            </label>
            <input
              id="cardioTimeField"
              type="time"
              value={cardioTimeFinished}
              onChange={(e) => setCardioTimeFinished(e.target.value)}
              className="metricia-input tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="avgHrField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Avg HR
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
              />
              <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                BPM
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="maxHrField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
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
              />
              <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                BPM
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="watchKcalField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Watch Displayed Burn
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
                className="metricia-input tabular-nums pr-13"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                kcal
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stepsField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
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
                className="metricia-input tabular-nums pr-14"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                steps
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Prominent Save CTA */}
      <motion.button
        variants={CARD_VARIANTS}
        type="submit"
        whileHover={{ y: -1, filter: 'brightness(1.05)' }}
        whileTap={{ scale: 0.988 }}
        className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl py-4 text-base font-extrabold tracking-tight shadow-lg"
        style={{
          backgroundColor: 'var(--emerald)',
          color: '#05150c',
          boxShadow: '0 10px 28px -6px rgba(16, 185, 129, 0.42)',
        }}
      >
        <Save className="h-5 w-5" />
        <span>Save Today&apos;s Log</span>
      </motion.button>
    </motion.form>
  );
}
