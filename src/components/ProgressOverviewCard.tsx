import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { WeightTrendChart, filterSeriesByRange, type ChartRangeId } from './WeightTrendChart';
import { computeWeightSeries } from '../lib/analytics';
import type { DailyLog } from '../types/metricia';

interface ProgressOverviewCardProps {
  logsAsc: DailyLog[];
  startWeight: number;
}

const RANGES: Array<Exclude<ChartRangeId, 'ALL'>> = ['1W', '1M', '3M', '1Y'];

export function ProgressOverviewCard({ logsAsc, startWeight }: ProgressOverviewCardProps) {
  const [range, setRange] = useState<Exclude<ChartRangeId, 'ALL'>>('1W');

  const fullSeries = useMemo(() => computeWeightSeries(logsAsc), [logsAsc]);
  const filteredSeries = useMemo(() => filterSeriesByRange(fullSeries, range), [fullSeries, range]);

  return (
    <section className="surface-card flex flex-col justify-between rounded-3xl p-4 lg:h-full lg:min-h-0 xl:p-5">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 sm:mb-1.5">
        <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
          >
            <TrendingUp className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
              Progress Overview
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
              Track your journey over time.
            </p>
          </div>
        </div>

        {/* 1W | 1M | 3M | 1Y Range Pills */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {RANGES.map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-all sm:text-[11.5px]"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--emerald)',
                        color: 'var(--cta-text)',
                        boxShadow: '0 4px 14px -2px var(--emerald-glow)',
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

      <div className="flex min-h-[140px] flex-col justify-center lg:flex-1 lg:min-h-0">
        <WeightTrendChart
          series={filteredSeries}
          startWeight={startWeight}
          compact
          showRawPoints={false}
          showStartBaseline={false}
        />
      </div>
    </section>
  );
}
