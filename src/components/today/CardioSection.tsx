import { motion } from 'motion/react';
import { Activity } from 'lucide-react';
import type { CardioMode, UserProfile } from '../../types/metricia';

interface CardioSectionProps {
  cardioMode: CardioMode;
  cardioDuration: string;
  cardioTimeFinished: string;
  cardioAvgHr: string;
  cardioMaxHr: string;
  watchKcal: string;
  dailySteps: string;
  profile: UserProfile;
  isZone2: boolean;
  avgHrNum: number | null;
  onChangeMode: (m: CardioMode) => void;
  onChangeDuration: (v: string) => void;
  onChangeTimeFinished: (v: string) => void;
  onChangeAvgHr: (v: string) => void;
  onChangeMaxHr: (v: string) => void;
  onChangeWatchKcal: (v: string) => void;
  onChangeDailySteps: (v: string) => void;
}

export function CardioSection({
  cardioMode,
  cardioDuration,
  cardioTimeFinished,
  cardioAvgHr,
  cardioMaxHr,
  watchKcal,
  dailySteps,
  profile,
  isZone2,
  avgHrNum,
  onChangeMode,
  onChangeDuration,
  onChangeTimeFinished,
  onChangeAvgHr,
  onChangeMaxHr,
  onChangeWatchKcal,
  onChangeDailySteps,
}: CardioSectionProps) {
  return (
    <motion.div
      key="modal-cardio"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-4 sm:space-y-5"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
          {(['Air Walker', 'Rest'] as CardioMode[]).map((mode) => {
            const active = cardioMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeMode(mode)}
                className="cursor-pointer rounded-xl px-4 py-2.5 text-center text-xs font-extrabold transition-all sm:text-sm"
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
                {mode === 'Air Walker' ? '🏃 Air Walker' : '🛋️ Cardio Rest'}
              </button>
            );
          })}
        </div>

        <span
          className="tabular-nums flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold sm:justify-start"
          style={
            cardioMode === 'Rest' || avgHrNum === null
              ? {
                  backgroundColor: 'var(--card-inner)',
                  color: 'var(--muted)',
                  border: '1px solid var(--border)',
                }
              : isZone2
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : {
                    backgroundColor: 'var(--amber-soft)',
                    color: 'var(--amber)',
                    border: '1px solid var(--amber-border)',
                  }
          }
        >
          <Activity className="h-4 w-4" />
          <span>
            {cardioMode === 'Rest'
              ? 'Cardio Rest Day'
              : avgHrNum === null
                ? `Target Zone 2: ${profile.zone2Min}–${profile.zone2Max} BPM`
                : isZone2
                  ? `✓ Zone 2 Locked (${avgHrNum} BPM)`
                  : avgHrNum < profile.zone2Min
                    ? `Below Zone 2 (${avgHrNum} BPM)`
                    : `Above Zone 2 (${avgHrNum} BPM)`}
          </span>
        </span>
      </div>

      <div
        className="grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-4 sm:gap-4"
        style={{ opacity: cardioMode === 'Rest' ? 0.45 : 1 }}
      >
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="cardioDurField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Duration
          </label>
          <div className="relative flex items-center">
            <input
              id="cardioDurField"
              type="number"
              min="0"
              max="300"
              value={cardioDuration}
              onChange={(e) => onChangeDuration(e.target.value)}
              placeholder="35"
              className="metricia-input tabular-nums pr-11"
              style={{ minHeight: '48px' }}
            />
            <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
              min
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="cardioTimeField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Time Finished
          </label>
          <input
            id="cardioTimeField"
            type="time"
            value={cardioTimeFinished}
            onChange={(e) => onChangeTimeFinished(e.target.value)}
            className="metricia-input tabular-nums"
            style={{ minHeight: '48px' }}
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="avgHrField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Average HR
          </label>
          <div className="relative flex items-center">
            <input
              id="avgHrField"
              type="number"
              min="40"
              max="220"
              value={cardioAvgHr}
              onChange={(e) => onChangeAvgHr(e.target.value)}
              placeholder="128"
              className="metricia-input tabular-nums pr-12"
              style={{ minHeight: '48px' }}
            />
            <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
              BPM
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="maxHrField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Max HR
          </label>
          <div className="relative flex items-center">
            <input
              id="maxHrField"
              type="number"
              min="40"
              max="230"
              value={cardioMaxHr}
              onChange={(e) => onChangeMaxHr(e.target.value)}
              placeholder="142"
              className="metricia-input tabular-nums pr-12"
              style={{ minHeight: '48px' }}
            />
            <span className="pointer-events-none absolute right-3 text-xs font-bold" style={{ color: 'var(--muted)' }}>
              BPM
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="watchKcalField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Watch Displayed Burn (Amazfit Bip 6)
          </label>
          <div className="relative flex items-center">
            <input
              id="watchKcalField"
              type="number"
              min="0"
              max="5000"
              value={watchKcal}
              onChange={(e) => onChangeWatchKcal(e.target.value)}
              placeholder="240"
              className="metricia-input tabular-nums pr-14"
              style={{ minHeight: '48px' }}
            />
            <span className="pointer-events-none absolute right-4 text-xs font-bold" style={{ color: 'var(--muted)' }}>
              kcal
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="stepsField" className="block text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Total Daily Steps
          </label>
          <div className="relative flex items-center">
            <input
              id="stepsField"
              type="number"
              min="0"
              max="100000"
              value={dailySteps}
              onChange={(e) => onChangeDailySteps(e.target.value)}
              placeholder="8500"
              className="metricia-input tabular-nums pr-16"
              style={{ minHeight: '48px' }}
            />
            <span className="pointer-events-none absolute right-4 text-xs font-bold" style={{ color: 'var(--muted)' }}>
              steps
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
