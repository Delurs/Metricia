import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, Save, X } from 'lucide-react';
import { createDefaultProfile } from '../constants/defaults';
import type { DayTypeId, SplitProgramId, UserProfile } from '../types/metricia';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  effectiveCurrentWeight: number;
  latestLoggedWeight: number | null;
  onClose: () => void;
  onSaveProfile: (next: UserProfile) => void;
}

export function ProfileModal({
  open,
  profile,
  effectiveCurrentWeight,
  latestLoggedWeight,
  onClose,
  onSaveProfile,
}: ProfileModalProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);

  useEffect(() => {
    if (open) {
      setDraft({
        ...profile,
        currentWeight: effectiveCurrentWeight,
        dayTypes: {
          mwf: { ...profile.dayTypes.mwf },
          tthu: { ...profile.dayTypes.tthu },
          wknd: { ...profile.dayTypes.wknd },
        },
      });
    }
  }, [open, profile, effectiveCurrentWeight]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  function updateDayTarget(dt: DayTypeId, field: 'kcal' | 'protein' | 'carbs' | 'fat', rawVal: string) {
    const num = Math.max(0, Math.round(Number(rawVal) || 0));
    setDraft((prev) => ({
      ...prev,
      dayTypes: {
        ...prev.dayTypes,
        [dt]: {
          ...prev.dayTypes[dt],
          [field]: num,
        },
      },
    }));
  }

  function handleResetDefaults() {
    const def = createDefaultProfile();
    setDraft({
      ...def,
      currentWeight: latestLoggedWeight !== null ? latestLoggedWeight : def.currentWeight,
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const def = createDefaultProfile();
    onSaveProfile({
      ...draft,
      age: draft.age > 0 ? Math.round(draft.age) : def.age,
      heightCm: draft.heightCm > 0 ? draft.heightCm : def.heightCm,
      startWeight: draft.startWeight > 0 ? draft.startWeight : def.startWeight,
      currentWeight: draft.currentWeight > 0 ? draft.currentWeight : def.currentWeight,
      goal: draft.goal.trim() || def.goal,
    });
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="metricia-profile-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            className="surface-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 id="metricia-profile-title" className="text-lg font-extrabold tracking-tight">
                  Profile &amp; Plan Settings
                </h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Customize personal telemetry, training split preference, and Day-Type macro targets
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="surface-inset flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
                style={{ color: 'var(--muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div
                className="border-b pb-1.5 text-[11px] font-bold tracking-wider uppercase"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                Personal Info &amp; Split Preference
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Age
                  </label>
                  <input
                    type="number"
                    min="12"
                    max="100"
                    value={draft.age}
                    onChange={(e) => setDraft((p) => ({ ...p, age: Number(e.target.value) }))}
                    className="metricia-input tabular-nums text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    min="100"
                    max="240"
                    step="0.5"
                    value={draft.heightCm}
                    onChange={(e) => setDraft((p) => ({ ...p, heightCm: Number(e.target.value) }))}
                    className="metricia-input tabular-nums text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Start Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="35"
                    max="250"
                    step="0.1"
                    value={draft.startWeight}
                    onChange={(e) => setDraft((p) => ({ ...p, startWeight: Number(e.target.value) }))}
                    className="metricia-input tabular-nums text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Current Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="35"
                    max="250"
                    step="0.1"
                    value={draft.currentWeight}
                    onChange={(e) => setDraft((p) => ({ ...p, currentWeight: Number(e.target.value) }))}
                    className="metricia-input tabular-nums text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Goal
                  </label>
                  <input
                    type="text"
                    value={draft.goal}
                    onChange={(e) => setDraft((p) => ({ ...p, goal: e.target.value }))}
                    className="metricia-input text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Preferred Training Split
                  </label>
                  <select
                    value={draft.splitProgram}
                    onChange={(e) => setDraft((p) => ({ ...p, splitProgram: e.target.value as SplitProgramId }))}
                    className="metricia-input text-sm"
                  >
                    <option value="ant_post">Anterior / Posterior (Default)</option>
                    <option value="arnold">Arnold Split</option>
                  </select>
                </div>
              </div>

              <div
                className="border-b pb-1.5 pt-2 text-[11px] font-bold tracking-wider uppercase"
                style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                Day-Type Calorie &amp; Macro Targets
              </div>

              <div className="space-y-2.5">
                {(['mwf', 'tthu', 'wknd'] as DayTypeId[]).map((dtId) => {
                  const dt = draft.dayTypes[dtId];
                  return (
                    <div key={dtId} className="surface-inset rounded-2xl p-3.5">
                      <div className="mb-2 text-xs font-bold" style={{ color: 'var(--text)' }}>
                        {dt.shortLabel} — <span style={{ color: 'var(--muted)' }}>{dt.subtitle}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {(
                          [
                            { key: 'kcal', label: 'Calories', unit: 'kcal' },
                            { key: 'protein', label: 'Protein', unit: 'g' },
                            { key: 'carbs', label: 'Carbs', unit: 'g' },
                            { key: 'fat', label: 'Fat', unit: 'g' },
                          ] as const
                        ).map((col) => (
                          <div key={col.key} className="space-y-1">
                            <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                              {col.label} ({col.unit})
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={dt[col.key]}
                              onChange={(e) => updateDayTarget(dtId, col.key, e.target.value)}
                              className="metricia-input tabular-nums text-sm"
                              style={{ minHeight: '38px', padding: '6px 10px' }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--pill)', color: 'var(--muted)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
                    style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
                    style={{ backgroundColor: 'var(--emerald)', color: '#04140b' }}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Profile</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
