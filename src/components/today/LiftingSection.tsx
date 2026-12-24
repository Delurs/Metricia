import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ClipboardPaste, Plus, Trash2, Zap } from 'lucide-react';
import { SPLIT_PROGRAMS } from '../../constants/defaults';
import type { ExerciseRow, PerformanceFeel, SplitProgramId, WeightUnit } from '../../types/metricia';

interface LiftingSectionProps {
  splitProgram: SplitProgramId;
  session: string;
  exercises: ExerciseRow[];
  feel: Exclude<PerformanceFeel, 'Rest'>;
  onSelectSplitProgram: (prog: SplitProgramId) => void;
  onSelectSession: (sess: string) => void;
  onUpdateExercises: (updater: (prev: ExerciseRow[]) => ExerciseRow[]) => void;
  onAddExercise: () => void;
  onChangeFeel: (feel: Exclude<PerformanceFeel, 'Rest'>) => void;
  onParseHevyText: (raw: string) => boolean;
  onLoadAnteriorTemplate: () => void;
}

export function LiftingSection({
  splitProgram,
  session,
  exercises,
  feel,
  onSelectSplitProgram,
  onSelectSession,
  onUpdateExercises,
  onAddExercise,
  onChangeFeel,
  onParseHevyText,
  onLoadAnteriorTemplate,
}: LiftingSectionProps) {
  const datalistId = useId();
  const [hevyOpen, setHevyOpen] = useState(false);
  const [hevyRawText, setHevyRawText] = useState('');

  const splitConfig = SPLIT_PROGRAMS[splitProgram];

  function handleParseClick() {
    if (onParseHevyText(hevyRawText)) {
      setHevyRawText('');
      setHevyOpen(false);
    }
  }

  return (
    <motion.div
      key="modal-lifting"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-4 sm:space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <span className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Active Session
          </span>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {splitConfig.sessions.map((sess) => {
              const active = session === sess;
              return (
                <button
                  key={sess}
                  type="button"
                  onClick={() => onSelectSession(sess)}
                  className="cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all sm:px-4 sm:py-2.5 sm:text-sm"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--emerald-soft)',
                          color: 'var(--emerald-text)',
                          border: '1.5px solid var(--emerald)',
                        }
                      : {
                          backgroundColor: 'var(--card-inner)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border)',
                        }
                  }
                >
                  {sess.replace('/', ' / ')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold sm:text-right" style={{ color: 'var(--muted)' }}>
            Training Split
          </span>
          <div className="surface-inset grid w-full grid-cols-2 rounded-xl p-1 sm:inline-flex sm:w-auto">
            {(['ant_post', 'arnold'] as SplitProgramId[]).map((progId) => {
              const active = splitProgram === progId;
              return (
                <button
                  key={progId}
                  type="button"
                  onClick={() => onSelectSplitProgram(progId)}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-center text-xs font-extrabold transition-all sm:px-3"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--emerald-soft)',
                          color: 'var(--emerald-text)',
                          border: '1px solid var(--emerald-border)',
                        }
                      : { color: 'var(--muted)', border: '1px solid transparent' }
                  }
                >
                  {SPLIT_PROGRAMS[progId].label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {session === 'Rest Day' ? (
        <div
          className="surface-inset rounded-2xl px-5 py-8 text-center text-sm"
          style={{ borderStyle: 'dashed', color: 'var(--muted)' }}
        >
          Active recovery / non-lifting day selected. Pick a session pill above anytime to log working sets.
        </div>
      ) : (
        <div className="space-y-4">
          <datalist id={datalistId}>
            {splitConfig.suggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          <div className="hidden grid-cols-12 gap-2.5 px-1 text-xs font-bold sm:grid" style={{ color: 'var(--muted)' }}>
            <span className="col-span-5">Exercise Name</span>
            <span className="col-span-3">Weight</span>
            <span className="col-span-3">Sets / Reps</span>
            <span className="col-span-1 text-right">Remove</span>
          </div>

          <div className="space-y-2.5">
            {exercises.map((row, index) => {
              const unit: WeightUnit = row.weightUnit === 'lbs' ? 'lbs' : 'kg';
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-2xl border p-2.5 sm:gap-2.5 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                  style={{
                    backgroundColor: 'var(--card-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="col-span-10 sm:order-1 sm:col-span-5">
                    <input
                      type="text"
                      list={datalistId}
                      value={row.name}
                      onChange={(e) =>
                        onUpdateExercises((prev) =>
                          prev.map((item) => (item.id === row.id ? { ...item, name: e.target.value } : item)),
                        )
                      }
                      placeholder={`Exercise ${index + 1} (e.g. Bench Press)`}
                      className="metricia-input text-sm"
                      style={{ minHeight: '44px' }}
                    />
                  </div>
                  <div className="col-span-2 flex justify-end sm:order-4 sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => onUpdateExercises((prev) => prev.filter((item) => item.id !== row.id))}
                      aria-label="Remove exercise"
                      className="surface-inset flex h-[44px] w-11 cursor-pointer items-center justify-center rounded-xl transition-colors hover:opacity-80"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="relative col-span-6 flex items-center sm:order-2 sm:col-span-3">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={row.weight}
                      onChange={(e) =>
                        onUpdateExercises((prev) =>
                          prev.map((item) => (item.id === row.id ? { ...item, weight: e.target.value } : item)),
                        )
                      }
                      placeholder="Weight (18, 20.5)"
                      className="metricia-input tabular-nums pr-13 text-sm"
                      style={{ minHeight: '44px' }}
                    />
                    <button
                      type="button"
                      title={`Switch unit (${unit === 'kg' ? 'click for lbs' : 'click for kg'})`}
                      onClick={() =>
                        onUpdateExercises((prev) =>
                          prev.map((item) =>
                            item.id === row.id
                              ? { ...item, weightUnit: item.weightUnit === 'lbs' ? 'kg' : 'lbs' }
                              : item,
                          ),
                        )
                      }
                      className="absolute right-1.5 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors"
                      style={{
                        backgroundColor: 'var(--emerald-soft)',
                        color: 'var(--emerald-text)',
                        border: '1px solid var(--emerald-border)',
                      }}
                    >
                      {unit}
                    </button>
                  </div>
                  <div className="col-span-6 sm:order-3 sm:col-span-3">
                    <input
                      type="text"
                      value={row.reps}
                      onChange={(e) =>
                        onUpdateExercises((prev) =>
                          prev.map((item) => (item.id === row.id ? { ...item, reps: e.target.value } : item)),
                        )
                      }
                      placeholder="Reps (8, 10, 10)"
                      className="metricia-input tabular-nums text-sm"
                      style={{ minHeight: '44px' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAddExercise}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--card-inner)',
                  color: 'var(--text)',
                  border: '1px dashed var(--border-strong)',
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Add Exercise</span>
              </button>

              <button
                type="button"
                onClick={() => setHevyOpen((v) => !v)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                style={{
                  backgroundColor: hevyOpen ? 'var(--sky-soft)' : 'var(--card-inner)',
                  color: hevyOpen ? 'var(--sky)' : 'var(--text-secondary)',
                  border: `1px solid ${hevyOpen ? 'var(--sky-border)' : 'var(--border)'}`,
                }}
              >
                <ClipboardPaste className="h-4 w-4" />
                <span>Paste from Hevy</span>
              </button>

              {session === 'Anterior' && (
                <button
                  type="button"
                  onClick={onLoadAnteriorTemplate}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                  style={{
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }}
                >
                  <Zap className="h-4 w-4" />
                  <span>Load My Anterior Routine</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                Feel:
              </span>
              {(['Strong', 'Normal', 'Fatigued'] as const).map((f) => {
                const active = feel === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onChangeFeel(f)}
                    className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all"
                    style={{
                      backgroundColor: active ? 'var(--emerald-soft)' : 'var(--card-inner)',
                      color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                      border: `1px solid ${active ? 'var(--emerald-border)' : 'var(--border)'}`,
                    }}
                  >
                    {f === 'Strong' ? '💪 Strong' : f === 'Normal' ? '⚡ Normal' : '😮‍💨 Fatigued'}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {hevyOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="surface-subcard space-y-3 rounded-2xl p-4">
                  <div>
                    <div className="text-xs font-extrabold sm:text-sm">Paste Completed Hevy Workout Summary</div>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      Skips warm-up sets, converts lbs → kg automatically, and summarizes working sets
                    </p>
                  </div>
                  <textarea
                    value={hevyRawText}
                    onChange={(e) => setHevyRawText(e.target.value)}
                    rows={4}
                    placeholder={`Bench Press (Dumbbell)\nSet 1: 20 kg x 7\nSet 2: 20 kg x 7\nSet 3: 20 kg x 6`}
                    className="metricia-input font-mono-num text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setHevyOpen(false)}
                      className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold"
                      style={{ backgroundColor: 'var(--input)', color: 'var(--muted)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleParseClick}
                      className="metricia-cta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold"
                    >
                      Parse into Exercises
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
