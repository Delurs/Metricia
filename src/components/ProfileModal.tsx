import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, RotateCcw, Save, Sparkles, X } from 'lucide-react';
import { createDefaultProfile } from '../constants/defaults';
import { CloudSyncSection } from './CloudSyncSection';
import type { DayTypeId, SplitProgramId, UserProfile } from '../types/metricia';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  effectiveCurrentWeight: number;
  latestLoggedWeight: number | null;
  geminiApiKey: string;
  cloudEmail: string | null;
  cloudSyncing: boolean;
  lastSyncedLabel: string | null;
  onSyncNow: () => void;
  onCloudConfigChanged: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
  onSaveProfile: (next: UserProfile) => void;
  onSaveGeminiApiKey: (nextKey: string) => void;
}

export function ProfileModal({
  open,
  profile,
  effectiveCurrentWeight,
  latestLoggedWeight,
  geminiApiKey,
  cloudEmail,
  cloudSyncing,
  lastSyncedLabel,
  onSyncNow,
  onCloudConfigChanged,
  onNotify,
  onClose,
  onSaveProfile,
  onSaveGeminiApiKey,
}: ProfileModalProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [keyDraft, setKeyDraft] = useState<string>(geminiApiKey);
  const [showKey, setShowKey] = useState(false);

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
      setKeyDraft(geminiApiKey);
      setShowKey(false);
    }
  }, [open, profile, effectiveCurrentWeight, geminiApiKey]);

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
    if (keyDraft.trim() !== geminiApiKey) {
      onSaveGeminiApiKey(keyDraft.trim());
    }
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
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 14 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            className="surface-card metricia-scroll safe-bottom-modal max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:max-h-[90dvh] sm:rounded-3xl sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
              <div className="min-w-0">
                <h2 id="metricia-profile-title" className="text-base font-extrabold tracking-tight sm:text-lg">
                  Profile &amp; Plan Settings
                </h2>
                <p className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--muted)' }}>
                  Customize personal telemetry, training split, macro targets, and free AI food lookup
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="surface-inset flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl"
                style={{ color: 'var(--muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mobile <-> Desktop Cloud Sync */}
              <CloudSyncSection
                userEmail={cloudEmail}
                syncing={cloudSyncing}
                lastSyncedLabel={lastSyncedLabel}
                onSyncNow={onSyncNow}
                onConfigChanged={onCloudConfigChanged}
                onNotify={onNotify}
              />

              {/* Free Gemini AI Key Section */}
              <div
                className="surface-subcard space-y-2.5 rounded-2xl p-4"
                style={{ borderColor: keyDraft.trim() ? 'var(--emerald-border)' : 'var(--border)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
                  <span className="text-xs font-extrabold sm:text-sm" style={{ color: 'var(--text)' }}>
                    Free Gemini AI Food Lookup (Optional)
                  </span>
                  {keyDraft.trim() && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                      style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                    >
                      Connected
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Unlocks instant macros for any conversational sentence in <strong>Can I Eat This?</strong> (street
                  foods, convenience stores, custom combos). Stored strictly in your own browser&apos;s{' '}
                  <code>localStorage</code>.
                </p>

                <div className="flex items-center gap-2">
                  <div className="relative flex min-w-0 flex-1 items-center sm:max-w-sm">
                    <KeyRound
                      className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                      style={{ color: 'var(--muted)' }}
                    />
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                      placeholder="Paste Google AI Studio key..."
                      autoComplete="off"
                      spellCheck={false}
                      className="metricia-input font-mono-num pl-8 pr-3 text-[11px]"
                      style={{ minHeight: '40px' }}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {keyDraft && (
                      <button
                        type="button"
                        onClick={() => setKeyDraft('')}
                        className="cursor-pointer rounded-xl px-2.5 py-2 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--input)',
                          color: 'var(--muted)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                      className="cursor-pointer rounded-xl p-2"
                      style={{
                        backgroundColor: 'var(--input)',
                        color: 'var(--muted)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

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

              <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-12">
                <div className="space-y-1 sm:col-span-7">
                  <label
                    htmlFor="profileGoalTextarea"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Goal
                  </label>
                  <textarea
                    id="profileGoalTextarea"
                    rows={3}
                    value={draft.goal}
                    onChange={(e) => setDraft((p) => ({ ...p, goal: e.target.value }))}
                    placeholder="Describe your main fitness & fat-loss goal..."
                    className="metricia-input resize-y text-sm leading-relaxed"
                    style={{ minHeight: '96px' }}
                  />
                </div>
                <div className="space-y-1 sm:col-span-5">
                  <label
                    htmlFor="profileSplitSelect"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Preferred Training Split
                  </label>
                  <select
                    id="profileSplitSelect"
                    value={draft.splitProgram}
                    onChange={(e) => setDraft((p) => ({ ...p, splitProgram: e.target.value as SplitProgramId }))}
                    className="metricia-input text-sm"
                  >
                    <option value="ant_post" style={{ backgroundColor: 'var(--card)', color: 'var(--text)' }}>
                      Anterior / Posterior (Default)
                    </option>
                    <option value="arnold" style={{ backgroundColor: 'var(--card)', color: 'var(--text)' }}>
                      Arnold Split
                    </option>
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

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold sm:w-auto sm:py-2"
                  style={{ backgroundColor: 'var(--pill)', color: 'var(--muted)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Defaults</span>
                </button>

                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold sm:py-2"
                    style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="metricia-cta-btn flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold sm:flex-initial sm:py-2"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Settings</span>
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
