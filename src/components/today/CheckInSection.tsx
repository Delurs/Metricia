import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftDateISO } from '../../lib/dates';
import type { DayTypeId, UserProfile } from '../../types/metricia';

interface CheckInSectionProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  morningWeight: string;
  onChangeWeight: (v: string) => void;
  dayType: DayTypeId;
  onSelectDayType: (dt: DayTypeId) => void;
  sleepHours: number;
  onChangeSleep: (v: number) => void;
  energyLevel: number;
  onChangeEnergy: (v: number) => void;
  profile: UserProfile;
}

export function CheckInSection({
  selectedDate,
  onChangeDate,
  morningWeight,
  onChangeWeight,
  dayType,
  onSelectDayType,
  sleepHours,
  onChangeSleep,
  energyLevel,
  onChangeEnergy,
  profile,
}: CheckInSectionProps) {
  const parsedMw = parseFloat(morningWeight);
  const mwDelta = !Number.isNaN(parsedMw) ? parsedMw - profile.startWeight : null;

  return (
    <motion.div
      key="modal-checkin"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-4 sm:space-y-5"
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="logDateInput"
            className="block text-xs font-bold sm:text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            Log Date
          </label>
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
              aria-label="Previous day"
              className="surface-inset flex h-[48px] w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:opacity-85"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              id="logDateInput"
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="metricia-input tabular-nums min-w-0 flex-1"
              style={{ minHeight: '48px', fontSize: '0.96rem' }}
            />
            <button
              type="button"
              onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
              aria-label="Next day"
              className="surface-inset flex h-[48px] w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:opacity-85"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <label
              htmlFor="morningWeightInput"
              className="text-xs font-bold sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Morning Weight <span className="font-medium opacity-75">(Empty Stomach)</span>
            </label>
            <span
              className="tabular-nums text-[11px] font-bold sm:text-xs"
              style={{
                color: mwDelta !== null && mwDelta <= 0 ? 'var(--emerald-text)' : 'var(--muted)',
              }}
            >
              {mwDelta !== null
                ? `${mwDelta > 0 ? '+' : ''}${mwDelta.toFixed(1)} kg vs ${profile.startWeight.toFixed(1)}`
                : `Start: ${profile.startWeight.toFixed(1)} kg`}
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="morningWeightInput"
              type="number"
              step="0.1"
              min="35"
              max="250"
              value={morningWeight}
              onChange={(e) => onChangeWeight(e.target.value)}
              placeholder={profile.currentWeight.toFixed(1)}
              className="metricia-input tabular-nums pr-14"
              style={{ minHeight: '48px', fontSize: '1.02rem' }}
            />
            <span
              className="pointer-events-none absolute right-4 text-sm font-bold"
              style={{ color: 'var(--muted)' }}
            >
              kg
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Day Type
          </span>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            Sets today&apos;s calorie &amp; macro targets
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-3">
          {(['mwf', 'tthu', 'wknd'] as DayTypeId[]).map((dtId) => {
            const dt = profile.dayTypes[dtId];
            const active = dayType === dtId;
            return (
              <button
                key={dtId}
                type="button"
                onClick={() => onSelectDayType(dtId)}
                className="flex cursor-pointer flex-col items-start rounded-2xl p-3.5 text-left transition-all sm:p-4"
                style={{
                  backgroundColor: active ? 'var(--emerald-soft)' : 'var(--card-inner)',
                  border: active ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                }}
              >
                <span
                  className="text-sm font-extrabold"
                  style={{ color: active ? 'var(--emerald-text)' : 'var(--text)' }}
                >
                  {dt.label}
                </span>
                <span className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {dt.subtitle}
                </span>
                <span
                  className="tabular-nums mt-2 rounded-full px-2.5 py-0.5 text-xs font-bold"
                  style={{
                    backgroundColor: active ? 'rgba(44, 224, 152, 0.16)' : 'var(--input)',
                    color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                  }}
                >
                  {dt.kcal.toLocaleString()} kcal &bull; {dt.protein}P / {dt.carbs}C / {dt.fat}F
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="sleepRange"
              className="text-xs font-bold sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Hours Slept
            </label>
            <span
              className="tabular-nums rounded-full px-3 py-1 text-xs font-extrabold"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
            >
              {sleepHours.toFixed(1)} hrs
            </span>
          </div>
          <input
            id="sleepRange"
            type="range"
            min="3"
            max="12"
            step="0.5"
            value={sleepHours}
            onChange={(e) => onChangeSleep(Number(e.target.value))}
            className="metricia-slider"
          />
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
            <span>3 hrs</span>
            <span>Target: 7.5–8.5 hrs</span>
            <span>12 hrs</span>
          </div>
        </div>

        <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="energyRange"
              className="text-xs font-bold sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Energy &amp; Readiness
            </label>
            <span
              className="tabular-nums rounded-full px-3 py-1 text-xs font-extrabold"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
            >
              {energyLevel} / 10
            </span>
          </div>
          <input
            id="energyRange"
            type="range"
            min="1"
            max="10"
            step="1"
            value={energyLevel}
            onChange={(e) => onChangeEnergy(Number(e.target.value))}
            className="metricia-slider"
          />
          <div className="flex justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
            <span>1 (Low)</span>
            <span>5 (Moderate)</span>
            <span>10 (Peak)</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
