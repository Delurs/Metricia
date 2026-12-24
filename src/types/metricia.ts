export type ThemeMode = 'dark' | 'light';

export type TabId = 'today' | 'progress' | 'history' | 'advisor';

export type DayTypeId = 'mwf' | 'tthu' | 'wknd';

export type SplitProgramId = 'ant_post' | 'arnold';

export type PerformanceFeel = 'Strong' | 'Normal' | 'Fatigued' | 'Rest';

export type CardioMode = 'Air Walker' | 'Rest';

export interface DayTypeTarget {
  id: DayTypeId;
  label: string;
  shortLabel: string;
  subtitle: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface UserProfile {
  startWeight: number;
  currentWeight: number;
  heightCm: number;
  age: number;
  goal: string;
  splitProgram: SplitProgramId;
  zone2Min: number;
  zone2Max: number;
  dayTypes: Record<DayTypeId, DayTypeTarget>;
}

export type WeightUnit = 'kg' | 'lbs';

export interface ExerciseEntry {
  name: string;
  weight: string | number;
  weightUnit?: WeightUnit;
  reps: string;
}

export interface ExerciseRow extends ExerciseEntry {
  id: string;
}

export interface SupplementLog {
  creatineGrams: number; // e.g. 5g Pure Form Creatine Monohydrate (0 kcal)
  fishOilSoftgels: number; // Kirkland 1000mg softgels (300mg Omega-3, 10 kcal, 1g fat each)
}

export interface StreakInfo {
  count: number;
  inactiveDays: number; // Completed unlogged calendar days since latest log (0 if logged today or yesterday)
  graceDaysRemaining: number; // 2 -> 1 -> 0 before 3 consecutive inactive days resets streak
  state: 'empty' | 'logged_today' | 'active' | 'saver_day1' | 'saver_last_day' | 'broken';
  previousStreakBeforeBreak: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  dayType: DayTypeId;
  targetKcal: number;
  targetProtein: number;
  morningWeight: number | null;
  sleepHours: number;
  energyLevel: number;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  supplements?: SupplementLog;
  splitProgram: SplitProgramId;
  session: string;
  exercises: ExerciseEntry[];
  feel: PerformanceFeel;
  cardioMode: CardioMode;
  cardioDuration: number | null;
  cardioTimeFinished: string;
  cardioAvgHr: number | null;
  cardioMaxHr: number | null;
  inZone2: boolean | null;
  watchKcal: number | null;
  dailySteps: number | null;
  updatedAt: string;
}

export interface WaistCheckIn {
  date: string;
  waistCm: number;
  photosTaken: boolean;
}

export interface PersistedData {
  logs: Record<string, DailyLog>;
  checkins: WaistCheckIn[];
}

export interface FoodItem {
  name: string;
  serving: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  source?: 'local' | 'off' | 'ai' | 'custom';
  aliases?: string[];
  note?: string;
}

export interface WeightSeriesPoint {
  date: string;
  weight: number;
  rollingAvg: number;
  calories: number | null;
  session: string;
}

export interface WoWTrendSummary {
  status: 'baseline' | 'week1' | 'optimal' | 'fast' | 'plateau' | 'surplus';
  badgeLabel: string;
  tone: 'neutral' | 'blue' | 'green' | 'amber' | 'coral';
  currWeightAvg: number | null;
  prevWeightAvg: number | null;
  weeklyDeltaKg: number | null;
  currCaloriesAvg: number | null;
  currProteinAvg: number | null;
  advice: string;
}
