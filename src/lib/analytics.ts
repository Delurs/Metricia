import { parseLocalISO, todayLocalISO } from './dates';
import type { DailyLog, UserProfile, WeightSeriesPoint, WoWTrendSummary } from '../types/metricia';

export function getSortedLogsAsc(logsMap: Record<string, DailyLog>): DailyLog[] {
  return Object.values(logsMap).sort((a, b) => a.date.localeCompare(b.date));
}

export function getLatestLoggedWeight(logsMap: Record<string, DailyLog>): number | null {
  const asc = getSortedLogsAsc(logsMap);
  for (let i = asc.length - 1; i >= 0; i--) {
    const w = asc[i].morningWeight;
    if (typeof w === 'number' && !Number.isNaN(w)) return w;
  }
  return null;
}

export function computeStreak(logsMap: Record<string, DailyLog>): number {
  const datesSet = new Set(Object.keys(logsMap));
  if (datesSet.size === 0) return 0;

  const cursor = parseLocalISO(todayLocalISO());
  const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (!datesSet.has(toISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!datesSet.has(toISO(cursor))) return 0;
  }

  let streak = 0;
  while (datesSet.has(toISO(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeWeightSeries(logsAsc: DailyLog[]): WeightSeriesPoint[] {
  const weighIns = logsAsc.filter(
    (l): l is DailyLog & { morningWeight: number } =>
      typeof l.morningWeight === 'number' && !Number.isNaN(l.morningWeight),
  );

  const sevenDaysMs = 6 * 24 * 60 * 60 * 1000;
  return weighIns.map((item) => {
    const itemTime = parseLocalISO(item.date).getTime();
    const windowItems = weighIns.filter((w) => {
      const t = parseLocalISO(w.date).getTime();
      return t <= itemTime && t >= itemTime - sevenDaysMs;
    });
    const avg = windowItems.reduce((sum, w) => sum + w.morningWeight, 0) / windowItems.length;
    return {
      date: item.date,
      weight: item.morningWeight,
      rollingAvg: Number(avg.toFixed(2)),
      calories: item.calories,
      session: item.session,
    };
  });
}

export function computeWoWTrend(logsAsc: DailyLog[], _profile: UserProfile): WoWTrendSummary {
  if (logsAsc.length === 0) {
    return {
      status: 'baseline',
      badgeLabel: 'Building Baseline',
      tone: 'neutral',
      currWeightAvg: null,
      prevWeightAvg: null,
      weeklyDeltaKg: null,
      currCaloriesAvg: null,
      currProteinAvg: null,
      advice:
        'Log 7–14 days of morning weigh-ins and daily macros to unlock automatic week-over-week fat-loss pace calibration.',
    };
  }

  const anchorTime = parseLocalISO(logsAsc[logsAsc.length - 1].date).getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  const currWindow = logsAsc.filter((l) => {
    const diff = Math.round((anchorTime - parseLocalISO(l.date).getTime()) / dayMs);
    return diff >= 0 && diff <= 6;
  });

  const prevWindow = logsAsc.filter((l) => {
    const diff = Math.round((anchorTime - parseLocalISO(l.date).getTime()) / dayMs);
    return diff >= 7 && diff <= 13;
  });

  const avgOf = (arr: DailyLog[], key: 'morningWeight' | 'calories' | 'protein'): number | null => {
    const vals = arr
      .map((x) => x[key])
      .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v) && v > 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  const currW = avgOf(currWindow, 'morningWeight');
  const prevW = avgOf(prevWindow, 'morningWeight');
  const currCal = avgOf(currWindow, 'calories');
  const currProt = avgOf(currWindow, 'protein');

  if (currW === null || prevW === null) {
    return {
      status: 'week1',
      badgeLabel: 'Week 1 Baseline',
      tone: 'blue',
      currWeightAvg: currW,
      prevWeightAvg: prevW,
      weeklyDeltaKg: null,
      currCaloriesAvg: currCal,
      currProteinAvg: currProt,
      advice:
        'Week 1 baseline active. Once weigh-ins span two consecutive 7-day windows, Metricia will display your exact weekly rate of change and deficit advice.',
    };
  }

  const delta = currW - prevW;

  if (delta <= -0.2 && delta >= -0.75) {
    return {
      status: 'optimal',
      badgeLabel: 'Optimal Fat-Loss Pace',
      tone: 'green',
      currWeightAvg: currW,
      prevWeightAvg: prevW,
      weeklyDeltaKg: delta,
      currCaloriesAvg: currCal,
      currProteinAvg: currProt,
      advice: `Spot-on pace (${delta.toFixed(2)} kg/wk). You're losing inside the ideal 0.25–0.70 kg/week muscle-preserving sweet spot. Keep current Day-Type calorie targets unchanged.`,
    };
  }

  if (delta < -0.75) {
    return {
      status: 'fast',
      badgeLabel: 'Fast Drop — Watch Strength',
      tone: 'amber',
      currWeightAvg: currW,
      prevWeightAvg: prevW,
      weeklyDeltaKg: delta,
      currCaloriesAvg: currCal,
      currProteinAvg: currProt,
      advice: `Dropping fast (${delta.toFixed(2)} kg/wk). Normal in week 1–2 from glycogen/water; otherwise monitor lifting performance and add +100–150 kcal carbs on lifting days if fatigued.`,
    };
  }

  if (delta > -0.2 && delta <= 0.15) {
    const sign = delta > 0 ? '+' : '';
    return {
      status: 'plateau',
      badgeLabel: 'Holding Steady / Plateau Check',
      tone: 'amber',
      currWeightAvg: currW,
      prevWeightAvg: prevW,
      weeklyDeltaKg: delta,
      currCaloriesAvg: currCal,
      currProteinAvg: currProt,
      advice: `Scale held nearly flat (${sign}${delta.toFixed(2)} kg/wk). Cross-check your bi-weekly navel waist cm — if both weight and waist stay flat for 2–3 weeks, trim ~100 kcal on Mon/Wed/Fri.`,
    };
  }

  return {
    status: 'surplus',
    badgeLabel: 'Upward Trend',
    tone: 'coral',
    currWeightAvg: currW,
    prevWeightAvg: prevW,
    weeklyDeltaKg: delta,
    currCaloriesAvg: currCal,
    currProteinAvg: currProt,
    advice: `7-day average ticked up (+${delta.toFixed(2)} kg/wk). Could be temporary sodium/carb water retention, or hidden cooking oils and weekend portions — audit your Cronometer logs.`,
  };
}
