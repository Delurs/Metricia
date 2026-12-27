import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { formatFriendlyDate, formatShortDate, parseLocalISO } from '../lib/dates';
import type { WeightSeriesPoint } from '../types/metricia';

export type ChartRangeId = '1W' | '1M' | '3M' | '1Y' | 'ALL';

interface WeightTrendChartProps {
  series: WeightSeriesPoint[];
  startWeight: number;
  compact?: boolean;
  showRawPoints?: boolean;
  showStartBaseline?: boolean;
}

/**
 * Generates a smooth monotone cubic SVG path through (x, y) coordinates
 * so weight curves render sleek and organic without overshooting data values.
 */
function buildSmoothSplinePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  const n = points.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const dxi = points[i + 1].x - points[i].x || 1;
    const dyi = points[i + 1].y - points[i].y;
    dx.push(dxi);
    dy.push(dyi);
    m.push(dyi / dxi);
  }

  const tangents: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((m[i - 1] + m[i]) / 2);
    }
  }
  tangents.push(m[n - 2]);

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const seg = dx[i] / 3;
    const cp1x = p0.x + seg;
    const cp1y = p0.y + tangents[i] * seg;
    const cp2x = p1.x - seg;
    const cp2y = p1.y - tangents[i + 1] * seg;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function filterSeriesByRange(series: WeightSeriesPoint[], range: ChartRangeId): WeightSeriesPoint[] {
  if (range === 'ALL' || series.length === 0) return series;
  const daysMap: Record<Exclude<ChartRangeId, 'ALL'>, number> = {
    '1W': 7,
    '1M': 30,
    '3M': 90,
    '1Y': 365,
  };
  const windowDays = daysMap[range];
  const latestTime = parseLocalISO(series[series.length - 1].date).getTime();
  const cutoff = latestTime - (windowDays - 1) * 24 * 60 * 60 * 1000;
  return series.filter((pt) => parseLocalISO(pt.date).getTime() >= cutoff);
}

function downsampleSeries(points: WeightSeriesPoint[], maxPoints: number): WeightSeriesPoint[] {
  if (points.length <= maxPoints) return points;
  const sampled: WeightSeriesPoint[] = [];
  const lastIdx = points.length - 1;
  for (let i = 0; i < maxPoints - 1; i++) {
    const idx = Math.round((i * lastIdx) / (maxPoints - 1));
    sampled.push(points[idx]);
  }
  sampled.push(points[lastIdx]);
  return sampled;
}

export function WeightTrendChart({
  series: rawSeries,
  startWeight,
  compact = false,
  showRawPoints = true,
  showStartBaseline = true,
}: WeightTrendChartProps) {
  const series = downsampleSeries(rawSeries, compact ? 60 : 120);
  const uid = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = compact ? 680 : 820;
  const H = compact ? 158 : 205;
  const padL = compact ? 48 : 52;
  const padR = 18;
  const padT = 14;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // Empty state: clean calibrated grid with starting baseline preview
  if (series.length === 0) {
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const hi = Math.ceil(startWeight + 2);
    const mid = Math.round(startWeight);
    const lo = Math.floor(startWeight - 2);
    const yMid = padT + plotH / 2;

    return (
      <div className="relative flex flex-col justify-center select-none lg:h-full lg:min-h-0">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`block w-full ${compact ? 'max-h-[155px]' : 'max-h-[210px]'}`}
        >
          <defs>
            <linearGradient id={`emptyGrad_${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--emerald)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[
            { label: `${hi} kg`, y: padT + 10 },
            { label: `${mid} kg`, y: yMid },
            { label: `${lo} kg`, y: padT + plotH - 10 },
          ].map((row, idx) => (
            <g key={idx}>
              <line x1={padL} y1={row.y} x2={W - padR} y2={row.y} stroke="var(--chart-grid)" strokeWidth="1" />
              <text
                x={padL - 10}
                y={row.y + 4}
                textAnchor="end"
                fill="var(--muted)"
                fontSize="11.5"
                className="font-mono-num"
              >
                {row.label}
              </text>
            </g>
          ))}

          {dayNames.map((day, idx) => {
            const x = padL + (idx / (dayNames.length - 1)) * plotW;
            return (
              <g key={day}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--chart-grid)" strokeWidth="1" />
                <text x={x} y={H - 8} textAnchor="middle" fill="var(--muted)" fontSize="11.5">
                  {day}
                </text>
              </g>
            );
          })}

          <path
            d={`M ${padL} ${yMid} L ${W - padR} ${yMid} L ${W - padR} ${padT + plotH} L ${padL} ${padT + plotH} Z`}
            fill={`url(#emptyGrad_${uid})`}
          />
          <line
            x1={padL}
            y1={yMid}
            x2={W - padR}
            y2={yMid}
            stroke="var(--emerald)"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeDasharray="6 6"
          />
          <circle cx={W - padR} cy={yMid} r="4.5" fill="var(--emerald)" />
        </svg>
      </div>
    );
  }

  const allVals = showStartBaseline ? [startWeight] : [];
  for (const p of series) {
    allVals.push(p.rollingAvg);
    if (showRawPoints) allVals.push(p.weight);
  }
  let minY = Math.min(...allVals) - 0.8;
  let maxY = Math.max(...allVals) + 0.8;
  if (maxY - minY < 2.4) {
    const mid = (maxY + minY) / 2;
    minY = mid - 1.2;
    maxY = mid + 1.2;
  }

  const xFor = (i: number) => (series.length === 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW);
  const yFor = (val: number) => padT + ((maxY - val) / (maxY - minY)) * plotH;

  const tickCount = compact ? 3 : 5;
  const ticks = Array.from({ length: tickCount }, (_, t) => {
    const v = minY + ((maxY - minY) * t) / (tickCount - 1);
    return { v, y: yFor(v) };
  });

  const yStart = yFor(startWeight);
  const labelStep = Math.max(1, Math.ceil(series.length / 7));

  const avgCoords = series.map((p, i) => ({
    x: xFor(i),
    y: yFor(compact ? p.weight : p.rollingAvg),
  }));
  const rawCoords = series.map((p, i) => ({
    x: xFor(i),
    y: yFor(p.weight),
  }));

  const smoothAvgPath = buildSmoothSplinePath(avgCoords);
  const rawPathD = rawCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPathD =
    series.length > 1
      ? `${smoothAvgPath} L ${avgCoords[avgCoords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${avgCoords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const activeX = hoverIdx !== null ? xFor(hoverIdx) : 0;

  return (
    <div className="relative select-none pt-1">
      {/* Hover / Tap Readout Pill */}
      {activePoint && hoverIdx !== null && (
        <div
          className="surface-subcard pointer-events-none mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-3 py-1.5 text-[11px] sm:gap-3 sm:px-3.5 sm:py-2 sm:text-xs"
          style={{ borderColor: 'var(--emerald-border)' }}
        >
          <span className="font-bold" style={{ color: 'var(--text)' }}>
            {formatFriendlyDate(activePoint.date)}
          </span>
          <div className="tabular-nums flex flex-wrap items-center gap-2 sm:gap-3">
            <span style={{ color: 'var(--text-secondary)' }}>
              Weight: <strong style={{ color: 'var(--text)' }}>{activePoint.weight.toFixed(1)} kg</strong>
            </span>
            <span style={{ color: 'var(--emerald-text)' }}>
              7d Avg: <strong>{activePoint.rollingAvg.toFixed(2)} kg</strong>
            </span>
            {activePoint.calories !== null && (
              <span style={{ color: 'var(--muted)' }}>{activePoint.calories.toLocaleString()} kcal</span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={`block w-full overflow-visible ${compact ? 'max-h-[155px]' : 'max-h-[210px]'}`}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`emeraldArea_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--emerald)" stopOpacity="0.30" />
            <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0.0" />
          </linearGradient>
          <filter id={`emeraldGlow_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Horizontal Grid & Y Labels */}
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
              x={padL - 10}
              y={tk.y + 4}
              textAnchor="end"
              fill="var(--muted)"
              fontSize="11.5"
              className="font-mono-num"
            >
              {compact ? `${Math.round(tk.v)} kg` : `${tk.v.toFixed(1)}`}
            </text>
          </g>
        ))}

        {/* Vertical Faint Grid + X-Axis Labels */}
        {series.map((pt, idx) => {
          if (idx % labelStep !== 0 && idx !== series.length - 1) return null;
          const x = xFor(idx);
          const dateLabel =
            compact && series.length <= 7
              ? parseLocalISO(pt.date).toLocaleDateString(undefined, { weekday: 'short' })
              : formatShortDate(pt.date);
          return (
            <g key={pt.date}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--chart-grid)" strokeWidth="1" />
              <text
                x={x}
                y={H - 8}
                textAnchor="middle"
                fill="var(--muted)"
                fontSize="11.5"
                className="tabular-nums"
              >
                {dateLabel}
              </text>
            </g>
          );
        })}

        {/* Optional Starting Weight Baseline */}
        {showStartBaseline && yStart >= padT && yStart <= padT + plotH && (
          <line
            x1={padL}
            y1={yStart}
            x2={W - padR}
            y2={yStart}
            stroke="var(--amber)"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeDasharray="5 5"
          />
        )}

        {/* Emerald Area Fill */}
        {series.length > 1 && <path d={areaPathD} fill={`url(#emeraldArea_${uid})`} />}

        {/* Single-point subtle horizontal anchor line */}
        {series.length === 1 && (
          <line
            x1={padL}
            y1={avgCoords[0].y}
            x2={W - padR}
            y2={avgCoords[0].y}
            stroke="var(--emerald)"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
        )}

        {/* Optional Raw Daily Weight Dashed Polyline (in Detailed Progress Tab) */}
        {showRawPoints && !compact && series.length > 1 && (
          <path
            d={rawPathD}
            fill="none"
            stroke="var(--chart-raw)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {/* Smooth Glowing Emerald Curve */}
        {series.length > 1 && (
          <motion.path
            key={`${series.length}_${series[0]?.date}_${series[series.length - 1]?.date}`}
            d={smoothAvgPath}
            fill="none"
            stroke="var(--emerald)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={`url(#emeraldGlow_${uid})`}
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          />
        )}

        {/* Hover Vertical Crosshair */}
        {hoverIdx !== null && (
          <line
            x1={activeX}
            y1={padT}
            x2={activeX}
            y2={padT + plotH}
            stroke="var(--emerald)"
            strokeOpacity="0.4"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        )}

        {/* Glowing Nodes & Hit Targets */}
        {series.map((pt, idx) => {
          const cx = avgCoords[idx].x;
          const cy = avgCoords[idx].y;
          const cyRaw = rawCoords[idx].y;
          const isHovered = hoverIdx === idx;
          const isLast = idx === series.length - 1;
          return (
            <g key={pt.date}>
              {showRawPoints && !compact && (
                <circle cx={cx} cy={cyRaw} r={isHovered ? 4.5 : 3.2} fill="var(--chart-raw)" />
              )}
              {(isLast || isHovered) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 11 : 9}
                  fill="var(--emerald)"
                  fillOpacity="0.24"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 6 : isLast ? 5.2 : 4.4}
                fill={isLast ? '#ffffff' : 'var(--emerald)'}
                stroke="var(--emerald)"
                strokeWidth={isLast ? '2.6' : '1.8'}
              />
              <circle
                cx={cx}
                cy={cy}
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
