import type { SplitProgramId, UserProfile } from '../types/metricia';
export { LOCAL_FOOD_DATABASE } from './foods';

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
  { id: SplitProgramId; label: string; sessions: string[]; suggestions: string[] }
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
