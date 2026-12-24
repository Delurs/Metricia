import { useEffect, useState } from 'react';
import { Activity, ChevronRight, Flame, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { FatBurnSnapshot } from '../lib/fatBurnEngine';

interface FatBurnInsightPanelProps {
  snapshot: FatBurnSnapshot;
  dateKey: string;
}

export function FatBurnInsightPanel({ snapshot, dateKey }: FatBurnInsightPanelProps) {
  const allNotes = [snapshot.primaryInsightText, ...snapshot.scienceNotes.filter((n) => n !== snapshot.primaryInsightText)];
  const [noteIdx, setNoteIdx] = useState(0);

  useEffect(() => {
    setNoteIdx(0);
  }, [dateKey, snapshot.primaryInsightTag]);

  const safeIdx = noteIdx % Math.max(1, allNotes.length);
  const currentNote = allNotes[safeIdx] ?? snapshot.primaryInsightText;

  const isStrictAlert =
    snapshot.primaryInsightTone === 'coral' ||
    snapshot.isStrictHighFatLowActivity ||
    snapshot.isTodayStrictFatOver;

  const toneBorder =
    snapshot.primaryInsightTone === 'coral'
      ? 'var(--coral-border)'
      : snapshot.primaryInsightTone === 'amber'
        ? 'var(--amber-border)'
        : 'var(--emerald-border)';

  const toneColor =
    snapshot.primaryInsightTone === 'coral'
      ? 'var(--coral)'
      : snapshot.primaryInsightTone === 'amber'
        ? 'var(--amber)'
        : snapshot.primaryInsightTone === 'sky'
          ? 'var(--sky)'
          : 'var(--emerald-text)';

  const toneSoft =
    snapshot.primaryInsightTone === 'coral'
      ? 'var(--coral-soft)'
      : snapshot.primaryInsightTone === 'amber'
        ? 'var(--amber-soft)'
        : snapshot.primaryInsightTone === 'sky'
          ? 'var(--sky-soft)'
          : 'var(--emerald-soft)';

  const burningFat = snapshot.estimatedFatGramsToday >= 0;

  return (
    <div
      className="surface-subcard space-y-2 rounded-2xl p-3"
      style={{ borderColor: toneBorder }}
    >
      {/* 3 Calculated Physiological Telemetry Tiles */}
      <div className="grid grid-cols-3 gap-2">
        <div className="surface-inset rounded-xl px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            <Activity className="h-3 w-3 shrink-0" style={{ color: 'var(--sky)' }} />
            <span className="truncate">Est. Burn</span>
          </div>
          <div className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-[13px]" style={{ color: 'var(--text)' }}>
            {snapshot.estimatedTdeeKcal.toLocaleString()} kcal
          </div>
        </div>

        <div className="surface-inset rounded-xl px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            <Flame
              className="h-3 w-3 shrink-0"
              style={{ color: burningFat ? 'var(--emerald)' : 'var(--coral)' }}
            />
            <span className="truncate">{snapshot.hasLoggedIntake ? 'Net Fat' : 'Target Burn'}</span>
          </div>
          <div
            className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-[13px]"
            style={{ color: burningFat ? 'var(--emerald-text)' : 'var(--coral)' }}
          >
            {burningFat
              ? `-${snapshot.estimatedFatGramsToday}g fat`
              : `+${Math.abs(snapshot.estimatedFatGramsToday)}g fat`}
          </div>
        </div>

        <div className="surface-inset rounded-xl px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
            <ShieldCheck className="h-3 w-3 shrink-0" style={{ color: 'var(--emerald)' }} />
            <span className="truncate">Muscle Shield</span>
          </div>
          <div className="font-mono-num mt-0.5 text-xs font-extrabold sm:text-[13px]" style={{ color: 'var(--text)' }}>
            {snapshot.muscleShieldScore}/100
          </div>
        </div>
      </div>

      {/* Calculated Coach & Research Note */}
      <div className="flex items-start justify-between gap-2 pt-0.5">
        <div className="min-w-0 flex-1 text-[11.5px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
          <span
            className="mr-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-wide"
            style={{ backgroundColor: toneSoft, color: toneColor }}
          >
            {isStrictAlert ? <ShieldAlert className="h-2.5 w-2.5" /> : <ShieldCheck className="h-2.5 w-2.5" />}
            <span>{safeIdx === 0 ? snapshot.primaryInsightTag : 'Science Insight'}</span>
          </span>
          <span className="align-middle">{currentNote}</span>
        </div>

        {allNotes.length > 1 && (
          <button
            type="button"
            onClick={() => setNoteIdx((i) => (i + 1) % allNotes.length)}
            title="Cycle calculated fat-loss & muscle-retention insights"
            className="flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold transition-opacity hover:opacity-80"
            style={{ backgroundColor: toneSoft, color: toneColor }}
          >
            <span className="tabular-nums">
              {safeIdx + 1}/{allNotes.length}
            </span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}
