import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Download,
  FileJson,
  Flame,
  Plus,
  Ruler,
  Scale,
  Trash2,
  TrendingDown,
  Upload,
} from 'lucide-react';
import { WeightTrendChart } from './WeightTrendChart';
import { computeStreak, computeWeightSeries, computeWoWTrend } from '../lib/analytics';
import { formatFriendlyDate, formatShortDate, todayLocalISO } from '../lib/dates';
import { isLocalStoragePersistent } from '../lib/storage';
import type { DailyLog, UserProfile, WaistCheckIn } from '../types/metricia';

interface ProgressTabProps {
  logsAsc: DailyLog[];
  logsMap: Record<string, DailyLog>;
  checkins: WaistCheckIn[];
  profile: UserProfile;
  onAddWaistCheckIn: (checkin: WaistCheckIn) => void;
  onDeleteWaistCheckIn: (date: string) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onImportCronometerFile: (file: File) => void;
  onNotify: (msg: string) => void;
}

const ITEM = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const } },
};

export function ProgressTab({
  logsAsc,
  logsMap,
  checkins,
  profile,
  onAddWaistCheckIn,
  onDeleteWaistCheckIn,
  onExportCsv,
  onExportJson,
  onImportJsonFile,
  onImportCronometerFile,
  onNotify,
}: ProgressTabProps) {
  const [waistDate, setWaistDate] = useState(todayLocalISO());
  const [waistCm, setWaistCm] = useState('');
  const [photosTaken, setPhotosTaken] = useState(false);

  const series = computeWeightSeries(logsAsc);
  const streak = computeStreak(logsMap);
  const wow = computeWoWTrend(logsAsc, profile);

  const latestPoint = series.length > 0 ? series[series.length - 1] : null;
  const totalDelta = latestPoint ? latestPoint.rollingAvg - profile.startWeight : null;

  const protLogs = logsAsc.filter((l) => typeof l.protein === 'number' && l.protein > 0);
  const avgProtein =
    protLogs.length > 0
      ? Math.round(protLogs.reduce((acc, l) => acc + (l.protein ?? 0), 0) / protLogs.length)
      : null;
  const refProtTarget = profile.dayTypes.mwf.protein || 145;

  const firstWaist = checkins.length > 0 ? checkins[0] : null;
  const latestWaist = checkins.length > 0 ? checkins[checkins.length - 1] : null;
  const waistDelta = firstWaist && latestWaist ? latestWaist.waistCm - firstWaist.waistCm : null;

  function handleSaveWaist() {
    const val = parseFloat(waistCm);
    if (Number.isNaN(val) || val <= 0) {
      onNotify('Enter your Navel Waist measurement (cm) first');
      return;
    }
    onAddWaistCheckIn({
      date: waistDate || todayLocalISO(),
      waistCm: Number(val.toFixed(1)),
      photosTaken,
    });
    setWaistCm('');
    setPhotosTaken(false);
  }

  const persistent = isLocalStoragePersistent();

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.055 } } }}
      className="space-y-4"
    >
      {/* 4 KPI Summary Cards */}
      <motion.div variants={ITEM} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card flex flex-col justify-between rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Current 7-Day Avg
            </span>
            <Scale className="h-4 w-4" style={{ color: 'var(--sky)' }} />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-extrabold tracking-tight">
            {latestPoint ? `${latestPoint.rollingAvg.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums mt-1 text-[11.5px]" style={{ color: 'var(--muted)' }}>
            {latestPoint
              ? `Latest: ${latestPoint.weight.toFixed(1)} kg (${formatShortDate(latestPoint.date)})`
              : 'Log weigh-ins to track'}
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Change vs. Start
            </span>
            <TrendingDown className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
          </div>
          <div
            className="font-mono-num mt-2 text-2xl font-extrabold tracking-tight"
            style={{
              color:
                totalDelta === null ? 'var(--text)' : totalDelta <= 0 ? 'var(--emerald-text)' : 'var(--amber)',
            }}
          >
            {totalDelta !== null ? `${totalDelta > 0 ? '+' : ''}${totalDelta.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums mt-1 text-[11.5px]" style={{ color: 'var(--muted)' }}>
            Baseline: {profile.startWeight.toFixed(1)} kg
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Avg Daily Protein
            </span>
            <Flame className="h-4 w-4" style={{ color: 'var(--amber)' }} />
          </div>
          <div className="font-mono-num mt-2 text-2xl font-extrabold tracking-tight">
            {avgProtein !== null ? `${avgProtein} g` : '—'}
          </div>
          <span className="tabular-nums mt-1 text-[11.5px]" style={{ color: 'var(--muted)' }}>
            {avgProtein !== null
              ? `${Math.round((avgProtein / refProtTarget) * 100)}% of ${refProtTarget}g target`
              : `Target: ${refProtTarget} g / day`}
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Logging Streak
            </span>
            <span className="text-sm">🔥</span>
          </div>
          <div className="font-mono-num mt-2 text-2xl font-extrabold tracking-tight">
            {streak} {streak === 1 ? 'day' : 'days'}
          </div>
          <span className="tabular-nums mt-1 text-[11.5px]" style={{ color: 'var(--muted)' }}>
            {logsAsc.length} total {logsAsc.length === 1 ? 'entry' : 'entries'} saved
          </span>
        </div>
      </motion.div>

      {/* Week-over-Week Trend Check */}
      <motion.section variants={ITEM} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight">Week-over-Week Trend Check</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Last 7 days vs. previous 7 days alongside average calorie &amp; protein intake
            </p>
          </div>
          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={
              wow.tone === 'green'
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : wow.tone === 'blue'
                  ? {
                      backgroundColor: 'var(--sky-soft)',
                      color: 'var(--sky)',
                      border: '1px solid var(--sky-border)',
                    }
                  : wow.tone === 'amber'
                    ? {
                        backgroundColor: 'var(--amber-soft)',
                        color: 'var(--amber)',
                        border: '1px solid var(--amber-border)',
                      }
                    : wow.tone === 'coral'
                      ? {
                          backgroundColor: 'var(--coral-soft)',
                          color: 'var(--coral)',
                          border: '1px solid var(--coral-border)',
                        }
                      : {
                          backgroundColor: 'var(--pill)',
                          color: 'var(--muted)',
                          border: '1px solid var(--border)',
                        }
            }
          >
            {wow.badgeLabel}
          </span>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="surface-inset rounded-xl p-3">
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              Last 7d Avg Weight
            </div>
            <div className="font-mono-num mt-0.5 text-base font-bold">
              {wow.currWeightAvg !== null ? `${wow.currWeightAvg.toFixed(2)} kg` : '—'}
            </div>
          </div>
          <div className="surface-inset rounded-xl p-3">
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              Prev 7d Avg Weight
            </div>
            <div className="font-mono-num mt-0.5 text-base font-bold">
              {wow.prevWeightAvg !== null ? `${wow.prevWeightAvg.toFixed(2)} kg` : '—'}
            </div>
          </div>
          <div className="surface-inset rounded-xl p-3">
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              Weekly Pace
            </div>
            <div
              className="font-mono-num mt-0.5 text-base font-bold"
              style={{
                color:
                  wow.weeklyDeltaKg === null
                    ? 'var(--muted)'
                    : wow.weeklyDeltaKg <= -0.2 && wow.weeklyDeltaKg >= -0.75
                      ? 'var(--emerald-text)'
                      : 'var(--amber)',
              }}
            >
              {wow.weeklyDeltaKg !== null
                ? `${wow.weeklyDeltaKg > 0 ? '+' : ''}${wow.weeklyDeltaKg.toFixed(2)} kg/wk`
                : 'Pending'}
            </div>
          </div>
          <div className="surface-inset rounded-xl p-3">
            <div className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              Last 7d Avg Intake
            </div>
            <div className="font-mono-num mt-0.5 text-base font-bold">
              {wow.currCaloriesAvg !== null
                ? `${Math.round(wow.currCaloriesAvg).toLocaleString()} kcal`
                : '—'}
            </div>
          </div>
        </div>

        <div className="surface-inset rounded-xl px-3.5 py-2.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {wow.advice}
        </div>
      </motion.section>

      {/* Morning Weight SVG Line Chart */}
      <motion.section variants={ITEM} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight">Morning Weight Trend</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Hover or tap points to inspect daily weigh-ins against your 7-day rolling curve
            </p>
          </div>
          <span
            className="tabular-nums rounded-full px-3 py-1 text-xs font-semibold"
            style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
          >
            {series.length} {series.length === 1 ? 'weigh-in' : 'weigh-ins'}
          </span>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span className="flex items-center gap-2 font-semibold">
            <span className="inline-block h-1 w-4 rounded-full" style={{ backgroundColor: 'var(--sky-line)' }} />
            7-Day Rolling Avg
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--chart-raw)' }} />
            Daily Morning Weight
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-4" style={{ backgroundColor: 'var(--amber)' }} />
            {profile.startWeight.toFixed(1)} kg Start
          </span>
        </div>

        <WeightTrendChart series={series} startWeight={profile.startWeight} />
      </motion.section>

      {/* Every-2-Weeks Calibration Check */}
      <motion.section variants={ITEM} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Ruler className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
            <div>
              <h2 className="text-base font-bold tracking-tight">Every-2-Weeks Calibration Check</h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Track navel waist circumference (cm) &amp; progress photos every 14 days
              </p>
            </div>
          </div>

          <span
            className="tabular-nums rounded-full px-3 py-1 text-xs font-bold"
            style={
              waistDelta !== null && waistDelta < 0
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : { backgroundColor: 'var(--pill)', color: 'var(--muted)', border: '1px solid var(--border)' }
            }
          >
            {latestWaist
              ? checkins.length > 1 && waistDelta !== null
                ? `Latest: ${latestWaist.waistCm.toFixed(1)} cm (${waistDelta > 0 ? '+' : ''}${waistDelta.toFixed(1)} cm)`
                : `Baseline: ${latestWaist.waistCm.toFixed(1)} cm`
              : 'No waist logs yet'}
          </span>
        </div>

        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="waistDateField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Date
            </label>
            <input
              id="waistDateField"
              type="date"
              value={waistDate}
              onChange={(e) => setWaistDate(e.target.value)}
              className="metricia-input tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="waistCmField" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Navel Waist Measurement
            </label>
            <div className="relative flex items-center">
              <input
                id="waistCmField"
                type="number"
                step="0.1"
                min="45"
                max="180"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                placeholder="81.5"
                className="metricia-input tabular-nums pr-11"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>
                cm
              </span>
            </div>
          </div>

          <label
            className="flex h-[46px] cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-xs font-semibold transition-colors"
            style={
              photosTaken
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : {
                    backgroundColor: 'var(--input)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border)',
                  }
            }
          >
            <input
              type="checkbox"
              checked={photosTaken}
              onChange={(e) => setPhotosTaken(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <Camera className="h-3.5 w-3.5" />
            <span>Progress Photos Taken</span>
          </label>
        </div>

        <div className="mt-3 flex justify-end">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleSaveWaist}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              color: 'var(--emerald-text)',
              border: '1px solid var(--emerald-border)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Save Bi-Weekly Check-In</span>
          </motion.button>
        </div>

        {checkins.length > 0 && (
          <div className="mt-4 space-y-2">
            {[...checkins].reverse().map((item) => (
              <div
                key={item.date}
                className="surface-inset tabular-nums flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  <strong style={{ color: 'var(--text)' }}>{formatFriendlyDate(item.date)}</strong>
                  <span className="font-mono-num font-bold" style={{ color: 'var(--emerald-text)' }}>
                    {item.waistCm.toFixed(1)} cm
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={
                      item.photosTaken
                        ? { backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }
                        : { backgroundColor: 'var(--pill)', color: 'var(--muted)' }
                    }
                  >
                    {item.photosTaken ? '📸 Photos: Yes' : 'Photos: No'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteWaistCheckIn(item.date)}
                    aria-label="Delete waist check-in"
                    className="cursor-pointer rounded-lg p-1.5 transition-colors hover:opacity-80"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.section>

      {/* Import, Export & Backup Data */}
      <motion.section variants={ITEM} className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight">Import, Export &amp; Backup Data</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Full ownership of your data — sync Cronometer CSVs or download offline backups anytime
            </p>
          </div>
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={
              persistent
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : {
                    backgroundColor: 'var(--amber-soft)',
                    color: 'var(--amber)',
                    border: '1px solid var(--amber-border)',
                  }
            }
          >
            {persistent ? '● localStorage Active' : '● Session Mode (Use JSON Backup)'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors"
            style={{
              backgroundColor: 'var(--sky-soft)',
              color: 'var(--sky)',
              border: '1px solid var(--sky-border)',
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Cronometer CSV</span>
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

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onExportCsv}
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold"
            style={{
              backgroundColor: 'var(--pill)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Data (CSV)</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onExportJson}
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold"
            style={{
              backgroundColor: 'var(--pill)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
            }}
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>Export Backup (JSON)</span>
          </motion.button>

          <label
            className="flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold"
            style={{
              backgroundColor: 'var(--pill)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Restore JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJsonFile(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </motion.section>
    </motion.div>
  );
}
