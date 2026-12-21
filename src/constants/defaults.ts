import type { FoodItem, SplitProgramId, UserProfile } from '../types/metricia';

export function createDefaultProfile(): UserProfile {
  return {
    startWeight: 70.0,
    currentWeight: 70.0,
    heightCm: 167,
    age: 22,
    goal: 'Lose belly fat steadily while preserving muscle & lifting performance.',
    splitProgram: 'ant_post',
    zone2Min: 118,
    zone2Max: 138,
    dayTypes: {
      mwf: {
        id: 'mwf',
        label: 'Mon/Wed/Fri Onsite',
        shortLabel: 'Mon / Wed / Fri',
        subtitle: 'Onsite OJT — No Lifting',
        kcal: 1600,
        protein: 145,
        carbs: 150,
        fat: 47,
      },
      tthu: {
        id: 'tthu',
        label: 'Tue/Thu WFH + Lift',
        shortLabel: 'Tue / Thu',
        subtitle: 'WFH OJT + Lifting',
        kcal: 1750,
        protein: 145,
        carbs: 185,
        fat: 48,
      },
      wknd: {
        id: 'wknd',
        label: 'Sat/Sun Weekend + Lift',
        shortLabel: 'Sat / Sun',
        subtitle: 'Weekend Lifting + Family Meals',
        kcal: 1950,
        protein: 145,
        carbs: 220,
        fat: 54,
      },
    },
  };
}

export const SPLIT_PROGRAMS: Record<
  SplitProgramId,
  {
    id: SplitProgramId;
    label: string;
    sessions: string[];
    suggestions: string[];
  }
> = {
  ant_post: {
    id: 'ant_post',
    label: 'Anterior / Posterior',
    sessions: ['Rest Day', 'Anterior', 'Posterior'],
    suggestions: [
      'Bench Press (Dumbbell)',
      'Incline Bench Press (Dumbbell)',
      'Shoulder Press (Dumbbell)',
      'Lateral Raise (Dumbbell)',
      'Bulgarian Split Squat (Dumbbell)',
      'Hanging Knee Raise',
      'Triceps Pushdown',
      'Bench Dip',
      'Romanian Deadlift (RDL)',
      'Lat Pulldown',
      'Chest-Supported Row',
      'Seated / Lying Leg Curl',
      'Rear Delt Cable Fly',
      'EZ-Bar / Dumbbell Curl',
      'Standing Calf Raise',
    ],
  },
  arnold: {
    id: 'arnold',
    label: 'Arnold Split',
    sessions: ['Rest Day', 'Chest/Back', 'Shoulders/Arms', 'Legs'],
    suggestions: [
      'Bench Press (Dumbbell)',
      'Incline Bench Press (Dumbbell)',
      'Lat Pulldown',
      'Chest-Supported Row',
      'Cable Fly',
      'Shoulder Press (Dumbbell)',
      'Lateral Raise (Dumbbell)',
      'Rear Delt Fly',
      'EZ-Bar / Incline DB Curl',
      'Triceps Pushdown',
      'Bench Dip',
      'Squat / Hack Squat',
      'Bulgarian Split Squat (Dumbbell)',
      'Romanian Deadlift (RDL)',
      'Seated Leg Curl',
      'Standing Calf Raise',
    ],
  },
};

// Exact Hevy Anterior template from https://hevy.com/routine/jpmQxsvu4FJ
export const HEVY_ANTERIOR_TEMPLATE: Array<{ name: string; weight: number | ''; reps: string }> = [
  { name: 'Bench Press (Dumbbell)', weight: '', reps: '3x6-7' },
  { name: 'Incline Bench Press (Dumbbell)', weight: '', reps: '3x8-9' },
  { name: 'Shoulder Press (Dumbbell)', weight: '', reps: '3x6' },
  { name: 'Lateral Raise (Dumbbell)', weight: '', reps: '3x10' },
  { name: 'Bulgarian Split Squat (Dumbbell)', weight: '', reps: '3x7' },
  { name: 'Hanging Knee Raise', weight: '', reps: '3x10' },
  { name: 'Triceps Pushdown', weight: '', reps: '3x6' },
  { name: 'Bench Dip', weight: '', reps: '3x6-10' },
];

export const LOCAL_FOOD_DATABASE: FoodItem[] = [
  { name: 'Doritos Nacho Cheese (1 serving / 28g)', serving: '28g (~12 chips)', kcal: 150, p: 2, c: 18, f: 8, source: 'local' },
  { name: 'SkyFlakes Crackers (1 single pack / 25g)', serving: '1 pack (25g)', kcal: 120, p: 2, c: 17, f: 5, source: 'local' },
  { name: 'White Rice, Cooked (1 cup / 1 fist)', serving: '1 cup (158g)', kcal: 205, p: 4.3, c: 45, f: 0.4, source: 'local' },
  { name: 'Chicken Adobo (1 cup w/ light sauce)', serving: '1 serving (~180g)', kcal: 320, p: 28, c: 6, f: 20, source: 'local' },
  { name: 'Pork Adobo (1 serving)', serving: '1 serving (~170g)', kcal: 410, p: 24, c: 5, f: 32, source: 'local' },
  { name: 'Pork Sinigang (1 bowl w/ veggies)', serving: '1 bowl (~300g)', kcal: 290, p: 22, c: 12, f: 18, source: 'local' },
  { name: 'Chicken Breast, Grilled / Boiled (150g cooked)', serving: '150g cooked', kcal: 248, p: 46, c: 0, f: 5.4, source: 'local' },
  { name: 'Century Tuna Flakes in Water (1 can drained)', serving: '1 can (155g)', kcal: 110, p: 24, c: 1, f: 1, source: 'local' },
  { name: 'Century Tuna Flakes in Vegetable Oil (1 can)', serving: '1 can (180g)', kcal: 270, p: 22, c: 3, f: 19, source: 'local' },
  { name: 'Jollibee Chickenjoy (1 pc Breast/Wing, no rice)', serving: '1 piece', kcal: 320, p: 23, c: 14, f: 19, source: 'local' },
  { name: 'Jollibee Jolly Spaghetti (1 solo plate)', serving: '1 solo order', kcal: 500, p: 16, c: 76, f: 14, source: 'local' },
  { name: 'Whole Egg, Boiled / Poached (1 large)', serving: '1 large egg (50g)', kcal: 72, p: 6.3, c: 0.4, f: 4.8, source: 'local' },
  { name: 'Pandesal (2 medium pieces)', serving: '2 pcs (~70g)', kcal: 210, p: 6, c: 40, f: 3, source: 'local' },
  { name: 'Pork Sisig (1 cup / karinderya serving)', serving: '1 cup (~160g)', kcal: 480, p: 23, c: 7, f: 40, source: 'local' },
  { name: 'Whey Protein Shake (1 scoop in water)', serving: '1 scoop (~30g)', kcal: 120, p: 24, c: 3, f: 1.5, source: 'local' },
  { name: 'Piattos Cheese (1 small pack / 40g)', serving: '40g pack', kcal: 210, p: 2, c: 25, f: 11, source: 'local' },
  { name: 'Chippy BBQ (1 small pack / 27g)', serving: '27g pack', kcal: 140, p: 2, c: 18, f: 7, source: 'local' },
  { name: 'Oreo Cookies (3 cookies / 34g)', serving: '3 cookies (34g)', kcal: 160, p: 1, c: 25, f: 7, source: 'local' },
  { name: 'Instant Pancit Canton (1 regular pack)', serving: '1 pack (80g)', kcal: 370, p: 7, c: 51, f: 15, source: 'local' },
  { name: 'Banana / Lakatan (1 medium)', serving: '1 medium (118g)', kcal: 105, p: 1.3, c: 27, f: 0.4, source: 'local' },
  { name: 'Yakult Probiotic Drink (1 bottle / 80ml)', serving: '1 bottle (80ml)', kcal: 50, p: 1, c: 12, f: 0, source: 'local' },
  { name: 'Milk Tea w/ Pearls (Medium, 50% sugar)', serving: '16 oz cup', kcal: 330, p: 3, c: 62, f: 8, source: 'local' },
];
