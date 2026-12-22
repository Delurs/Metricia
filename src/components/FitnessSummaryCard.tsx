import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Check, ChevronDown, Dumbbell, Flame, Moon, Utensils } from 'lucide-react';
import { computeStreak } from '../lib/analytics';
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

  const streak = useMemo(() => computeStreak(logsMap), [logsMap]);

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
    <section className="surface-card relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-3xl p-4 xl:p-5">
      {/* Subtle Decorative Bottom Wave matching Mockup */}
      <svg
        viewBox="0 0 460 110"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full"
      >
        <path
          d="M0 75C110 105 235 28 360 54C408 64 438 78 460 88V110H0V75Z"
          fill="var(--wave-secondary)"
        />
      </svg>

      {/* Card Header */}
      <div className="relative z-20 flex shrink-0 flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
          >
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
              Your Fitness Summary
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
              Stay on track with your fitness journey.
            </p>
          </div>
        </div>

        {/* Custom Animated Period Dropdown Pill */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            className="flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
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
      <div className="relative z-10 my-auto grid flex-1 min-h-0 grid-cols-1 items-center gap-4 pt-2 sm:grid-cols-12">
        {/* Glowing Circular Progress Ring */}
        <div className="flex items-center justify-center sm:col-span-5">
          <div className="relative flex h-[132px] w-[132px] items-center justify-center xl:h-[144px] xl:w-[144px]">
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
              <Dumbbell className="mb-1.5 h-6 w-6" style={{ color: 'var(--text)' }} />
              <span className="text-[14px] font-extrabold leading-tight" style={{ color: 'var(--text)' }}>
                {metrics.ringTopText}
                <br />
                {metrics.ringBottomText}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="space-y-3.5 sm:col-span-7">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
            <span className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Flame className="h-4 w-4 shrink-0" style={{ color: '#fb923c' }} />
              <span>Activity Streak</span>
            </span>
            <strong className="tabular-nums font-extrabold" style={{ color: 'var(--text)' }}>
              {streak} {streak === 1 ? 'day' : 'days'}
            </strong>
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
