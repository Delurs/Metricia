import { useMemo, useState } from 'react';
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
import { WeightTrendChart, filterSeriesByRange, type ChartRangeId } from './WeightTrendChart';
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

const CHART_RANGES: ChartRangeId[] = ['1W', '1M', '3M', '1Y', 'ALL'];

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
  const [chartRange, setChartRange] = useState<ChartRangeId>('ALL');

  const fullSeries = useMemo(() => computeWeightSeries(logsAsc), [logsAsc]);
  const visibleSeries = useMemo(() => filterSeriesByRange(fullSeries, chartRange), [fullSeries, chartRange]);
  const streak = useMemo(() => computeStreak(logsMap), [logsMap]);
  const wow = useMemo(() => computeWoWTrend(logsAsc, profile), [logsAsc, profile]);

  const latestPoint = fullSeries.length > 0 ? fullSeries[fullSeries.length - 1] : null;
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
    <div className="flex h-full min-h-0 flex-col gap-3.5">
      {/* Top 4 Compact KPI Summary Cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card flex flex-col justify-between rounded-3xl px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              Current 7-Day Avg
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <Scale className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-mono-num mt-1.5 text-xl font-extrabold tracking-tight">
            {latestPoint ? `${latestPoint.rollingAvg.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
            {latestPoint
              ? `Latest: ${latestPoint.weight.toFixed(1)} kg (${formatShortDate(latestPoint.date)})`
              : 'Log weigh-ins to track'}
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-3xl px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              Change vs. Start
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
          </div>
          <div
            className="font-mono-num mt-1.5 text-xl font-extrabold tracking-tight"
            style={{
              color:
                totalDelta === null ? 'var(--text)' : totalDelta <= 0 ? 'var(--emerald-text)' : 'var(--amber)',
            }}
          >
            {totalDelta !== null ? `${totalDelta > 0 ? '+' : ''}${totalDelta.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
            Baseline: {profile.startWeight.toFixed(1)} kg
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-3xl px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              Avg Daily Protein
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--lavender-soft)', color: 'var(--lavender)' }}
            >
              <Flame className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-mono-num mt-1.5 text-xl font-extrabold tracking-tight">
            {avgProtein !== null ? `${avgProtein} g` : '—'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
            {avgProtein !== null
              ? `${Math.round((avgProtein / refProtTarget) * 100)}% of ${refProtTarget}g target`
              : `Target: ${refProtTarget} g / day`}
          </span>
        </div>

        <div className="surface-card flex flex-col justify-between rounded-3xl px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              Logging Streak
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--amber-soft)' }}
            >
              <span className="text-xs">🔥</span>
            </span>
          </div>
          <div className="font-mono-num mt-1.5 text-xl font-extrabold tracking-tight">
            {streak} {streak === 1 ? 'day' : 'days'}
          </div>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
            {logsAsc.length} total {logsAsc.length === 1 ? 'entry' : 'entries'} saved
          </span>
        </div>
      </div>

      {/* Single-Screen Bento Grid: Left (Chart + Backups) | Right (WoW Trend + Waist Check-In) */}
      <div className="grid flex-1 min-h-0 grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col gap-3.5 lg:col-span-7">
          {/* Morning Weight Trend Chart */}
          <section className="surface-card flex flex-1 min-h-0 flex-col justify-between rounded-3xl p-4 xl:p-5">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-extrabold tracking-tight sm:text-base">Morning Weight Trend</h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                  <span className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    <span className="inline-block h-1 w-3.5 rounded-full" style={{ backgroundColor: 'var(--emerald)' }} />
                    7d Avg
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--chart-raw)' }} />
                    Daily
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-3.5" style={{ backgroundColor: 'var(--amber)' }} />
                    {profile.startWeight.toFixed(1)} kg Start
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {CHART_RANGES.map((r) => {
                  const active = chartRange === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setChartRange(r)}
                      className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-all"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--emerald)',
                              color: 'var(--cta-text)',
                            }
                          : {
                              backgroundColor: 'var(--card-inner)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border)',
                            }
                      }
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-auto flex flex-1 min-h-0 flex-col justify-center">
              <WeightTrendChart series={visibleSeries} startWeight={profile.startWeight} />
            </div>
          </section>

          {/* Compact Import, Export & Backup Strip */}
          <section className="surface-card flex shrink-0 flex-wrap items-center justify-between gap-2.5 rounded-3xl px-4 py-3.5 xl:px-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-extrabold sm:text-sm">Backups &amp; Sync</h2>
                <span
                  className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                  style={
                    persistent
                      ? { backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }
                      : { backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }
                  }
                >
                  {persistent ? '● localStorage' : '● Session'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <label
                className="flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  color: 'var(--emerald-text)',
                  border: '1px solid var(--emerald-border)',
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Cronometer CSV</span>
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

              <button
                type="button"
                onClick={onExportCsv}
                className="surface-subcard flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold"
                style={{ color: 'var(--text)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={onExportJson}
                className="surface-subcard flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold"
                style={{ color: 'var(--text)' }}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>Backup JSON</span>
              </button>

              <label
                className="surface-subcard flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Restore</span>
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
          </section>
        </div>

        {/* Right Column */}
        <div className="flex min-h-0 flex-col gap-3.5 lg:col-span-5">
          {/* Week-over-Week Trend Check */}
          <section className="surface-card shrink-0 rounded-3xl p-4 xl:p-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-extrabold tracking-tight">Week-over-Week Check</h2>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={
                  wow.tone === 'green'
                    ? { backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }
                    : wow.tone === 'blue'
                      ? { backgroundColor: 'var(--sky-soft)', color: 'var(--sky)' }
                      : wow.tone === 'amber'
                        ? { backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }
                        : wow.tone === 'coral'
                          ? { backgroundColor: 'var(--coral-soft)', color: 'var(--coral)' }
                          : { backgroundColor: 'var(--pill)', color: 'var(--muted)' }
                }
              >
                {wow.badgeLabel}
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-3 gap-2">
              <div className="surface-subcard rounded-xl p-2.5">
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--muted)' }}>
                  Last 7d
                </div>
                <div className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-sm">
                  {wow.currWeightAvg !== null ? `${wow.currWeightAvg.toFixed(1)} kg` : '—'}
                </div>
              </div>
              <div className="surface-subcard rounded-xl p-2.5">
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--muted)' }}>
                  Prev 7d
                </div>
                <div className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-sm">
                  {wow.prevWeightAvg !== null ? `${wow.prevWeightAvg.toFixed(1)} kg` : '—'}
                </div>
              </div>
              <div className="surface-subcard rounded-xl p-2.5">
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--muted)' }}>
                  Pace
                </div>
                <div className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-sm" style={{ color: 'var(--emerald-text)' }}>
                  {wow.weeklyDeltaKg !== null
                    ? `${wow.weeklyDeltaKg > 0 ? '+' : ''}${wow.weeklyDeltaKg.toFixed(2)}/wk`
                    : 'Pending'}
                </div>
              </div>
            </div>

            <p className="surface-inset rounded-xl px-3 py-2 text-[11.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {wow.advice}
            </p>
          </section>

          {/* Every-2-Weeks Waist Calibration Check */}
          <section className="surface-card flex flex-1 min-h-0 flex-col rounded-3xl p-4 xl:p-5">
            <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
                <h2 className="text-[15px] font-extrabold tracking-tight">Bi-Weekly Waist Check</h2>
              </div>
              <span
                className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--card-inner)', color: 'var(--emerald-text)' }}
              >
                {latestWaist
                  ? waistDelta !== null && checkins.length > 1
                    ? `${latestWaist.waistCm.toFixed(1)} cm (${waistDelta > 0 ? '+' : ''}${waistDelta.toFixed(1)})`
                    : `${latestWaist.waistCm.toFixed(1)} cm`
                  : 'Every 14d'}
              </span>
            </div>

            <div className="grid shrink-0 grid-cols-12 items-center gap-2">
              <div className="col-span-5">
                <input
                  type="date"
                  aria-label="Waist measurement date"
                  value={waistDate}
                  onChange={(e) => setWaistDate(e.target.value)}
                  className="metricia-input tabular-nums text-xs"
                  style={{ minHeight: '36px', padding: '5px 8px' }}
                />
              </div>
              <div className="relative col-span-4 flex items-center">
                <input
                  type="number"
                  step="0.1"
                  min="45"
                  max="180"
                  aria-label="Navel waist in cm"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="81.5"
                  className="metricia-input tabular-nums pr-8 text-xs"
                  style={{ minHeight: '36px', padding: '5px 8px' }}
                />
                <span className="pointer-events-none absolute right-2.5 text-[10.5px] font-bold" style={{ color: 'var(--muted)' }}>
                  cm
                </span>
              </div>
              <label
                title="Progress Photos Taken"
                className="col-span-3 flex h-[36px] cursor-pointer items-center justify-center gap-1 rounded-xl text-[11px] font-semibold"
                style={{
                  backgroundColor: photosTaken ? 'var(--emerald-soft)' : 'var(--input)',
                  color: photosTaken ? 'var(--emerald-text)' : 'var(--muted)',
                  border: `1px solid ${photosTaken ? 'var(--emerald-border)' : 'var(--border)'}`,
                }}
              >
                <input
                  type="checkbox"
                  checked={photosTaken}
                  onChange={(e) => setPhotosTaken(e.target.checked)}
                  className="hidden"
                />
                <Camera className="h-3.5 w-3.5" />
                <span>Photo</span>
              </label>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={handleSaveWaist}
              className="metricia-cta-btn mt-2.5 flex shrink-0 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save Bi-Weekly Check-In</span>
            </motion.button>

            <div className="metricia-scroll mt-2.5 flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1">
              {checkins.length === 0 ? (
                <p className="pt-2 text-center text-[11.5px]" style={{ color: 'var(--muted)' }}>
                  Measure navel waist every 2 weeks alongside morning weigh-ins.
                </p>
              ) : (
                [...checkins].reverse().map((item) => (
                  <div
                    key={item.date}
                    className="surface-subcard tabular-nums flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <strong style={{ color: 'var(--text)' }}>{formatFriendlyDate(item.date)}</strong>
                      <span className="font-mono-num font-bold" style={{ color: 'var(--emerald-text)' }}>
                        {item.waistCm.toFixed(1)} cm
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.photosTaken && <span title="Progress photos taken">📸</span>}
                      <button
                        type="button"
                        onClick={() => onDeleteWaistCheckIn(item.date)}
                        aria-label="Delete waist check-in"
                        className="cursor-pointer rounded p-1 hover:opacity-80"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
