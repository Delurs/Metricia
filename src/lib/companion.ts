import { computeStreak, computeWoWTrend } from './analytics';
import { formatShortDate, shiftDateISO, todayLocalISO } from './dates';
import type { DailyLog, TabId, UserProfile } from '../types/metricia';

export type CompanionTone = 'emerald' | 'sky' | 'amber' | 'coral';

export interface CompanionTip {
  id: string;
  tone: CompanionTone;
  tag: string;
  message: string;
}

function getTimePeriod(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function buildCompanionTips(
  activeTab: TabId,
  logsMap: Record<string, DailyLog>,
  logsAsc: DailyLog[],
  profile: UserProfile,
  selectedDate: string,
): CompanionTip[] {
  const nowHour = new Date().getHours();
  const period = getTimePeriod(nowHour);
  const todayISO = todayLocalISO();
  const yesterdayISO = shiftDateISO(todayISO, -1);

  const todayLog = logsMap[todayISO];
  const yesterdayLog = logsMap[yesterdayISO];
  const activeLog = logsMap[selectedDate] ?? todayLog;

  const target = profile.dayTypes[todayLog?.dayType ?? 'mwf'] ?? profile.dayTypes.mwf;
  const protTarget = target.protein || 145;
  const calTarget = target.kcal || 1600;
  const tips: CompanionTip[] = [];

  // =========================================================================
  // 1. PROGRESS SCREEN CONTEXT
  // =========================================================================
  if (activeTab === 'progress') {
    const wow = computeWoWTrend(logsAsc, profile);
    const streak = computeStreak(logsMap);

    if (wow.status === 'optimal') {
      tips.push({
        id: 'prog_optimal',
        tone: 'emerald',
        tag: 'Coach',
        message: `You're right in the fat-loss sweet spot (${wow.weeklyDeltaKg?.toFixed(2)} kg/wk). Keep hitting ${protTarget}g protein and stay consistent!`,
      });
    } else if (wow.status === 'fast') {
      tips.push({
        id: 'prog_fast',
        tone: 'amber',
        tag: 'Coach',
        message: `Weight is dropping fast (${wow.weeklyDeltaKg?.toFixed(2)} kg/wk). Watch your lifts — if you feel fatigued, add +100–150 kcal of carbs on lifting days.`,
      });
    } else if (wow.status === 'plateau') {
      tips.push({
        id: 'prog_plateau',
        tone: 'amber',
        tag: 'Coach',
        message:
          'Scale is holding steady. Cross-check your bi-weekly navel waist measurement — fat loss often shows in inches before the scale drops.',
      });
    } else if (wow.status === 'surplus') {
      tips.push({
        id: 'prog_surplus',
        tone: 'coral',
        tag: 'Coach',
        message:
          '7-day average ticked up slightly. Usually sodium/water retention or hidden oils — double-check portions and stick to your Day-Type targets.',
      });
    } else {
      tips.push({
        id: 'prog_baseline',
        tone: 'sky',
        tag: 'Coach',
        message:
          'Building your baseline! Keep logging morning weigh-ins daily — 7–14 days unlocks automatic fat-loss pace calibration.',
      });
    }

    if (streak >= 3) {
      tips.push({
        id: 'prog_streak',
        tone: 'emerald',
        tag: 'Streak',
        message: `${streak}-day logging streak going strong! Consistency beats perfection when losing belly fat.`,
      });
    }

    return tips;
  }

  // =========================================================================
  // 2. HISTORY SCREEN CONTEXT
  // =========================================================================
  if (activeTab === 'history') {
    const recent7 = logsAsc.slice(-7);
    const liftingDays = recent7.filter((l) => l.session !== 'Rest Day').length;
    const z2Days = recent7.filter((l) => l.inZone2).length;
    const protHits = recent7.filter((l) => (l.protein ?? 0) >= (l.targetProtein || protTarget)).length;

    if (logsAsc.length === 0) {
      tips.push({
        id: 'hist_empty',
        tone: 'sky',
        tag: 'Coach',
        message:
          'No history yet — once you save today’s check-in, lifting, or meals, you’ll see your real patterns right here.',
      });
    } else {
      tips.push({
        id: 'hist_summary',
        tone: liftingDays >= 2 || z2Days >= 2 ? 'emerald' : 'sky',
        tag: 'Last 7 Logs',
        message: `You logged ${liftingDays} lifting ${liftingDays === 1 ? 'session' : 'sessions'}, ${z2Days} Zone 2 cardio ${z2Days === 1 ? 'day' : 'days'}, and hit protein ${protHits}/${recent7.length} times.`,
      });

      if (protHits < Math.ceil(recent7.length * 0.6) && recent7.length >= 3) {
        tips.push({
          id: 'hist_prot_nudge',
          tone: 'amber',
          tag: 'Focus',
          message: `Hitting ${protTarget}g protein more consistently is the #1 lever to protect muscle while burning belly fat.`,
        });
      }
    }

    return tips;
  }

  // =========================================================================
  // 3. CAN I EAT THIS? SCREEN CONTEXT
  // =========================================================================
  if (activeTab === 'advisor') {
    const calLogged = activeLog?.calories ?? 0;
    const protLogged = activeLog?.protein ?? 0;
    const activeTarget = profile.dayTypes[activeLog?.dayType ?? 'mwf'] ?? target;
    const remCal = activeTarget.kcal - calLogged;
    const remProt = Math.max(0, (activeTarget.protein || protTarget) - protLogged);
    const liftedRecently =
      (activeLog && activeLog.session !== 'Rest Day') ||
      (yesterdayLog && yesterdayLog.session !== 'Rest Day');

    if (remCal < 0) {
      tips.push({
        id: 'adv_over',
        tone: 'coral',
        tag: 'Budget Alert',
        message: `You're already +${Math.abs(remCal).toLocaleString()} kcal over today's target. Protect your deficit — keep any extra snack minimal or save it for tomorrow.`,
      });
    } else if (liftedRecently && remProt >= 25) {
      tips.push({
        id: 'adv_prot_recovery',
        tone: 'emerald',
        tag: 'Recovery',
        message: `You lifted recently — muscle repair stays elevated for 24–48 hrs! With ${remCal.toLocaleString()} kcal & ${Math.round(remProt)}g protein left, prioritize high-protein picks.`,
      });
    } else {
      tips.push({
        id: 'adv_budget',
        tone: remCal < 250 ? 'amber' : 'sky',
        tag: 'Budget',
        message: `${remCal.toLocaleString()} kcal and ${Math.round(remProt)}g protein left for ${formatShortDate(selectedDate)}. Check portions first so every bite fits your cut.`,
      });
    }

    return tips;
  }

  // =========================================================================
  // 4. TODAY SCREEN CONTEXT (Time of Day + Yesterday + Today's Telemetry)
  // =========================================================================
  const calNow = todayLog?.calories ?? 0;
  const protNow = todayLog?.protein ?? 0;
  const liftedToday = Boolean(todayLog && todayLog.session !== 'Rest Day');
  const cardioToday = Boolean(
    todayLog && todayLog.cardioMode !== 'Rest' && (todayLog.cardioDuration ?? 0) > 0,
  );
  const watchBurn = todayLog?.watchKcal ?? 0;
  const sleepNow = todayLog?.sleepHours ?? null;

  // Check yesterday's recovery / protein insight (great for morning & afternoon!)
  if (yesterdayLog) {
    const yLifted = yesterdayLog.session !== 'Rest Day';
    const yProt = yesterdayLog.protein ?? 0;
    const yProtTarget = yesterdayLog.targetProtein || protTarget;

    if (yLifted && yProt > 0 && yProt < yProtTarget - 25) {
      tips.push({
        id: 'yest_mps',
        tone: 'amber',
        tag: 'Recovery Tip',
        message: `Yesterday you lifted (${yesterdayLog.session}) with ${yProt}g protein. Muscle protein synthesis stays elevated 24–48 hrs after lifting — prioritize hitting ${protTarget}g today!`,
      });
    } else if (yesterdayLog.sleepHours < 6.5) {
      tips.push({
        id: 'yest_sleep',
        tone: 'sky',
        tag: 'Recovery',
        message: `You slept ${yesterdayLog.sleepHours.toFixed(1)} hrs yesterday. Keep hydration up, aim for 7.5+ hrs tonight, and stay steady on your macros.`,
      });
    }
  }

  // Full-day celebration if lifting + cardio + sleep are all dialed in!
  if (liftedToday && cardioToday && sleepNow !== null && sleepNow >= 7) {
    const burnText =
      watchBurn > 0 ? ` Burned ~${watchBurn.toLocaleString()} kcal on cardio alone.` : '';
    tips.push({
      id: 'today_allstar',
      tone: 'emerald',
      tag: 'Great Day',
      message: `Strong day — lifting (${todayLog?.session}), cardio${todayLog?.inZone2 ? ' in Zone 2' : ''}, and ${sleepNow.toFixed(1)} hrs sleep all locked in!${burnText}`,
    });
  }

  // Calorie overshoot protection
  if (calNow > calTarget + 80) {
    tips.push({
      id: 'today_over',
      tone: 'coral',
      tag: 'Deficit Guard',
      message: `You're +${(calNow - calTarget).toLocaleString()} kcal above today's ${calTarget.toLocaleString()} kcal target. One day won't ruin progress — light dinner or an extra Zone 2 walk helps balance it.`,
    });
  }

  // Time-of-day coaching
  if (period === 'morning') {
    if (!todayLog) {
      tips.push({
        id: 'am_empty',
        tone: 'sky',
        tag: 'Morning',
        message: `Start strong: log your empty-stomach morning weight and sleep, and anchor breakfast around lean protein (${protTarget}g goal today).`,
      });
    } else if (todayLog.morningWeight !== null && calNow === 0) {
      tips.push({
        id: 'am_weighed',
        tone: 'emerald',
        tag: 'Morning',
        message: `Weigh-in logged (${todayLog.morningWeight.toFixed(1)} kg)! Now fuel up with high protein so hitting ${protTarget}g feels easy later.`,
      });
    }
  } else if (period === 'afternoon') {
    if (calNow > 0 && calNow < calTarget * 0.75 && !liftedToday) {
      tips.push({
        id: 'pm_pacing',
        tone: 'emerald',
        tag: 'Afternoon',
        message: `Pacing nicely (${(calTarget - calNow).toLocaleString()} kcal left). Leave room for dinner protein — and if today is a lifting day, go crush those sets!`,
      });
    } else if (!liftedToday && todayLog?.dayType !== 'mwf' && (todayLog?.dayType === 'tthu' || todayLog?.dayType === 'wknd')) {
      tips.push({
        id: 'pm_lift',
        tone: 'sky',
        tag: 'Afternoon',
        message: `Today is a lifting day (${target.shortLabel}). Even a focused session keeps muscle locked in while you lose belly fat.`,
      });
    } else if (calNow > 0 && protNow < protTarget * 0.5) {
      tips.push({
        id: 'pm_protein',
        tone: 'amber',
        tag: 'Afternoon',
        message: `Protein check: ${protNow}g of ${protTarget}g logged so far. Aim for a protein-dense lunch or snack this afternoon.`,
      });
    }
  } else {
    // Evening
    if (!todayLog) {
      tips.push({
        id: 'pm_eve_empty',
        tone: 'amber',
        tag: 'Evening',
        message: `Have you eaten yet? Don't forget to log today's meals, steps, and workout before bed — takes 20 seconds.`,
      });
    } else if (calNow === 0) {
      tips.push({
        id: 'pm_eve_nomacros',
        tone: 'amber',
        tag: 'Evening',
        message: `Quick reminder: today's calories & protein aren't logged yet. Drop them in so your weekly average stays accurate.`,
      });
    } else if (calNow <= calTarget + 80 && protNow >= protTarget - 10) {
      const burnNote = watchBurn > 0 ? ` Watch cardio burn: ${watchBurn} kcal.` : '';
      tips.push({
        id: 'pm_eve_win',
        tone: 'emerald',
        tag: 'Evening',
        message: `Solid execution today — ${calNow.toLocaleString()} kcal and ${protNow}g protein hit!${burnNote} Aim for 7.5+ hrs sleep tonight.`,
      });
    } else if (!liftedToday && !cardioToday) {
      tips.push({
        id: 'pm_eve_active_rest',
        tone: 'sky',
        tag: 'Active Rest',
        message: `Rest day logged — light walking or stretching keeps your daily burn moving without hurting recovery. Finish cardio 1.5–2 hrs before bed.`,
      });
    }
  }

  // Fallback friendly coaching tip
  if (tips.length === 0) {
    const activeBurnHint =
      watchBurn > 0 ? ` (${watchBurn} kcal cardio burn logged!)` : '';
    tips.push({
      id: 'today_default',
      tone: 'emerald',
      tag: 'Coach',
      message: `On track for ${target.shortLabel}: ${Math.max(0, calTarget - calNow).toLocaleString()} kcal & ${Math.max(0, protTarget - protNow)}g protein remaining today${activeBurnHint}.`,
    });
  }

  // Add one smart 7-day rolling pattern tip right behind Today/Yesterday
  const last7Logs = logsAsc.slice(-7);
  if (last7Logs.length >= 3) {
    const sleepLogs = last7Logs.filter((l) => l.sleepHours > 0);
    const avgSleep7 =
      sleepLogs.length > 0
        ? sleepLogs.reduce((sum, l) => sum + l.sleepHours, 0) / sleepLogs.length
        : null;

    const protLogs7 = last7Logs.filter((l) => (l.protein ?? 0) > 0);
    const avgProt7 =
      protLogs7.length > 0
        ? Math.round(protLogs7.reduce((sum, l) => sum + (l.protein ?? 0), 0) / protLogs7.length)
        : null;

    const lifts7 = last7Logs.filter((l) => l.session !== 'Rest Day').length;
    const z2Count7 = last7Logs.filter((l) => l.inZone2).length;

    if (avgSleep7 !== null && avgSleep7 < 6.5) {
      tips.push({
        id: 'week_sleep_debt',
        tone: 'amber',
        tag: '7-Day Trend',
        message: `Weekly sleep average is ${avgSleep7.toFixed(1)} hrs — prioritizing 7.5+ hrs helps fat loss, recovery, and keeps cravings down.`,
      });
    } else if (avgProt7 !== null && avgProt7 < protTarget - 20) {
      tips.push({
        id: 'week_protein_gap',
        tone: 'amber',
        tag: '7-Day Trend',
        message: `Your 7-day protein average is ${avgProt7}g vs ${protTarget}g target. Nudging it up protects muscle while you cut.`,
      });
    } else if (lifts7 >= 2 || z2Count7 >= 2) {
      tips.push({
        id: 'week_momentum',
        tone: 'emerald',
        tag: '7-Day Trend',
        message: `Last 7 logs: ${lifts7} lifting ${lifts7 === 1 ? 'session' : 'sessions'}, ${z2Count7} Zone 2 cardio ${z2Count7 === 1 ? 'day' : 'days'}${avgProt7 !== null ? `, avg ${avgProt7}g protein` : ''}. Strong consistency!`,
      });
    }
  }

  return tips;
}
