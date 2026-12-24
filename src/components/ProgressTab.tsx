import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  FileJson,
  Flame,
  Plus,
  Ruler,
  Scale,
  Shield,
  Trash2,
  TrendingDown,
  Upload,
} from 'lucide-react';
import { WeightTrendChart, filterSeriesByRange, type ChartRangeId } from './WeightTrendChart';
import { computeStreakInfo, computeWeightSeries, computeWoWTrend } from '../lib/analytics';
import { formatFriendlyDate, formatShortDate, todayLocalISO } from '../lib/dates';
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
  const [chartRange, setChartRange] = useState<ChartRangeId>('ALL');

  const fullSeries = useMemo(() => computeWeightSeries(logsAsc), [logsAsc]);
  const visibleSeries = useMemo(() => filterSeriesByRange(fullSeries, chartRange), [fullSeries, chartRange]);
  const streakInfo = useMemo(() => computeStreakInfo(logsMap), [logsMap]);
  const streak = streakInfo.count;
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
      photosTaken: false,
    });
    setWaistCm('');
  }

  return (
    <div className="flex flex-col gap-3.5 lg:h-full lg:min-h-0">
      {/* Top 4 Compact KPI Summary Cards */}
      <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <div className="surface-card flex min-w-0 flex-col justify-between rounded-3xl p-3.5 sm:px-4 sm:py-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] font-bold sm:text-xs" style={{ color: 'var(--muted)' }}>
              Current 7-Day Avg
            </span>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <Scale className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-mono-num mt-1.5 text-lg font-extrabold tracking-tight sm:text-xl">
            {latestPoint ? `${latestPoint.rollingAvg.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums truncate text-[10.5px] sm:text-[11px]" style={{ color: 'var(--muted)' }}>
            {latestPoint
              ? `Latest: ${latestPoint.weight.toFixed(1)} kg (${formatShortDate(latestPoint.date)})`
              : 'Log weigh-ins to track'}
          </span>
        </div>

        <div className="surface-card flex min-w-0 flex-col justify-between rounded-3xl p-3.5 sm:px-4 sm:py-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] font-bold sm:text-xs" style={{ color: 'var(--muted)' }}>
              Change vs. Start
            </span>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
          </div>
          <div
            className="font-mono-num mt-1.5 text-lg font-extrabold tracking-tight sm:text-xl"
            style={{
              color:
                totalDelta === null ? 'var(--text)' : totalDelta <= 0 ? 'var(--emerald-text)' : 'var(--amber)',
            }}
          >
            {totalDelta !== null ? `${totalDelta > 0 ? '+' : ''}${totalDelta.toFixed(1)} kg` : '—'}
          </div>
          <span className="tabular-nums truncate text-[10.5px] sm:text-[11px]" style={{ color: 'var(--muted)' }}>
            Baseline: {profile.startWeight.toFixed(1)} kg
          </span>
        </div>

        <div className="surface-card flex min-w-0 flex-col justify-between rounded-3xl p-3.5 sm:px-4 sm:py-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] font-bold sm:text-xs" style={{ color: 'var(--muted)' }}>
              Avg Daily Protein
            </span>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--lavender-soft)', color: 'var(--lavender)' }}
            >
              <Flame className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-mono-num mt-1.5 text-lg font-extrabold tracking-tight sm:text-xl">
            {avgProtein !== null ? `${avgProtein} g` : '—'}
          </div>
          <span className="tabular-nums truncate text-[10.5px] sm:text-[11px]" style={{ color: 'var(--muted)' }}>
            {avgProtein !== null
              ? `${Math.round((avgProtein / refProtTarget) * 100)}% of ${refProtTarget}g target`
              : `Target: ${refProtTarget} g / day`}
          </span>
        </div>

        <div className="surface-card flex min-w-0 flex-col justify-between rounded-3xl p-3.5 sm:px-4 sm:py-3.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] font-bold sm:text-xs" style={{ color: 'var(--muted)' }}>
              Logging Streak
            </span>
            <span
              title="3-Day Streak Saver: 1–2 inactive days preserves your streak; 3 straight inactive days resets to 0"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor:
                  streakInfo.state === 'saver_last_day'
                    ? 'var(--coral-soft)'
                    : streakInfo.state === 'saver_day1'
                      ? 'var(--amber-soft)'
                      : 'var(--emerald-soft)',
                color:
                  streakInfo.state === 'saver_last_day'
                    ? 'var(--coral)'
                    : streakInfo.state === 'saver_day1'
                      ? 'var(--amber)'
                      : 'var(--emerald)',
              }}
            >
              <Shield className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-mono-num mt-1.5 flex items-baseline gap-1.5 text-lg font-extrabold tracking-tight sm:text-xl">
            <span>
              {streak} {streak === 1 ? 'day' : 'days'}
            </span>
            {(streakInfo.state === 'saver_day1' || streakInfo.state === 'saver_last_day') && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-extrabold"
                style={
                  streakInfo.state === 'saver_last_day'
                    ? { backgroundColor: 'var(--coral-soft)', color: 'var(--coral)' }
                    : { backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }
                }
              >
                {streakInfo.state === 'saver_last_day' ? 'Last Day!' : 'Paused'}
              </span>
            )}
          </div>
          <span
            className="tabular-nums truncate text-[10.5px] sm:text-[11px]"
            style={{
              color:
                streakInfo.state === 'saver_last_day'
                  ? 'var(--coral)'
                  : streakInfo.state === 'saver_day1'
                    ? 'var(--amber)'
                    : 'var(--muted)',
            }}
          >
            {streakInfo.state === 'saver_last_day'
              ? 'Log today (2/2 saver days used)'
              : streakInfo.state === 'saver_day1'
                ? '3-day saver active (1d missed)'
                : streakInfo.state === 'broken' && streakInfo.previousStreakBeforeBreak > 0
                  ? `Reset after 3d off (was ${streakInfo.previousStreakBeforeBreak}d)`
                  : `3-day saver armed · ${logsAsc.length} logs`}
          </span>
        </div>
      </div>

      {/* Bento Grid: Left (Chart + Backups) | Right (WoW Trend + Waist Check-In) */}
      <div className="grid grid-cols-1 gap-3.5 lg:flex-1 lg:min-h-0 lg:grid-cols-12">
        {/* Left Column */}
        <div className="flex min-w-0 flex-col gap-3.5 lg:col-span-7 lg:min-h-0">
          {/* Morning Weight Trend Chart */}
          <section className="surface-card flex flex-col justify-between rounded-3xl p-4 lg:flex-1 lg:min-h-0 xl:p-5">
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

            <div className="mt-2 flex min-h-[175px] flex-col justify-center lg:my-auto lg:mt-0 lg:flex-1 lg:min-h-0">
              <WeightTrendChart series={visibleSeries} startWeight={profile.startWeight} />
            </div>
          </section>

          {/* Compact Import, Export & Backup Strip */}
          <section className="surface-card flex shrink-0 flex-col gap-2.5 rounded-3xl px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between xl:px-5">
            <div>
              <h2 className="text-xs font-extrabold sm:text-sm">Backups &amp; Sync</h2>
            </div>

            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-1.5">
              <label
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11.5px] font-bold sm:py-1.5"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  color: 'var(--emerald-text)',
                  border: '1px solid var(--emerald-border)',
                }}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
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
                className="surface-subcard flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11.5px] font-bold sm:py-1.5"
                style={{ color: 'var(--text)' }}
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={onExportJson}
                className="surface-subcard flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11.5px] font-bold sm:py-1.5"
                style={{ color: 'var(--text)' }}
              >
                <FileJson className="h-3.5 w-3.5 shrink-0" />
                <span>Backup JSON</span>
              </button>

              <label
                className="surface-subcard flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11.5px] font-bold sm:py-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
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
          </section>
        </div>

        {/* Right Column */}
        <div className="flex min-w-0 flex-col gap-3.5 lg:col-span-5 lg:min-h-0">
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
          <section className="surface-card flex flex-col rounded-3xl p-4 lg:flex-1 lg:min-h-0 xl:p-5">
            <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />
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
              <div className="col-span-7 min-w-0 sm:col-span-6">
                <input
                  type="date"
                  aria-label="Waist measurement date"
                  value={waistDate}
                  onChange={(e) => setWaistDate(e.target.value)}
                  className="metricia-input tabular-nums text-xs"
                  style={{ minHeight: '40px', padding: '6px 10px' }}
                />
              </div>
              <div className="relative col-span-5 flex min-w-0 items-center sm:col-span-6">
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
                  style={{ minHeight: '40px', padding: '6px 10px' }}
                />
                <span className="pointer-events-none absolute right-2.5 text-[10.5px] font-bold" style={{ color: 'var(--muted)' }}>
                  cm
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={handleSaveWaist}
              className="metricia-cta-btn mt-2.5 flex shrink-0 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold sm:py-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save Bi-Weekly Check-In</span>
            </motion.button>

            <div className="metricia-scroll mt-2.5 max-h-[220px] space-y-1.5 overflow-y-auto pr-1 lg:max-h-none lg:flex-1 lg:min-h-0">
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
