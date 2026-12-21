import { useState } from 'react';
import { motion } from 'motion/react';
import { formatFriendlyDate, formatShortDate } from '../lib/dates';
import type { WeightSeriesPoint } from '../types/metricia';

interface WeightTrendChartProps {
  series: WeightSeriesPoint[];
  startWeight: number;
}

export function WeightTrendChart({ series, startWeight }: WeightTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div
        className="surface-inset flex flex-col items-center justify-center rounded-2xl px-6 py-11 text-center"
        style={{ borderStyle: 'dashed' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
          No morning weigh-ins logged yet
        </p>
        <p className="mt-1 max-w-md text-xs" style={{ color: 'var(--muted)' }}>
          Record your empty-stomach Morning Weight in <strong>Today&apos;s Log</strong> to unlock your daily plot and
          smooth 7-day rolling trend curve.
        </p>
      </div>
    );
  }

  const W = 860;
  const H = 275;
  const padL = 48;
  const padR = 22;
  const padT = 20;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = [startWeight];
  for (const p of series) {
    allVals.push(p.weight, p.rollingAvg);
  }
  let minY = Math.min(...allVals) - 0.6;
  let maxY = Math.max(...allVals) + 0.6;
  if (maxY - minY < 2.0) {
    const mid = (maxY + minY) / 2;
    minY = mid - 1.0;
    maxY = mid + 1.0;
  }

  const xFor = (i: number) => (series.length === 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW);
  const yFor = (val: number) => padT + ((maxY - val) / (maxY - minY)) * plotH;

  const ticks = [0, 1, 2, 3, 4].map((t) => {
    const v = minY + ((maxY - minY) * t) / 4;
    return { v, y: yFor(v) };
  });

  const yStart = yFor(startWeight);
  const labelStep = Math.max(1, Math.ceil(series.length / 7));

  const rawPathD = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.weight).toFixed(1)}`)
    .join(' ');

  const avgPathD = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.rollingAvg).toFixed(1)}`)
    .join(' ');

  const areaPathD =
    series.length > 1
      ? `${avgPathD} L ${xFor(series.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const activeX = hoverIdx !== null ? xFor(hoverIdx) : 0;

  return (
    <div className="relative select-none pt-1">
      {/* Floating Hover Readout Pill */}
      {activePoint && hoverIdx !== null && (
        <div
          className="surface-card pointer-events-none mb-2 flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-xs"
          style={{ borderColor: 'var(--sky-border)' }}
        >
          <span className="font-bold" style={{ color: 'var(--text)' }}>
            {formatFriendlyDate(activePoint.date)}
          </span>
          <div className="tabular-nums flex flex-wrap items-center gap-3">
            <span style={{ color: 'var(--text-secondary)' }}>
              Morning: <strong style={{ color: 'var(--text)' }}>{activePoint.weight.toFixed(1)} kg</strong>
            </span>
            <span style={{ color: 'var(--sky)' }}>
              7-Day Avg: <strong>{activePoint.rollingAvg.toFixed(2)} kg</strong>
            </span>
            {activePoint.calories !== null && (
              <span style={{ color: 'var(--muted)' }}>{activePoint.calories.toLocaleString()} kcal</span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="rollingAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--sky-line)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--sky-line)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Grid */}
        {ticks.map((tk, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              y1={tk.y}
              x2={W - padR}
              y2={tk.y}
              stroke="var(--chart-grid)"
              strokeWidth="1"
            />
            <text
              x={padL - 9}
              y={tk.y + 4}
              textAnchor="end"
              fill="var(--muted)"
              fontSize="11.5"
              className="font-mono-num"
            >
              {tk.v.toFixed(1)}
            </text>
          </g>
        ))}

        {/* Starting Weight Dashed Baseline */}
        <line
          x1={padL}
          y1={yStart}
          x2={W - padR}
          y2={yStart}
          stroke="var(--amber)"
          strokeOpacity="0.65"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />

        {/* X-Axis Labels */}
        {series.map((pt, idx) => {
          if (idx % labelStep !== 0 && idx !== series.length - 1) return null;
          return (
            <text
              key={pt.date}
              x={xFor(idx)}
              y={H - 9}
              textAnchor="middle"
              fill="var(--muted)"
              fontSize="11.5"
              className="tabular-nums"
            >
              {formatShortDate(pt.date)}
            </text>
          );
        })}

        {/* Soft Area Fill under 7-Day Rolling Curve */}
        {series.length > 1 && <path d={areaPathD} fill="url(#rollingAreaGrad)" />}

        {/* Raw Daily Weight Dashed Polyline */}
        {series.length > 1 && (
          <path
            d={rawPathD}
            fill="none"
            stroke="var(--chart-raw)"
            strokeWidth="1.6"
            strokeDasharray="3 3"
          />
        )}

        {/* Animated 7-Day Rolling Average Line */}
        {series.length > 1 && (
          <motion.path
            d={avgPathD}
            fill="none"
            stroke="var(--sky-line)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          />
        )}

        {/* Vertical Crosshair Guide on Hover */}
        {hoverIdx !== null && (
          <line
            x1={activeX}
            y1={padT}
            x2={activeX}
            y2={padT + plotH}
            stroke="var(--sky-line)"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {/* Data Points & Hit Targets */}
        {series.map((pt, idx) => {
          const cx = xFor(idx);
          const cyRaw = yFor(pt.weight);
          const cyAvg = yFor(pt.rollingAvg);
          const isHovered = hoverIdx === idx;
          return (
            <g key={pt.date}>
              <circle cx={cx} cy={cyRaw} r={isHovered ? 5 : 3.6} fill="var(--chart-raw)" />
              <circle
                cx={cx}
                cy={cyAvg}
                r={isHovered ? 6.5 : 4.6}
                fill="var(--sky-line)"
                stroke="var(--card)"
                strokeWidth="2"
              />
              <circle
                cx={cx}
                cy={cyAvg}
                r="18"
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
