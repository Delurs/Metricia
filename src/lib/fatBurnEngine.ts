import { formatShortDate, inferDayTypeFromDate, todayLocalISO } from './dates';
import type { DailyLog, DayTypeTarget, UserProfile } from '../types/metricia';

// 1 kg of human adipose tissue holds ~7,700 kcal (~7.7 kcal per gram of body fat)
const KCAL_PER_GRAM_BODY_FAT = 7.7;

export interface FatBurnSnapshot {
  bmrKcal: number;
  neatStepsKcal: number;
  liftingBurnKcal: number;
  cardioBurnKcal: number;
  tefBonusKcal: number;
  estimatedTdeeKcal: number;
  intakeKcal: number;
  hasLoggedIntake: boolean;
  netDeficitKcal: number; // Positive = calorie deficit (fat burning); Negative = surplus (fat storage)
  estimatedFatGramsToday: number; // Positive = grams of body fat oxidized; Negative = grams stored
  projectedWeeklyFatKg: number;

  // Macro & supplement status for active day
  proteinGrams: number;
  proteinPerKg: number;
  fatGrams: number;
  fatTargetGrams: number;
  fatOverGrams: number;
  creatineGrams: number;
  fishOilSoftgels: number;
  omega3Mg: number;

  // 7-day rolling pattern audit
  recentLogsCount: number;
  recentHighFatDays: number;
  recentAvgFat: number | null;
  recentAvgFatTarget: number;
  recentLiftingDays: number;
  recentCardioMinutes: number;
  recentZone2Days: number;
  recentAvgSleep: number | null;
  recentCreatineDays: number;
  recentFishOilDays: number;

  // Strict coaching flags
  isStrictHighFatLowActivity: boolean;
  isTodayStrictFatOver: boolean;
  muscleShieldScore: number; // 0..100 based on protein g/kg, lifting stimulus, sleep >= 7h, moderate deficit, creatine
  primaryInsightTone: 'emerald' | 'sky' | 'amber' | 'coral';
  primaryInsightTag: string;
  primaryInsightText: string;
  scienceNotes: string[];
}

export function estimateBmrMifflin(weightKg: number, heightCm: number, age: number): number {
  const w = weightKg > 0 ? weightKg : 70;
  const h = heightCm > 0 ? heightCm : 167;
  const a = age > 0 ? age : 22;
  // Mifflin-St Jeor equation (male baseline matching 70kg / 167cm / 22yo default profile)
  return Math.round(10 * w + 6.25 * h - 5 * a + 5);
}

export function computeFatBurnSnapshot(
  activeDateISO: string,
  activeLog: DailyLog | undefined,
  logsAsc: DailyLog[],
  profile: UserProfile,
  effectiveWeightKg: number,
): FatBurnSnapshot {
  const weightKg = activeLog?.morningWeight ?? (effectiveWeightKg > 0 ? effectiveWeightKg : profile.currentWeight);
  const bmrKcal = estimateBmrMifflin(weightKg, profile.heightCm, profile.age);
  const baseDeskWakeKcal = Math.round(bmrKcal * 1.18); // Resting + baseline desk/OJT movement (~3,500 steps)

  const dayType = activeLog?.dayType ?? inferDayTypeFromDate(activeDateISO);
  const target: DayTypeTarget = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;

  // 1. Steps NEAT above 3,500 baseline (~0.04 kcal per step at 70kg -> ~28 kcal per 1,000 steps)
  const steps = activeLog?.dailySteps ?? 0;
  const extraSteps = Math.max(0, steps - 3500);
  const neatStepsKcal = Math.round(extraSteps * 0.00045 * weightKg);

  // 2. Resistance training mechanical expenditure + 24h post-lift EPOC
  const liftedToday = Boolean(activeLog && activeLog.session !== 'Rest Day');
  const exCount = activeLog?.exercises?.filter((e) => e.name.trim()).length ?? 0;
  const liftingBurnKcal = liftedToday ? Math.round(135 + Math.min(8, Math.max(3, exCount)) * 16) : 0;

  // 3. Cardio expenditure (uses Amazfit Bip 6 watch burn when logged, otherwise estimates from Air Walker mins & HR)
  const cardioActive = Boolean(activeLog && activeLog.cardioMode !== 'Rest');
  let cardioBurnKcal = 0;
  if (cardioActive) {
    if (activeLog?.watchKcal && activeLog.watchKcal > 0) {
      cardioBurnKcal = Math.round(activeLog.watchKcal);
    } else if (activeLog?.cardioDuration && activeLog.cardioDuration > 0) {
      const hrFactor = activeLog.cardioAvgHr ? Math.max(0.85, Math.min(1.3, activeLog.cardioAvgHr / 128)) : 1;
      cardioBurnKcal = Math.round(activeLog.cardioDuration * 5.6 * (weightKg / 70) * hrFactor);
    }
  }

  // 4. Supplements & Macros (account for Kirkland Fish Oil softgels if meals haven't included them)
  const creatineGrams = activeLog?.supplements?.creatineGrams ?? 0;
  const fishOilSoftgels = activeLog?.supplements?.fishOilSoftgels ?? 0;
  const omega3Mg = fishOilSoftgels * 300;

  const rawCal = activeLog?.calories ?? 0;
  const hasLoggedIntake = rawCal >= 150;
  const proteinGrams = activeLog?.protein ?? 0;
  const fatGrams = activeLog?.fat ?? 0;
  const fatTargetGrams = target.fat || 48;
  const fatOverGrams = Math.round(fatGrams - fatTargetGrams);

  // Protein has a 20–30% Thermic Effect of Food (vs 0–3% for dietary fat)
  const tefBonusKcal = proteinGrams > 0 ? Math.round(proteinGrams * 4 * 0.14) : 0;

  const estimatedTdeeKcal = baseDeskWakeKcal + neatStepsKcal + liftingBurnKcal + cardioBurnKcal + tefBonusKcal;
  const effectiveIntake = hasLoggedIntake ? rawCal : target.kcal;
  const netDeficitKcal = estimatedTdeeKcal - effectiveIntake;
  const estimatedFatGramsToday = Math.round(netDeficitKcal / KCAL_PER_GRAM_BODY_FAT);
  const projectedWeeklyFatKg = Number(((netDeficitKcal * 7) / 7700).toFixed(2));

  const proteinPerKg = Number((proteinGrams / Math.max(40, weightKg)).toFixed(2));

  // 5. Rolling 7-log pattern analysis (up to activeDateISO)
  const upToDateLogs = logsAsc.filter((l) => l.date <= activeDateISO).slice(-7);
  const recentLogsCount = upToDateLogs.length;

  const fatLoggedDays = upToDateLogs.filter((l) => (l.fat ?? 0) > 0);
  const recentAvgFat =
    fatLoggedDays.length > 0
      ? Math.round(fatLoggedDays.reduce((s, l) => s + (l.fat ?? 0), 0) / fatLoggedDays.length)
      : null;

  const recentAvgFatTarget =
    upToDateLogs.length > 0
      ? Math.round(
          upToDateLogs.reduce((s, l) => s + (profile.dayTypes[l.dayType]?.fat ?? 48), 0) / upToDateLogs.length,
        )
      : fatTargetGrams;

  const recentHighFatDays = fatLoggedDays.filter((l) => {
    const dtFat = profile.dayTypes[l.dayType]?.fat ?? 48;
    return (l.fat ?? 0) > dtFat + 7;
  }).length;

  const recentLiftingDays = upToDateLogs.filter((l) => l.session !== 'Rest Day').length;
  const recentCardioMinutes = upToDateLogs.reduce(
    (s, l) => s + (l.cardioMode !== 'Rest' && l.cardioDuration ? l.cardioDuration : 0),
    0,
  );
  const recentZone2Days = upToDateLogs.filter((l) => Boolean(l.inZone2)).length;

  const sleepDays = upToDateLogs.filter((l) => l.sleepHours > 0);
  const recentAvgSleep =
    sleepDays.length > 0
      ? Number((sleepDays.reduce((s, l) => s + l.sleepHours, 0) / sleepDays.length).toFixed(1))
      : null;

  const recentCreatineDays = upToDateLogs.filter((l) => (l.supplements?.creatineGrams ?? 0) > 0).length;
  const recentFishOilDays = upToDateLogs.filter((l) => (l.supplements?.fishOilSoftgels ?? 0) > 0).length;

  // Strict violation detectors:
  // A) Consistent high fat across >=2 recent days (or 7d avg fat > target + 6g) WHILE lifting <= 1 and cardio < 60m
  const lowRecentOutput = recentLiftingDays <= 1 && recentCardioMinutes < 60;
  const consistentHighFat =
    (recentHighFatDays >= 2 || (recentAvgFat !== null && recentAvgFat > recentAvgFatTarget + 6)) &&
    fatLoggedDays.length >= 2;

  const isStrictHighFatLowActivity = consistentHighFat && lowRecentOutput;

  // B) Single-day fat overshoot (+10g over ceiling) with no lift and no cardio today
  const isTodayStrictFatOver = fatOverGrams >= 10 && !liftedToday && cardioBurnKcal === 0 && steps < 7000;

  // Muscle Shield Score (0–100) based on Helms/Morton/Nedeltcheva pillars
  let shield = 20;
  if (proteinPerKg >= 1.8) shield += 30;
  else if (proteinPerKg >= 1.6) shield += 22;
  else if (proteinGrams > 0) shield += Math.round((proteinPerKg / 1.6) * 16);
  else shield += 12; // neutral before meals logged

  if (liftedToday || recentLiftingDays >= 2) shield += 22;
  else if (recentLiftingDays === 1) shield += 12;

  const sleepCheck = activeLog?.sleepHours ?? recentAvgSleep ?? 7.5;
  if (sleepCheck >= 7) shield += 18;
  else if (sleepCheck >= 6) shield += 9;

  if (creatineGrams >= 3 || recentCreatineDays >= 4) shield += 10;
  if (netDeficitKcal < -180) shield -= 12; // surplus doesn't lose muscle, but hurts recomposition quality
  if (netDeficitKcal > 950 && hasLoggedIntake) shield -= 15; // overly steep crash deficit risks lean mass catabolism
  const muscleShieldScore = Math.max(15, Math.min(100, shield));

  // Build concise, science-grounded notes
  const scienceNotes: string[] = [];

  if (isStrictHighFatLowActivity) {
    scienceNotes.push(
      `Strict Audit: Dietary fat averaged ${recentAvgFat ?? fatGrams}g (target ~${recentAvgFatTarget}g) across ${recentHighFatDays} high-fat logs with only ${recentLiftingDays} lift(s) and ${recentCardioMinutes}m cardio. Dietary fat packs 9 kcal/g with ~0–3% thermic burn — without lifting or Zone 2 output, surplus lipids store directly as adipose fat.`,
    );
  } else if (isTodayStrictFatOver) {
    scienceNotes.push(
      `Strict Fat Alert: Today's fat is ${fatGrams}g (+${fatOverGrams}g over your ${fatTargetGrams}g ceiling) with zero lifting or cardio logged. Add 30–45m Zone 2 Air Walker (${profile.zone2Min}–${profile.zone2Max} BPM) or cut fried oils at your next meal.`,
    );
  }

  if (hasLoggedIntake && proteinPerKg < 1.6) {
    scienceNotes.push(
      `Muscle Protection (Morton/Helms): Logged protein is ${proteinPerKg.toFixed(2)} g/kg (${proteinGrams}g). Stay above 1.6–2.1 g/kg (${target.protein}g) during a deficit so your body oxidizes belly fat instead of muscle tissue.`,
    );
  } else if (hasLoggedIntake && proteinPerKg >= 1.8) {
    scienceNotes.push(
      `Protein Anchor Locked: ${proteinPerKg.toFixed(2)} g/kg (${proteinGrams}g) hits the 1.8–2.2 g/kg muscle-sparing sweet spot and adds ~${tefBonusKcal} kcal in thermic digestion burn.`,
    );
  }

  if (sleepCheck < 6.5) {
    scienceNotes.push(
      `Sleep Partitioning Warning (Nedeltcheva et al.): At ${sleepCheck.toFixed(1)}h sleep, calorie deficits shift toward lean mass loss (clinical 5.5h sleep cut fat loss by 55% and raised muscle loss by 60%). Target 7.5–8.5h tonight.`,
    );
  }

  if (cardioActive && activeLog?.inZone2) {
    scienceNotes.push(
      `Zone 2 Fat Oxidation: ${activeLog.cardioDuration ?? 35}m at ${activeLog.cardioAvgHr} BPM maximizes mitochondrial lipid oxidation (~${cardioBurnKcal} kcal) without spiking cortisol or impairing lifting recovery.`,
    );
  }

  if (creatineGrams > 0 || fishOilSoftgels > 0) {
    const parts: string[] = [];
    if (creatineGrams > 0) parts.push(`Pure Form Creatine (${creatineGrams}g) preserves ATP strength & cell hydration`);
    if (fishOilSoftgels > 0)
      parts.push(`Kirkland Fish Oil (${omega3Mg}mg Omega-3, ${fishOilSoftgels * 10} kcal / ${fishOilSoftgels}g fat) supports recovery`);
    scienceNotes.push(`Stack Active: ${parts.join('; ')}.`);
  } else {
    scienceNotes.push(
      `Supplement Reminder: Log your 5g Pure Form Creatine (0 kcal, strength retention) and Kirkland Fish Oil (300mg Omega-3, 10 kcal + 1g fat/softgel with food) under Today's Log → Nutrition.`,
    );
  }

  // Primary headline insight
  let primaryInsightTone: FatBurnSnapshot['primaryInsightTone'] = 'emerald';
  let primaryInsightTag = 'Fat-Burn Engine';
  let primaryInsightText = '';

  if (isStrictHighFatLowActivity) {
    primaryInsightTone = 'coral';
    primaryInsightTag = 'Strict Coach';
    primaryInsightText = `Fats are consistently high (avg ${recentAvgFat ?? fatGrams}g vs ${recentAvgFatTarget}g limit) while lifting (${recentLiftingDays}x) & cardio (${recentCardioMinutes}m) are too low. Cut oily/fried foods now and log a lift or 35m Zone 2 walk — excess dietary fat (9 kcal/g) stalls belly fat loss fast.`;
  } else if (isTodayStrictFatOver) {
    primaryInsightTone = 'coral';
    primaryInsightTag = 'Strict Fat Guard';
    primaryInsightText = `You're +${fatOverGrams}g over today's ${fatTargetGrams}g fat limit with no lifting or cardio logged. Dietary fat has near-zero thermic burn — keep remaining meals lean (egg whites, tuna in water, chicken breast) and get 30–40m Zone 2 Air Walker in.`;
  } else if (hasLoggedIntake && netDeficitKcal < -120) {
    primaryInsightTone = 'coral';
    primaryInsightTag = 'Surplus Alert';
    primaryInsightText = `Intake (${rawCal.toLocaleString()} kcal) exceeds your estimated ${estimatedTdeeKcal.toLocaleString()} kcal burn by +${Math.abs(netDeficitKcal)} kcal (~+${Math.abs(estimatedFatGramsToday)}g fat storage). Add Zone 2 cardio/steps or tighten tomorrow's portions.`;
  } else if (hasLoggedIntake && netDeficitKcal >= 200 && netDeficitKcal <= 750) {
    primaryInsightTone = 'emerald';
    primaryInsightTag = 'Optimal Oxidation';
    primaryInsightText = `Est. burn ${estimatedTdeeKcal.toLocaleString()} kcal vs ${rawCal.toLocaleString()} kcal eaten = -${netDeficitKcal} kcal deficit (~${estimatedFatGramsToday}g body fat oxidized today, ${proteinPerKg.toFixed(1)}g/kg protein).`;
  } else if (hasLoggedIntake && netDeficitKcal > 750) {
    primaryInsightTone = 'amber';
    primaryInsightTag = 'Steep Deficit';
    primaryInsightText = `Large -${netDeficitKcal} kcal gap today (burn ~${estimatedTdeeKcal.toLocaleString()} kcal vs ${rawCal.toLocaleString()} kcal logged). Finish hitting ${target.protein}g protein so rapid weight loss doesn't catabolize muscle.`;
  } else {
    primaryInsightTone = 'sky';
    primaryInsightTag = 'Live Metabolism';
    primaryInsightText = `Est. daily burn is ~${estimatedTdeeKcal.toLocaleString()} kcal (BMR ${bmrKcal}${liftingBurnKcal > 0 ? ` + Lift ${liftingBurnKcal}` : ''}${cardioBurnKcal > 0 ? ` + Cardio ${cardioBurnKcal}` : ''}${neatStepsKcal > 0 ? ` + Steps ${neatStepsKcal}` : ''}). Hitting ${target.kcal.toLocaleString()} kcal & ${target.protein}g P oxidizes ~${Math.max(0, Math.round((estimatedTdeeKcal - target.kcal) / KCAL_PER_GRAM_BODY_FAT))}g fat today.`;
  }

  return {
    bmrKcal,
    neatStepsKcal,
    liftingBurnKcal,
    cardioBurnKcal,
    tefBonusKcal,
    estimatedTdeeKcal,
    intakeKcal: rawCal,
    hasLoggedIntake,
    netDeficitKcal,
    estimatedFatGramsToday,
    projectedWeeklyFatKg,
    proteinGrams,
    proteinPerKg,
    fatGrams,
    fatTargetGrams,
    fatOverGrams,
    creatineGrams,
    fishOilSoftgels,
    omega3Mg,
    recentLogsCount,
    recentHighFatDays,
    recentAvgFat,
    recentAvgFatTarget,
    recentLiftingDays,
    recentCardioMinutes,
    recentZone2Days,
    recentAvgSleep,
    recentCreatineDays,
    recentFishOilDays,
    isStrictHighFatLowActivity,
    isTodayStrictFatOver,
    muscleShieldScore,
    primaryInsightTone,
    primaryInsightTag,
    primaryInsightText,
    scienceNotes,
  };
}

export interface DailyAdvisorPrescription {
  tone: 'emerald' | 'sky' | 'amber' | 'coral';
  tag: string;
  message: string;
}

/**
 * Generates an actionable daily fat-loss prescription for `activeDateISO` with exact numbers:
 * - Deficit / weight-loss kcal & grams of fat burned when on target
 * - Exact surplus/over-budget kcal, fat reduction target, Air Walker minutes, extra steps, and target kcal when over
 */
export function buildDailyAdvisorPrescription(
  activeDateISO: string,
  activeLog: DailyLog | undefined,
  logsAsc: DailyLog[],
  profile: UserProfile,
  effectiveWeightKg: number,
): DailyAdvisorPrescription {
  const snap = computeFatBurnSnapshot(activeDateISO, activeLog, logsAsc, profile, effectiveWeightKg);
  const weightKg = activeLog?.morningWeight ?? (effectiveWeightKg > 0 ? effectiveWeightKg : profile.currentWeight);
  const dayType = activeLog?.dayType ?? inferDayTypeFromDate(activeDateISO);
  const target: DayTypeTarget = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;
  const dateLabel = activeDateISO === todayLocalISO() ? 'today' : formatShortDate(activeDateISO);

  const airWalkerKcalPerMin = Math.max(4.0, 5.6 * (weightKg / 70));
  const kcalPerStep = Math.max(0.024, 0.00045 * weightKg);

  // Compare recorded morning weight against most recent prior weigh-in (or starting weight)
  const priorWeighIns = logsAsc.filter(
    (l) => l.date < activeDateISO && typeof l.morningWeight === 'number' && !Number.isNaN(l.morningWeight),
  );
  const refWeight =
    priorWeighIns.length > 0
      ? (priorWeighIns[priorWeighIns.length - 1].morningWeight as number)
      : profile.startWeight;
  const weightDelta =
    typeof activeLog?.morningWeight === 'number' && !Number.isNaN(activeLog.morningWeight)
      ? Number((activeLog.morningWeight - refWeight).toFixed(2))
      : null;

  // 1. Over calorie target or in caloric surplus ("gained kcal")
  if (snap.hasLoggedIntake && (snap.intakeKcal > target.kcal + 50 || snap.netDeficitKcal < 100)) {
    const excessVsTarget = Math.max(0, snap.intakeKcal - target.kcal);
    const gapToSteadyBurn = Math.max(excessVsTarget, snap.intakeKcal - (snap.estimatedTdeeKcal - 300), 140);
    const airWalkMins = Math.min(90, Math.max(15, Math.ceil(gapToSteadyBurn / airWalkerKcalPerMin)));
    const extraSteps = Math.min(20000, Math.max(2500, Math.ceil(gapToSteadyBurn / kcalPerStep / 100) * 100));
    const fatOver = Math.max(0, Math.round(snap.fatGrams - target.fat));

    if (snap.netDeficitKcal < 0) {
      const surplusKcal = Math.abs(snap.netDeficitKcal);
      const fatAdvice =
        fatOver > 0 ? `lower fat intake by ${fatOver}g (to ≤${target.fat}g)` : `keep fat intake ≤${target.fat}g`;
      return {
        tone: 'coral',
        tag: 'Daily Advisor',
        message: `Based on your records for ${dateLabel}, you gained +${surplusKcal.toLocaleString()} kcal over burn (${snap.intakeKcal.toLocaleString()} kcal eaten vs ~${snap.estimatedTdeeKcal.toLocaleString()} kcal burned) — ${fatAdvice}, do ${airWalkMins} mins Zone 2 Air Walker or +${extraSteps.toLocaleString()} steps, and meet ${target.kcal.toLocaleString()} kcal to burn this fat for continuous weight loss.`,
      };
    }

    const overKcal = excessVsTarget > 0 ? excessVsTarget : Math.max(100, 300 - snap.netDeficitKcal);
    const fatAdvice =
      fatOver > 0 ? `lower fat intake by ${fatOver}g (to ≤${target.fat}g)` : `keep fat ≤${target.fat}g`;
    return {
      tone: 'amber',
      tag: 'Daily Advisor',
      message: `Based on your records for ${dateLabel}, you are +${overKcal.toLocaleString()} kcal above target (${snap.intakeKcal.toLocaleString()} kcal logged) — ${fatAdvice}, add ${airWalkMins} mins Zone 2 Air Walker or +${extraSteps.toLocaleString()} steps, and meet ${target.kcal.toLocaleString()} kcal to keep continuous weight loss.`,
    };
  }

  // 2. Calories within target, but dietary fat intake exceeded ceiling
  if (snap.hasLoggedIntake && snap.fatOverGrams >= 6) {
    const fatExcessKcal = Math.max(120, snap.fatOverGrams * 9);
    const airWalkMins = Math.min(60, Math.max(20, Math.ceil(fatExcessKcal / airWalkerKcalPerMin)));
    const extraSteps = Math.min(14000, Math.max(3000, Math.ceil(fatExcessKcal / kcalPerStep / 100) * 100));
    return {
      tone: 'amber',
      tag: 'Daily Advisor',
      message: `Based on your records for ${dateLabel}, calories fit (${snap.intakeKcal.toLocaleString()} kcal), but fat intake is +${snap.fatOverGrams}g over your ${target.fat}g limit — lower fat intake to ≤${target.fat}g, or add ${airWalkMins} mins Air Walker / +${extraSteps.toLocaleString()} steps and meet ${target.kcal.toLocaleString()} kcal (${target.protein}g P) to burn fat continuously.`,
    };
  }

  // 3. Clean calorie deficit — burning fat!
  if (snap.hasLoggedIntake && snap.netDeficitKcal >= 100) {
    const weightNote =
      weightDelta !== null && weightDelta < 0
        ? `weight is down ${Math.abs(weightDelta).toFixed(1)} kg and `
        : '';
    return {
      tone: 'emerald',
      tag: 'Daily Advisor',
      message: `Based on your records for ${dateLabel}, ${weightNote}you burned ${snap.netDeficitKcal.toLocaleString()} kcal in deficit (${snap.intakeKcal.toLocaleString()} kcal eaten vs ~${snap.estimatedTdeeKcal.toLocaleString()} kcal burned) — losing ~${snap.estimatedFatGramsToday}g of body fat (~${Math.abs(snap.projectedWeeklyFatKg).toFixed(2)} kg/wk). Keep meeting ${target.kcal.toLocaleString()} kcal & ${target.protein}g P!`,
    };
  }

  // 4. Before meals are logged for this day — prescribe exact daily targets
  const extraCardioPreview = snap.cardioBurnKcal === 0 ? Math.round(35 * airWalkerKcalPerMin) : 0;
  const plannedDeficit = Math.max(250, snap.estimatedTdeeKcal + extraCardioPreview - target.kcal);
  const plannedFatGrams = Math.round(plannedDeficit / KCAL_PER_GRAM_BODY_FAT);

  if (weightDelta !== null && weightDelta < 0) {
    return {
      tone: 'emerald',
      tag: 'Daily Advisor',
      message: `Based on your weigh-in for ${dateLabel}, you lost ${Math.abs(weightDelta).toFixed(1)} kg! Meet ${target.kcal.toLocaleString()} kcal (${target.protein}g P, ≤${target.fat}g fat) with 35 mins Zone 2 Air Walker or 8,500 steps to burn ~${plannedFatGrams}g more fat for continuous weight loss.`,
    };
  }

  if (weightDelta !== null && weightDelta > 0) {
    return {
      tone: 'amber',
      tag: 'Daily Advisor',
      message: `Based on your weigh-in for ${dateLabel} (+${weightDelta.toFixed(1)} kg vs prior check), lower fat intake to ≤${target.fat}g, do 35–40 mins Zone 2 Air Walker or 9,000 steps, and meet ${target.kcal.toLocaleString()} kcal (${target.protein}g P) to burn ~${plannedFatGrams}g fat today.`,
    };
  }

  return {
    tone: 'sky',
    tag: 'Daily Advisor',
    message: `For ${dateLabel}, meet ${target.kcal.toLocaleString()} kcal (${target.protein}g P, ≤${target.fat}g fat) and complete 35 mins Zone 2 Air Walker or 8,500 steps to create a ~${plannedDeficit.toLocaleString()} kcal deficit (~${plannedFatGrams}g fat burned) for continuous weight loss.`,
  };
}
