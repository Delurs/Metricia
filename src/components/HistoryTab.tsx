import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Edit3, Search, Trash2 } from 'lucide-react';
import { SPLIT_PROGRAMS } from '../constants/defaults';
import { formatFriendlyDate } from '../lib/dates';
import type { DailyLog, UserProfile } from '../types/metricia';

interface HistoryTabProps {
  logsAsc: DailyLog[];
  profile: UserProfile;
  onEditDate: (dateISO: string) => void;
  onDeleteDate: (dateISO: string) => void;
}

type HistoryFilter = 'all' | 'lifting' | 'zone2';

export function HistoryTab({ logsAsc, profile, onEditDate, onDeleteDate }: HistoryTabProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmingDate, setConfirmingDate] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const filteredDesc = [...logsAsc].reverse().filter((entry) => {
    if (filter === 'lifting' && entry.session === 'Rest Day') return false;
    if (filter === 'zone2' && !entry.inZone2) return false;
    if (!q) return true;
    const dtLabel = (profile.dayTypes[entry.dayType]?.label ?? '').toLowerCase();
    const exNames = (entry.exercises ?? []).map((x) => x.name).join(' ').toLowerCase();
    return (
      entry.date.includes(q) ||
      dtLabel.includes(q) ||
      entry.session.toLowerCase().includes(q) ||
      entry.cardioMode.toLowerCase().includes(q) ||
      exNames.includes(q)
    );
  });

  function handleDeleteClick(dateISO: string) {
    if (confirmingDate !== dateISO) {
      setConfirmingDate(dateISO);
      setTimeout(() => {
        setConfirmingDate((cur) => (cur === dateISO ? null : cur));
      }, 3000);
      return;
    }
    setConfirmingDate(null);
    onDeleteDate(dateISO);
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Header Card */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All Entries' },
              { id: 'lifting', label: 'Lifting Sessions' },
              { id: 'zone2', label: 'Zone 2 Cardio' },
            ] as const
          ).map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className="relative cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors"
                style={{ color: active ? 'var(--emerald-text)' : 'var(--muted)' }}
              >
                {active && (
                  <motion.div
                    layoutId="metricia-history-filter"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl"
                    style={{
                      backgroundColor: 'var(--emerald-soft)',
                      border: '1px solid var(--emerald-border)',
                    }}
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search date, session, lift..."
            className="metricia-input pl-8 text-xs"
            style={{ minHeight: '38px', padding: '7px 12px 7px 30px' }}
          />
        </div>
      </div>

      {/* Entries List */}
      {filteredDesc.length === 0 ? (
        <div className="surface-card rounded-2xl px-6 py-12 text-center">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {logsAsc.length === 0 ? 'No daily logs saved yet' : 'No entries match your current filter'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            {logsAsc.length === 0
              ? "Complete Today's Log and press Save — your history will build automatically."
              : 'Try clearing the search query or switching back to All Entries.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {filteredDesc.map((entry) => {
              const dtInfo = profile.dayTypes[entry.dayType] ?? profile.dayTypes.mwf;
              const progLabel = SPLIT_PROGRAMS[entry.splitProgram]?.label ?? '';
              const isConfirming = confirmingDate === entry.date;

              return (
                <motion.article
                  key={entry.date}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="surface-card space-y-3 rounded-2xl p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                        {formatFriendlyDate(entry.date)}
                      </h3>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--sky-soft)',
                          color: 'var(--sky)',
                          border: '1px solid var(--sky-border)',
                        }}
                      >
                        {dtInfo.label}
                      </span>
                      <span
                        className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--pill)', color: 'var(--muted)' }}
                      >
                        Sleep {entry.sleepHours}h · Energy {entry.energyLevel}/10
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onEditDate(entry.date)}
                        className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--pill)',
                          color: 'var(--text)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleDeleteClick(entry.date)}
                        className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                        style={
                          isConfirming
                            ? {
                                backgroundColor: 'var(--coral-soft)',
                                color: 'var(--coral)',
                                border: '1px solid var(--coral-border)',
                              }
                            : {
                                backgroundColor: 'var(--pill)',
                                color: 'var(--coral)',
                                border: '1px solid var(--border)',
                              }
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isConfirming ? 'Confirm?' : 'Delete'}</span>
                      </motion.button>
                    </div>
                  </div>

                  {/* Telemetry Pills */}
                  <div className="tabular-nums flex flex-wrap gap-2 text-xs">
                    {entry.morningWeight !== null && (
                      <span className="surface-inset rounded-lg px-2.5 py-1">
                        ⚖️ <strong>{entry.morningWeight.toFixed(1)} kg</strong>
                      </span>
                    )}
                    {entry.calories !== null && (
                      <span className="surface-inset rounded-lg px-2.5 py-1">
                        🍽️ <strong>{entry.calories.toLocaleString()}</strong> /{' '}
                        {(entry.targetKcal || dtInfo.kcal).toLocaleString()} kcal
                      </span>
                    )}
                    {(entry.protein !== null || entry.carbs !== null || entry.fat !== null) && (
                      <span className="surface-inset rounded-lg px-2.5 py-1">
                        🥩 <strong>{entry.protein ?? 0}g</strong> P · {entry.carbs ?? 0}g C · {entry.fat ?? 0}g F
                      </span>
                    )}
                    <span className="surface-inset rounded-lg px-2.5 py-1">
                      {entry.session !== 'Rest Day' ? (
                        <>
                          🏋️ <strong>{entry.session}</strong>
                          {progLabel ? ` · ${progLabel}` : ''} ({entry.feel})
                        </>
                      ) : (
                        '🛋️ Lift: Rest Day'
                      )}
                    </span>
                    <span className="surface-inset rounded-lg px-2.5 py-1">
                      {entry.cardioMode !== 'Rest' ? (
                        <>
                          🏃 <strong>{entry.cardioMode}</strong>
                          {entry.cardioDuration ? ` ${entry.cardioDuration}m` : ''}
                          {entry.cardioAvgHr
                            ? ` · ${entry.cardioAvgHr} BPM${entry.inZone2 ? ' (Z2✓)' : ''}`
                            : ''}
                        </>
                      ) : (
                        'Cardio: Rest'
                      )}
                    </span>
                    {entry.dailySteps !== null && entry.dailySteps > 0 && (
                      <span className="surface-inset rounded-lg px-2.5 py-1">
                        👣 <strong>{entry.dailySteps.toLocaleString()}</strong> steps
                      </span>
                    )}
                  </div>

                  {entry.exercises && entry.exercises.length > 0 && (
                    <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text)' }}>Exercises: </strong>
                      {entry.exercises
                        .map(
                          (ex) =>
                            `${ex.name || 'Exercise'} (${ex.weight !== '' ? `${ex.weight}kg` : 'BW'}${ex.reps ? ` × ${ex.reps}` : ''})`,
                        )
                        .join('  •  ')}
                    </div>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
