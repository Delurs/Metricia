import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Clock, Dumbbell, HeartPulse, Utensils } from 'lucide-react';
import { formatShortDate, todayLocalISO } from '../lib/dates';
import type { DailyLog } from '../types/metricia';

interface RecentActivityCardProps {
  logsAsc: DailyLog[];
  onViewAll: () => void;
  onSelectDate: (dateISO: string) => void;
}

interface ActivityItem {
  id: string;
  dateISO: string | null;
  dateLabel: string;
  icon: 'check' | 'lift' | 'nutrition' | 'cardio';
  summary: string;
}

export function RecentActivityCard({ logsAsc, onViewAll, onSelectDate }: RecentActivityCardProps) {
  const items = useMemo<ActivityItem[]>(() => {
    const todayISO = todayLocalISO();
    const recentLogs = [...logsAsc].reverse().slice(0, 4);

    if (recentLogs.length === 0) {
      const shortToday = formatShortDate(todayISO);
      return [
        {
          id: 'empty_1',
          dateISO: todayISO,
          dateLabel: `Today, ${shortToday}`,
          icon: 'check',
          summary: 'Ready for your daily check-in',
        },
        {
          id: 'empty_2',
          dateISO: todayISO,
          dateLabel: 'Hevy Sync',
          icon: 'lift',
          summary: 'Paste sets or 1-click Anterior preset',
        },
        {
          id: 'empty_3',
          dateISO: todayISO,
          dateLabel: 'Macros',
          icon: 'nutrition',
          summary: 'Cronometer CSV & food lookup ready',
        },
      ];
    }

    return recentLogs.slice(0, 3).map((entry) => {
      const short = formatShortDate(entry.date);
      const dateLabel = entry.date === todayISO ? `Today, ${short}` : short;

      if (entry.session !== 'Rest Day') {
        const exCount = entry.exercises?.length ?? 0;
        return {
          id: entry.date,
          dateISO: entry.date,
          dateLabel,
          icon: 'lift',
          summary:
            exCount > 0
              ? `${entry.session} workout (${exCount} ${exCount === 1 ? 'exercise' : 'exercises'})`
              : `${entry.session} workout logged`,
        };
      }

      if (entry.calories !== null && entry.calories > 0) {
        return {
          id: entry.date,
          dateISO: entry.date,
          dateLabel,
          icon: 'nutrition',
          summary: `Nutrition logged · ${entry.calories.toLocaleString()} kcal`,
        };
      }

      if (entry.cardioMode !== 'Rest' && entry.cardioDuration) {
        return {
          id: entry.date,
          dateISO: entry.date,
          dateLabel,
          icon: 'cardio',
          summary: `${entry.cardioMode} · ${entry.cardioDuration}m${entry.inZone2 ? ' (Zone 2)' : ''}`,
        };
      }

      return {
        id: entry.date,
        dateISO: entry.date,
        dateLabel,
        icon: 'check',
        summary:
          entry.morningWeight !== null
            ? `Daily log completed · ${entry.morningWeight.toFixed(1)} kg`
            : 'Daily log completed',
      };
    });
  }, [logsAsc]);

  function renderIcon(kind: ActivityItem['icon']) {
    switch (kind) {
      case 'lift':
        return <Dumbbell className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />;
      case 'nutrition':
        return <Utensils className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />;
      case 'cardio':
        return <HeartPulse className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />;
      default:
        return <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />;
    }
  }

  return (
    <section className="surface-card flex flex-col justify-between rounded-3xl p-4 lg:h-full lg:min-h-0 xl:p-5">
      {/* Header */}
      <div className="mb-2.5 flex shrink-0 items-start justify-between gap-3 sm:mb-2">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
          >
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
              Recent Activity
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
              Your latest logs and updates.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="flex shrink-0 cursor-pointer items-center gap-1 pt-0.5 text-xs font-extrabold transition-opacity hover:opacity-80"
          style={{ color: 'var(--emerald-text)' }}
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Connected Vertical Timeline */}
      <div className="relative flex flex-col justify-center pl-1 lg:my-auto lg:flex-1 lg:min-h-0">
        {/* Vertical Timeline Spine */}
        {items.length > 1 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-[9px] top-3 w-[2px]"
            style={{ backgroundColor: 'var(--emerald-border)', opacity: 0.55 }}
          />
        )}

        <div className="space-y-2.5 xl:space-y-3">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => item.dateISO && onSelectDate(item.dateISO)}
              className="group relative flex w-full cursor-pointer items-center gap-3 rounded-xl py-1 pr-1 text-left transition-colors hover:opacity-95 sm:gap-3.5 sm:pr-2"
            >
              {/* Timeline Glowing Dot */}
              <span
                className="relative z-10 flex h-3 w-3 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--emerald)',
                  boxShadow: '0 0 10px var(--emerald-glow)',
                }}
              />

              {/* Desktop Date Column */}
              <span
                className="tabular-nums hidden w-28 shrink-0 text-xs font-semibold sm:inline-block"
                style={{ color: 'var(--text-secondary)' }}
              >
                {item.dateLabel}
              </span>

              {/* Activity Icon + Description (stacks date cleanly on mobile) */}
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--emerald-soft)' }}
                >
                  {renderIcon(item.icon)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col sm:block">
                  <span
                    className="tabular-nums text-[11px] font-semibold sm:hidden"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.dateLabel}
                  </span>
                  <span
                    className="truncate text-xs font-semibold group-hover:underline sm:text-[13px]"
                    style={{ color: 'var(--text)' }}
                  >
                    {item.summary}
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
