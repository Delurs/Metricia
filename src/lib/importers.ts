import { SPLIT_PROGRAMS } from '../constants/defaults';
import { inferDayTypeFromDate, normalizeDateToISO, todayLocalISO } from './dates';
import type { DailyLog, PersistedData, UserProfile } from '../types/metricia';

export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

export function importCronometerCsv(
  csvText: string,
  existingLogs: Record<string, DailyLog>,
  profile: UserProfile,
): { updatedLogs: Record<string, DailyLog>; importedDays: number } {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) throw new Error('CSV file is empty.');

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const findCol = (patterns: RegExp[]) => headers.findIndex((h) => patterns.some((rx) => rx.test(h)));

  const dateCol = findCol([/^date$/, /^day$/]);
  const kcalCol = findCol([/^energy\s*\(kcal\)$/, /^calories$/, /^kcal$/]);
  const protCol = findCol([/^protein\s*\(g\)$/, /^proteing$/, /^protein$/]);
  const carbCol = findCol([
    /^carbs\s*\(g\)$/,
    /^carbohydrates\s*\(g\)$/,
    /^net\s*carbs\s*\(g\)$/,
    /^carbsg$/,
    /^carbs$/,
  ]);
  const fatCol = findCol([/^fat\s*\(g\)$/, /^total\s*fat\s*\(g\)$/, /^fatg$/, /^fat$/]);

  if (dateCol === -1 || kcalCol === -1) {
    throw new Error('Unrecognized CSV format — expected Date/Day and Energy (kcal) columns.');
  }

  const numCell = (v: string | undefined) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;
  const byDate: Record<string, { kcal: number; p: number; c: number; f: number }> = {};

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const iso = normalizeDateToISO(cols[dateCol]);
    if (!iso) continue;
    const kcal = numCell(cols[kcalCol]);
    const p = protCol !== -1 ? numCell(cols[protCol]) : 0;
    const c = carbCol !== -1 ? numCell(cols[carbCol]) : 0;
    const f = fatCol !== -1 ? numCell(cols[fatCol]) : 0;
    if (kcal === 0 && p === 0 && c === 0 && f === 0) continue;

    if (!byDate[iso]) byDate[iso] = { kcal: 0, p: 0, c: 0, f: 0 };
    byDate[iso].kcal += kcal;
    byDate[iso].p += p;
    byDate[iso].c += c;
    byDate[iso].f += f;
  }

  const dates = Object.keys(byDate);
  if (dates.length === 0) throw new Error('No logged nutrition rows found in CSV.');

  const updatedLogs: Record<string, DailyLog> = { ...existingLogs };
  for (const iso of dates) {
    const agg = byDate[iso];
    const prev = updatedLogs[iso];
    const dayType = prev?.dayType ?? inferDayTypeFromDate(iso);
    const target = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;
    const prog = prev?.splitProgram ?? profile.splitProgram ?? 'ant_post';

    updatedLogs[iso] = {
      date: iso,
      dayType,
      targetKcal: target.kcal,
      targetProtein: target.protein,
      morningWeight: prev?.morningWeight ?? null,
      sleepHours: prev?.sleepHours ?? 7.5,
      energyLevel: prev?.energyLevel ?? 7,
      calories: Math.round(agg.kcal),
      protein: Math.round(agg.p),
      carbs: Math.round(agg.c),
      fat: Math.round(agg.f),
      splitProgram: prog,
      session: prev?.session ?? (dayType === 'mwf' ? 'Rest Day' : SPLIT_PROGRAMS[prog].sessions[1]),
      exercises: prev?.exercises ?? [],
      feel: prev?.feel ?? 'Normal',
      cardioMode: prev?.cardioMode ?? 'Air Walker',
      cardioDuration: prev?.cardioDuration ?? null,
      cardioTimeFinished: prev?.cardioTimeFinished ?? '',
      cardioAvgHr: prev?.cardioAvgHr ?? null,
      cardioMaxHr: prev?.cardioMaxHr ?? null,
      inZone2: prev?.inZone2 ?? null,
      watchKcal: prev?.watchKcal ?? null,
      dailySteps: prev?.dailySteps ?? null,
      updatedAt: new Date().toISOString(),
    };
  }

  return { updatedLogs, importedDays: dates.length };
}

export function parseHevyWorkoutText(
  rawText: string,
): Array<{ name: string; weight: number | ''; reps: string }> {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  interface TempExercise {
    name: string;
    sets: Array<{ weight: number | ''; reps: number; warmup: boolean }>;
    directWeight?: number;
    directReps?: string;
  }

  const exercises: TempExercise[] = [];
  let currentEx: TempExercise | null = null;

  const ignoreLineRx =
    /^(https?:\/\/|logged with hevy|hevy\.com|workout summary|duration:|volume:|sets:|@\w+|\w+day,\s+\w+\s+\d+)/i;
  const setWithWeightRx =
    /^(?:set\s*)?(?:\d+|w|f|d)\s*[:.\-]\s*([\d.]+)\s*(kg|kgs|lb|lbs)?\s*[x×*]\s*(\d+)(?:\s*reps?)?(.*)$/i;
  const setRepsOnlyRx =
    /^(?:set\s*)?(?:\d+|w|f|d)\s*[:.\-]\s*(?:[x×*]\s*)?(\d+)\s*(?:reps?)(.*)$/i;
  const singleLineRx =
    /^(.+?)\s*[-—:]\s*([\d.]+)\s*(kg|kgs|lb|lbs)?\s*[x×*]\s*([\dx×,\-\s]+)$/i;

  for (const line of lines) {
    if (ignoreLineRx.test(line) || /^notes?:/i.test(line)) continue;

    let m = line.match(setWithWeightRx);
    if (m && currentEx) {
      const tail = (m[4] || '').toLowerCase();
      const isWarmup = /^set\s*w/i.test(line) || tail.includes('warm');
      let wt = parseFloat(m[1]);
      if ((m[2] || 'kg').toLowerCase().startsWith('lb')) {
        wt = Number((wt * 0.453592).toFixed(1));
      }
      currentEx.sets.push({ weight: wt, reps: parseInt(m[3], 10), warmup: isWarmup });
      continue;
    }

    m = line.match(setRepsOnlyRx);
    if (m && currentEx) {
      const isWarmup = /^set\s*w/i.test(line) || (m[2] || '').toLowerCase().includes('warm');
      currentEx.sets.push({ weight: '', reps: parseInt(m[1], 10), warmup: isWarmup });
      continue;
    }

    m = line.match(singleLineRx);
    if (m && !/^set\s*\d/i.test(line)) {
      let wt = parseFloat(m[2]);
      if ((m[3] || '').toLowerCase().startsWith('lb')) {
        wt = Number((wt * 0.453592).toFixed(1));
      }
      exercises.push({ name: m[1].trim(), sets: [], directWeight: wt, directReps: m[4].trim() });
      currentEx = null;
      continue;
    }

    if (
      /^(anterior|posterior|chest\s*\/\s*back|shoulders\s*\/\s*arms|legs)$/i.test(line) &&
      exercises.length === 0 &&
      !currentEx
    ) {
      continue;
    }

    currentEx = { name: line.replace(/^[\d]+[.)]\s*/, '').trim(), sets: [] };
    exercises.push(currentEx);
  }

  return exercises
    .filter((ex) => ex.sets.length > 0 || Boolean(ex.directReps))
    .map((ex) => {
      if (ex.directReps !== undefined && ex.directWeight !== undefined) {
        return { name: ex.name, weight: ex.directWeight, reps: ex.directReps };
      }
      const working = ex.sets.filter((s) => !s.warmup);
      const activeSets = working.length > 0 ? working : ex.sets;
      const numericWeights = activeSets
        .map((s) => s.weight)
        .filter((w): w is number => typeof w === 'number' && !Number.isNaN(w));
      const topWeight: number | '' = numericWeights.length > 0 ? Math.max(...numericWeights) : '';

      const allSameWeight =
        numericWeights.length === activeSets.length && numericWeights.every((w) => w === topWeight);
      const allSameReps = activeSets.every((s) => s.reps === activeSets[0].reps);

      let repsSummary = '';
      if ((allSameWeight || numericWeights.length === 0) && allSameReps && activeSets.length > 1) {
        repsSummary = `${activeSets.length}x${activeSets[0].reps}`;
      } else if (allSameWeight || numericWeights.length === 0) {
        repsSummary = activeSets.map((s) => s.reps).join(', ');
      } else {
        repsSummary = activeSets
          .map((s) => `${s.weight !== '' ? `${s.weight}kg×` : ''}${s.reps}`)
          .join(', ');
      }
      return { name: ex.name, weight: topWeight, reps: repsSummary };
    });
}

function downloadBlob(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportLogsToCsv(logsAsc: DailyLog[], profile: UserProfile): void {
  const headers = [
    'Date',
    'DayType',
    'TargetKcal',
    'MorningWeightKg',
    'SleepHours',
    'Energy1to10',
    'Calories',
    'ProteinG',
    'CarbsG',
    'FatG',
    'SplitProgram',
    'Session',
    'PerformanceFeel',
    'Exercises',
    'CardioMode',
    'CardioDurationMin',
    'TimeFinished',
    'AvgHR',
    'MaxHR',
    'InZone2',
    'WatchKcal',
    'DailySteps',
  ];

  const csvEscape = (val: unknown): string => {
    if (val === null || val === undefined) return '';
    const s = String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines = [headers.join(',')];
  for (const r of logsAsc) {
    const exStr = (r.exercises || [])
      .map((x) => `${x.name} ${x.weight !== '' ? `${x.weight}kg` : ''} ${x.reps || ''}`.trim())
      .join(' | ');
    lines.push(
      [
        r.date,
        profile.dayTypes[r.dayType]?.label ?? r.dayType,
        r.targetKcal,
        r.morningWeight,
        r.sleepHours,
        r.energyLevel,
        r.calories,
        r.protein,
        r.carbs,
        r.fat,
        SPLIT_PROGRAMS[r.splitProgram]?.label ?? r.splitProgram,
        r.session,
        r.feel,
        exStr,
        r.cardioMode,
        r.cardioDuration,
        r.cardioTimeFinished,
        r.cardioAvgHr,
        r.cardioMaxHr,
        r.inZone2 === null ? '' : r.inZone2 ? 'Yes' : 'No',
        r.watchKcal,
        r.dailySteps,
      ]
        .map(csvEscape)
        .join(','),
    );
  }

  downloadBlob(`metricia-logs-${todayLocalISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportFullBackupJson(data: PersistedData, profile: UserProfile): void {
  const payload = {
    app: 'Metricia',
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    profile,
    logs: data.logs,
    checkins: data.checkins,
  };
  downloadBlob(
    `metricia-backup-${todayLocalISO()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
  );
}
