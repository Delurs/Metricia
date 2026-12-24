import { computeStreakInfo, computeWoWTrend, getLatestLoggedWeight } from './analytics';
import { formatShortDate, shiftDateISO, todayLocalISO } from './dates';
import { computeFatBurnSnapshot } from './fatBurnEngine';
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
  const fatTarget = target.fat || 48;

  const effectiveWeight = getLatestLoggedWeight(logsMap) ?? profile.currentWeight;
  const streakInfo = computeStreakInfo(logsMap, todayISO);
  const fatSnap = computeFatBurnSnapshot(
    activeTab === 'advisor' ? selectedDate : todayISO,
    activeTab === 'advisor' ? activeLog : todayLog,
    logsAsc,
    profile,
    effectiveWeight,
  );

  const tips: CompanionTip[] = [];

  // Global Priority 1: 3-Day Streak Saver urgency (when 1 or 2 days missed)
  if (streakInfo.state === 'saver_last_day') {
    tips.push({
      id: 'streak_saver_final',
      tone: 'coral',
      tag: 'Streak Saver (Last Day)',
      message: `You were inactive for 2 days — log today to continue your ${streakInfo.count}-day streak! 3 straight inactive days removes your streak.`,
    });
  } else if (streakInfo.state === 'saver_day1') {
    tips.push({
      id: 'streak_saver_day1',
      tone: 'amber',
      tag: '3-Day Streak Saver',
      message: `Your ${streakInfo.count}-day streak is paused & protected after yesterday's missed log (1 grace day left). Save today's log to keep counting up!`,
    });
  }

  // Global Priority 2: Strict High-Fat + Low Activity Warning
  if (fatSnap.isStrictHighFatLowActivity) {
    tips.push({
      id: 'strict_fat_low_output',
      tone: 'coral',
      tag: 'Strict Coach',
      message: `Fats averaged ${fatSnap.recentAvgFat ?? fatSnap.fatGrams}g (over ~${fatSnap.recentAvgFatTarget}g limit) with only ${fatSnap.recentLiftingDays} lift(s) & ${fatSnap.recentCardioMinutes}m cardio recently. Excess fat (9 kcal/g) without output stalls fat loss — cut oily foods and train today!`,
    });
  } else if (fatSnap.isTodayStrictFatOver) {
    tips.push({
      id: 'strict_today_fat',
      tone: 'coral',
      tag: 'Strict Fat Guard',
      message: `Fat is +${fatSnap.fatOverGrams}g over your ${fatSnap.fatTargetGrams}g ceiling today with zero lifting or cardio logged. Keep dinner ultra-lean and hit 30–40m Zone 2 Air Walker.`,
    });
  }

  // Progress screen tips
  if (activeTab === 'progress') {
    const wow = computeWoWTrend(logsAsc, profile);

    if (wow.status === 'optimal') {
      tips.push({
        id: 'prog_optimal',
        tone: 'emerald',
        tag: 'Fat-Burn Pace',
        message: `Optimal recomposition pace (${wow.weeklyDeltaKg?.toFixed(2)} kg/wk — inside the 0.5–1.0% BW/wk sweet spot). Keep ${protTarget}g protein & 5g Pure Form Creatine daily!`,
      });
    } else if (wow.status === 'fast') {
      tips.push({
        id: 'prog_fast',
        tone: 'amber',
        tag: 'Muscle Guard',
        message: `Dropping fast (${wow.weeklyDeltaKg?.toFixed(2)} kg/wk). Steep deficits risk lean muscle catabolism — keep protein >= ${protTarget}g and add +100–150 kcal carbs on lift days if fatigued.`,
      });
    } else if (wow.status === 'plateau') {
      tips.push({
        id: 'prog_plateau',
        tone: 'amber',
        tag: 'Plateau Audit',
        message:
          'Scale held steady. Check bi-weekly navel waist cm, audit hidden cooking oils/fats (9 kcal/g), and add 1–2 Zone 2 Air Walker sessions if waist is flat for 2 weeks.',
      });
    } else if (wow.status === 'surplus') {
      tips.push({
        id: 'prog_surplus',
        tone: 'coral',
        tag: 'Strict Audit',
        message:
          '7-day weight average ticked up. Audit high-fat meals, sauces, and weekend portions strictly — stay inside your Day-Type calorie & fat ceilings this week.',
      });
    } else {
      tips.push({
        id: 'prog_baseline',
        tone: 'sky',
        tag: 'Baseline',
        message: `Est. daily TDEE is ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal. Log 7–14 days of morning weigh-ins to unlock automatic weekly fat-loss calibration.`,
      });
    }

    if (streakInfo.count >= 2 && streakInfo.state !== 'saver_day1' && streakInfo.state !== 'saver_last_day') {
      tips.push({
        id: 'prog_streak',
        tone: 'emerald',
        tag: '3-Day Saver Ready',
        message: `${streakInfo.count}-day streak active (protected by your 3-day streak saver — up to 2 missed days won't wipe your count).`,
      });
    }

    return tips;
  }

  // History screen tips
  if (activeTab === 'history') {
    const recent7 = logsAsc.slice(-7);
    const liftingDays = recent7.filter((l) => l.session !== 'Rest Day').length;
    const z2Days = recent7.filter((l) => l.inZone2).length;
    const protHits = recent7.filter((l) => (l.protein ?? 0) >= (l.targetProtein || protTarget) - 10).length;
    const creatDays = recent7.filter((l) => (l.supplements?.creatineGrams ?? 0) > 0).length;

    if (logsAsc.length === 0) {
      tips.push({
        id: 'hist_empty',
        tone: 'sky',
        tag: 'Coach',
        message:
          'No history yet — once you save today’s check-in, lifting, supplements, or meals, your real fat-loss telemetry builds here.',
      });
    } else {
      tips.push({
        id: 'hist_summary',
        tone: liftingDays >= 2 || z2Days >= 2 ? 'emerald' : 'sky',
        tag: '7-Log Audit',
        message: `Last ${recent7.length} logs: ${liftingDays} lift(s), ${z2Days} Zone 2 cardio day(s), protein hit ${protHits}/${recent7.length}x${creatDays > 0 ? `, Creatine ${creatDays}/${recent7.length}x` : ''}.`,
      });

      if (protHits < Math.ceil(recent7.length * 0.6) && recent7.length >= 3) {
        tips.push({
          id: 'hist_prot_nudge',
          tone: 'amber',
          tag: 'Muscle Shield',
          message: `Research (Morton/Helms): >=1.8g/kg protein (${protTarget}g/day) + progressive lifting prevents muscle loss during a calorie cut.`,
        });
      }
    }

    return tips;
  }

  // Food advisor ("Can I Eat This?") tips
  if (activeTab === 'advisor') {
    const calLogged = activeLog?.calories ?? 0;
    const protLogged = activeLog?.protein ?? 0;
    const fatLogged = activeLog?.fat ?? 0;
    const activeTarget = profile.dayTypes[activeLog?.dayType ?? 'mwf'] ?? target;
    const remCal = activeTarget.kcal - calLogged;
    const remProt = Math.max(0, (activeTarget.protein || protTarget) - protLogged);
    const remFat = (activeTarget.fat || fatTarget) - fatLogged;

    if (remCal < 0) {
      tips.push({
        id: 'adv_over',
        tone: 'coral',
        tag: 'Strict Deficit Guard',
        message: `You're +${Math.abs(remCal).toLocaleString()} kcal over target (est. burn ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal). Skip extra snacks so you don't undo your fat burn.`,
      });
    } else if (remFat <= 6 && calLogged > 0) {
      tips.push({
        id: 'adv_fat_cap',
        tone: 'amber',
        tag: 'Fat Ceiling',
        message: `Only ${Math.max(0, remFat)}g dietary fat left today (${fatLogged}/${activeTarget.fat}g used). Pick lean protein foods (<5g fat) to hit ${Math.round(remProt)}g remaining protein cleanly.`,
      });
    } else {
      tips.push({
        id: 'adv_calc',
        tone: remCal < 250 ? 'amber' : 'emerald',
        tag: 'Live Fat-Burn Calc',
        message: `Est. TDEE ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal · Remaining for ${formatShortDate(selectedDate)}: ${remCal.toLocaleString()} kcal, ${Math.round(remProt)}g P, ${Math.max(0, remFat)}g F.`,
      });
    }

    return tips;
  }

  // Today screen tips
  const calNow = todayLog?.calories ?? 0;
  const protNow = todayLog?.protein ?? 0;
  const liftedToday = Boolean(todayLog && todayLog.session !== 'Rest Day');
  const cardioToday = Boolean(
    todayLog && todayLog.cardioMode !== 'Rest' && (todayLog.cardioDuration ?? 0) > 0,
  );
  const sleepNow = todayLog?.sleepHours ?? null;
  const tookCreatine = (todayLog?.supplements?.creatineGrams ?? 0) > 0;
  const tookFishOil = (todayLog?.supplements?.fishOilSoftgels ?? 0) > 0;

  if (streakInfo.state === 'broken' && streakInfo.previousStreakBeforeBreak > 0 && !todayLog) {
    tips.push({
      id: 'streak_reset_notice',
      tone: 'sky',
      tag: 'Streak Reset',
      message: `Inactive for 3+ straight days — your previous ${streakInfo.previousStreakBeforeBreak}-day streak reset. Log today to start a fresh streak with your 3-day saver recharged!`,
    });
  }

  // Yesterday recovery & clinical sleep partitioning check
  if (yesterdayLog) {
    const yLifted = yesterdayLog.session !== 'Rest Day';
    const yProt = yesterdayLog.protein ?? 0;
    const yProtTarget = yesterdayLog.targetProtein || protTarget;

    if (yLifted && yProt > 0 && yProt < yProtTarget - 25) {
      tips.push({
        id: 'yest_mps',
        tone: 'amber',
        tag: '48h MPS Window',
        message: `Yesterday you lifted (${yesterdayLog.session}) on ${yProt}g protein. Muscle protein synthesis stays elevated 24–48h post-lift — lock in ${protTarget}g (~2.1g/kg) today!`,
      });
    } else if (yesterdayLog.sleepHours < 6.5) {
      tips.push({
        id: 'yest_sleep_science',
        tone: 'amber',
        tag: 'Sleep Science',
        message: `Slept ${yesterdayLog.sleepHours.toFixed(1)}h yesterday — clinical data (Nedeltcheva et al.) shows <6h sleep in a deficit cuts fat loss by 55% and raises muscle loss. Target 7.5–8.5h tonight!`,
      });
    }
  }

  // Calculated Net Fat Oxidized celebration / readout when day is logged!
  if (calNow > 0 && fatSnap.netDeficitKcal >= 200 && fatSnap.netDeficitKcal <= 800 && protNow >= protTarget - 20) {
    tips.push({
      id: 'today_fat_oxidized',
      tone: 'emerald',
      tag: 'Fat Oxidized',
      message: `Calculated burn ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal vs ${calNow.toLocaleString()} kcal eaten = ~${fatSnap.estimatedFatGramsToday}g body fat burned today while protecting muscle (${fatSnap.proteinPerKg}g/kg P)!`,
    });
  } else if (liftedToday && cardioToday && sleepNow !== null && sleepNow >= 7) {
    tips.push({
      id: 'today_allstar',
      tone: 'emerald',
      tag: 'Peak Execution',
      message: `Lifting (${todayLog?.session}), Zone 2 cardio, and ${sleepNow.toFixed(1)}h sleep locked in — est. daily burn ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal!`,
    });
  }

  // Calorie overshoot protection
  if (calNow > calTarget + 80) {
    tips.push({
      id: 'today_over',
      tone: 'coral',
      tag: 'Strict Deficit Guard',
      message: `You're +${(calNow - calTarget).toLocaleString()} kcal over your ${calTarget.toLocaleString()} kcal target (est. TDEE ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal). Add 30–40m Zone 2 Air Walker or extra steps to protect fat burn.`,
    });
  }

  // Time-of-day coaching + Pure Form Creatine & Kirkland Fish Oil reminder
  if (period === 'morning') {
    if (!todayLog) {
      tips.push({
        id: 'am_empty',
        tone: 'sky',
        tag: 'Morning Protocol',
        message: `Log empty-stomach weight, anchor breakfast with lean protein (${protTarget}g goal), and take your 5g Pure Form Creatine + Kirkland Fish Oil with food.`,
      });
    } else if (!tookCreatine || !tookFishOil) {
      tips.push({
        id: 'am_supps',
        tone: 'emerald',
        tag: 'Supplement Stack',
        message: `Don't forget your stack under Nutrition: ${!tookCreatine ? '5g Pure Form Creatine (ATP strength retention)' : ''}${!tookCreatine && !tookFishOil ? ' + ' : ''}${!tookFishOil ? 'Kirkland Fish Oil (300mg Omega-3 w/ meal)' : ''}.`,
      });
    }
  } else if (period === 'afternoon') {
    if (!liftedToday && (todayLog?.dayType === 'tthu' || todayLog?.dayType === 'wknd')) {
      tips.push({
        id: 'pm_lift',
        tone: 'sky',
        tag: 'Muscle Retention',
        message: `Scheduled lifting day (${target.shortLabel}) — mechanical tension is the #1 signal telling your body to burn belly fat instead of muscle tissue.`,
      });
    } else if (calNow > 0 && protNow < protTarget * 0.5) {
      tips.push({
        id: 'pm_protein',
        tone: 'amber',
        tag: 'Protein Pace',
        message: `${protNow}g / ${protTarget}g protein logged so far (${fatSnap.proteinPerKg}g/kg). Prioritize lean protein at dinner while keeping fat under ${fatTarget}g.`,
      });
    }
  } else {
    if (!todayLog) {
      tips.push({
        id: 'pm_eve_empty',
        tone: 'amber',
        tag: 'Evening Check',
        message: `Log today's meals, supplements, steps, and workout before bed so your fat-burn calculation and ${streakInfo.count > 0 ? `${streakInfo.count}-day streak` : 'streak'} stay accurate.`,
      });
    } else if (!tookCreatine && calNow > 0) {
      tips.push({
        id: 'pm_creatine',
        tone: 'sky',
        tag: 'Creatine Check',
        message: `Did you take your 5g Pure Form Creatine scoop today? Daily saturation keeps muscle strength & fullness high during a calorie deficit.`,
      });
    }
  }

  if (tips.length === 0) {
    tips.push({
      id: 'today_default',
      tone: 'emerald',
      tag: 'Fat-Burn Engine',
      message: `Est. TDEE ~${fatSnap.estimatedTdeeKcal.toLocaleString()} kcal · ${Math.max(0, calTarget - calNow).toLocaleString()} kcal, ${Math.max(0, protTarget - protNow)}g P, and ${Math.max(0, fatTarget - (todayLog?.fat ?? 0))}g F remaining today.`,
    });
  }

  return tips;
}
