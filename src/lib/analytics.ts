import { parseLocalISO, todayLocalISO } from './dates';
import type {
  DailyLog,
  StreakInfo,
  UserProfile,
  WeightSeriesPoint,
  WoWTrendSummary,
} from '../types/metricia';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SAVER_INACTIVE_DAYS = 2; // 1–2 missed days protected; 3 straight inactive days resets streak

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

function diffCalendarDays(earlierISO: string, laterISO: string): number {
  const t1 = parseLocalISO(earlierISO).getTime();
  const t2 = parseLocalISO(laterISO).getTime();
  return Math.round((t2 - t1) / DAY_MS);
}

/**
 * Computes logging streak with a 3-Day Streak Saver:
 * - Missing 1 or 2 consecutive days freezes the streak count and continues adding +1 when the user logs again.
 * - Being inactive for 3 consecutive calendar days straight resets the streak to 0.
 */
export function computeStreakInfo(logsMap: Record<string, DailyLog>, anchorTodayISO?: string): StreakInfo {
  const todayISO = anchorTodayISO ?? todayLocalISO();
  const validDates = Object.keys(logsMap)
    .filter((d) => d <= todayISO)
    .sort((a, b) => a.localeCompare(b));

  if (validDates.length === 0) {
    return {
      count: 0,
      inactiveDays: 0,
      graceDaysRemaining: MAX_SAVER_INACTIVE_DAYS,
      state: 'empty',
      previousStreakBeforeBreak: 0,
    };
  }

  // Walk forward through logged dates; reset chain whenever 3+ consecutive days were missed between logs
  let chainCount = 1;
  for (let i = 1; i < validDates.length; i++) {
    const gapDays = diffCalendarDays(validDates[i - 1], validDates[i]) - 1;
    if (gapDays >= 3) {
      chainCount = 1;
    } else {
      chainCount += 1;
    }
  }

  const latestDate = validDates[validDates.length - 1];
  const daysSinceLatest = diffCalendarDays(latestDate, todayISO);

  if (daysSinceLatest <= 0) {
    return {
      count: chainCount,
      inactiveDays: 0,
      graceDaysRemaining: MAX_SAVER_INACTIVE_DAYS,
      state: 'logged_today',
      previousStreakBeforeBreak: 0,
    };
  }

  // Completed unlogged calendar days strictly between latestDate and todayISO
  const missedFullDays = daysSinceLatest - 1;

  if (missedFullDays === 0) {
    // Logged yesterday, today still open
    return {
      count: chainCount,
      inactiveDays: 0,
      graceDaysRemaining: MAX_SAVER_INACTIVE_DAYS,
      state: 'active',
      previousStreakBeforeBreak: 0,
    };
  }

  if (missedFullDays === 1) {
    // Inactive 1 full day so far — Streak Saver active (1 grace day left after today)
    return {
      count: chainCount,
      inactiveDays: 1,
      graceDaysRemaining: 1,
      state: 'saver_day1',
      previousStreakBeforeBreak: 0,
    };
  }

  if (missedFullDays === 2) {
    // Inactive 2 full days so far — today is the final day before 3 straight inactive days resets streak
    return {
      count: chainCount,
      inactiveDays: 2,
      graceDaysRemaining: 0,
      state: 'saver_last_day',
      previousStreakBeforeBreak: 0,
    };
  }

  // 3+ consecutive full days inactive — streak removed
  return {
    count: 0,
    inactiveDays: missedFullDays,
    graceDaysRemaining: 0,
    state: 'broken',
    previousStreakBeforeBreak: chainCount,
  };
}

export function computeStreak(logsMap: Record<string, DailyLog>): number {
  return computeStreakInfo(logsMap).count;
}

export function computeWeightSeries(logsAsc: DailyLog[]): WeightSeriesPoint[] {
  const weighIns = logsAsc.filter(
    (l): l is DailyLog & { morningWeight: number } =>
      typeof l.morningWeight === 'number' && !Number.isNaN(l.morningWeight),
  );
  if (weighIns.length === 0) return [];

  const sevenDaysMs = 6 * DAY_MS;
  const times = weighIns.map((item) => parseLocalISO(item.date).getTime());
  const result: WeightSeriesPoint[] = new Array(weighIns.length);

  let left = 0;
  let windowSum = 0;
  for (let right = 0; right < weighIns.length; right++) {
    const item = weighIns[right];
    const cutoff = times[right] - sevenDaysMs;
    windowSum += item.morningWeight;

    while (left < right && times[left] < cutoff) {
      windowSum -= weighIns[left].morningWeight;
      left++;
    }

    const avg = windowSum / (right - left + 1);
    result[right] = {
      date: item.date,
      weight: item.morningWeight,
      rollingAvg: Number(avg.toFixed(2)),
      calories: item.calories,
      session: item.session,
    };
  }

  return result;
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
