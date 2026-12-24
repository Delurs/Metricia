import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Check, ChevronDown, Dumbbell, Flame, Moon, Shield, Utensils } from 'lucide-react';
import { computeStreakInfo } from '../lib/analytics';
import { parseLocalISO, todayLocalISO } from '../lib/dates';
import type { DailyLog } from '../types/metricia';

type SummaryWindow = 'week' | 'fortnight' | 'month' | 'all';

const WINDOW_OPTIONS: Array<{ id: SummaryWindow; label: string; days: number | null }> = [
  { id: 'week', label: 'This Week', days: 7 },
  { id: 'fortnight', label: 'Last 14 Days', days: 14 },
  { id: 'month', label: 'This Month', days: 30 },
  { id: 'all', label: 'All Time', days: null },
];

interface FitnessSummaryCardProps {
  logsAsc: DailyLog[];
  logsMap: Record<string, DailyLog>;
}

export function FitnessSummaryCard({ logsAsc, logsMap }: FitnessSummaryCardProps) {
  const uid = useId().replace(/:/g, '');
  const [windowId, setWindowId] = useState<SummaryWindow>('week');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [menuOpen]);

  const streakInfo = useMemo(() => computeStreakInfo(logsMap), [logsMap]);
  const streak = streakInfo.count;

  const activeWindowOption = WINDOW_OPTIONS.find((w) => w.id === windowId) ?? WINDOW_OPTIONS[0];

  const metrics = useMemo(() => {
    const opt = activeWindowOption;
    const todayMs = parseLocalISO(todayLocalISO()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    const scopedLogs =
      opt.days === null
        ? logsAsc
        : logsAsc.filter((log) => {
            const diff = Math.round((todayMs - parseLocalISO(log.date).getTime()) / dayMs);
            return diff >= 0 && diff < opt.days!;
          });

    const macroDays = scopedLogs.filter(
      (l) =>
        (l.calories !== null && l.calories > 0) ||
        (l.protein !== null && l.protein > 0),
    ).length;

    const workoutsCount = scopedLogs.filter(
      (l) =>
        l.session !== 'Rest Day' ||
        (l.cardioMode !== 'Rest' && l.cardioDuration !== null && l.cardioDuration > 0),
    ).length;

    const sleepVals = scopedLogs
      .map((l) => l.sleepHours)
      .filter((v): v is number => typeof v === 'number' && v > 0);

    const avgSleep =
      sleepVals.length > 0
        ? sleepVals.reduce((sum, s) => sum + s, 0) / sleepVals.length
        : 7.5;

    const targetDays = opt.days ?? Math.max(7, logsAsc.length || 7);
    if (scopedLogs.length === 0) {
      return {
        macroDays: 0,
        workoutsCount: 0,
        avgSleep: 7.5,
        ringPct: logsAsc.length > 0 ? 24 : 16,
        ringTopText: logsAsc.length > 0 ? 'Keep' : 'Ready to',
        ringBottomText: logsAsc.length > 0 ? 'Going!' : 'Track!',
      };
    }

    const logConsistency = Math.min(1, scopedLogs.length / Math.min(7, targetDays));
    const macroRatio = Math.min(1, macroDays / Math.max(1, scopedLogs.length));
    const workoutRatio = Math.min(1, workoutsCount / Math.max(1, Math.round(Math.min(7, targetDays) * 0.55)));
    const sleepRatio = Math.min(1, avgSleep / 7.5);

    const rawScore = Math.round(
      (logConsistency * 0.4 + macroRatio * 0.25 + workoutRatio * 0.2 + sleepRatio * 0.15) * 100,
    );
    const ringPct = Math.max(18, Math.min(100, rawScore));

    const ringTopText = ringPct >= 70 ? 'Great' : ringPct >= 45 ? 'Solid' : 'Building';
    const ringBottomText = ringPct >= 70 ? 'Progress!' : ringPct >= 45 ? 'Momentum!' : 'Habit!';

    return {
      macroDays,
      workoutsCount,
      avgSleep,
      ringPct,
      ringTopText,
      ringBottomText,
    };
  }, [logsAsc, activeWindowOption]);

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - metrics.ringPct / 100);

  return (
    <section className="surface-card relative flex flex-col justify-between overflow-hidden rounded-3xl p-4 lg:h-full lg:min-h-0 xl:p-5">
      {/* Card Header */}
      <div className="relative z-20 flex shrink-0 items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
          >
            <BarChart3 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
              Your Fitness Summary
            </h3>
            <p className="mt-0.5 text-[11.5px] leading-snug" style={{ color: 'var(--muted)' }}>
              Stay on track with your fitness journey.
            </p>
          </div>
        </div>

        {/* Custom Animated Period Dropdown Pill */}
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors sm:px-3.5"
            style={{
              backgroundColor: 'var(--card-inner)',
              color: 'var(--text)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <span>{activeWindowOption.label}</span>
            <ChevronDown className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                transition={{ duration: 0.14 }}
                role="listbox"
                className="surface-card absolute right-0 top-full z-30 mt-1.5 min-w-[144px] rounded-2xl p-1.5 shadow-xl"
              >
                {WINDOW_OPTIONS.map((opt) => {
                  const selected = opt.id === windowId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setWindowId(opt.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--emerald-soft)' : 'transparent',
                        color: selected ? 'var(--emerald-text)' : 'var(--text-secondary)',
                      }}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Ring + 4 Telemetry Rows */}
      <div className="relative z-10 mt-3 grid grid-cols-1 items-center gap-4 min-[360px]:grid-cols-[112px_minmax(0,1fr)] sm:mt-0 sm:grid-cols-12 sm:pt-2 lg:my-auto lg:flex-1 lg:min-h-0">
        {/* Glowing Circular Progress Ring */}
        <div className="flex items-center justify-center sm:col-span-5">
          <div className="relative flex h-[112px] w-[112px] items-center justify-center sm:h-[132px] sm:w-[132px] xl:h-[144px] xl:w-[144px]">
            <svg
              viewBox="0 0 156 156"
              className="h-full w-full -rotate-90 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`ringGrad_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#64F2B7" />
                  <stop offset="55%" stopColor="#2CE098" />
                  <stop offset="100%" stopColor="#149F6E" />
                </linearGradient>
              </defs>
              <circle
                cx="78"
                cy="78"
                r={radius}
                fill="none"
                stroke="var(--track)"
                strokeWidth="12"
              />
              <motion.circle
                cx="78"
                cy="78"
                r={radius}
                fill="none"
                stroke={`url(#ringGrad_${uid})`}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  filter: 'drop-shadow(0 0 8px var(--emerald-glow))',
                }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <Dumbbell className="mb-1 h-5 w-5 sm:mb-1.5 sm:h-6 sm:w-6" style={{ color: 'var(--text)' }} />
              <span className="text-xs font-extrabold leading-tight sm:text-[14px]" style={{ color: 'var(--text)' }}>
                {metrics.ringTopText}
                <br />
                {metrics.ringBottomText}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="min-w-0 space-y-2.5 sm:col-span-7 sm:space-y-3.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Flame className="h-4 w-4 shrink-0" style={{ color: '#fb923c' }} />
              <span>Activity Streak</span>
            </span>
            <span className="flex items-center gap-1.5">
              {(streakInfo.state === 'saver_day1' || streakInfo.state === 'saver_last_day') && (
                <span
                  title="3-Day Streak Saver active: up to 2 inactive days preserves your streak; 3 straight inactive days resets it."
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                  style={
                    streakInfo.state === 'saver_last_day'
                      ? { backgroundColor: 'var(--coral-soft)', color: 'var(--coral)' }
                      : { backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }
                  }
                >
                  <Shield className="h-2.5 w-2.5" />
                  <span>{streakInfo.state === 'saver_last_day' ? 'Last Day' : 'Saver'}</span>
                </span>
              )}
              {streak > 0 && (streakInfo.state === 'logged_today' || streakInfo.state === 'active') && (
                <span
                  title="Protected by 3-Day Streak Saver (inactive for 1–2 days continues count; 3 days straight resets)"
                  className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                >
                  <Shield className="h-2.5 w-2.5" />
                  <span>3d</span>
                </span>
              )}
              <strong className="tabular-nums font-extrabold" style={{ color: 'var(--text)' }}>
                {streak} {streak === 1 ? 'day' : 'days'}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Utensils className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />
              <span>Meals Logged</span>
            </span>
            <strong className="tabular-nums font-extrabold" style={{ color: 'var(--text)' }}>
              {metrics.macroDays} {metrics.macroDays === 1 ? 'day' : 'days'}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Dumbbell className="h-4 w-4 shrink-0" style={{ color: 'var(--lavender)' }} />
              <span>Workouts</span>
            </span>
            <strong className="tabular-nums font-extrabold" style={{ color: 'var(--text)' }}>
              {metrics.workoutsCount} {metrics.workoutsCount === 1 ? 'session' : 'sessions'}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Moon className="h-4 w-4 shrink-0" style={{ color: 'var(--lavender)' }} />
              <span>Recovery</span>
            </span>
            <strong className="tabular-nums font-extrabold" style={{ color: 'var(--text)' }}>
              {metrics.avgSleep.toFixed(1)} hrs
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}
