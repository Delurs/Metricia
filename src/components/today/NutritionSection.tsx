import { motion } from 'motion/react';
import { Flame, Upload } from 'lucide-react';
import type { DayTypeTarget } from '../../types/metricia';

interface NutritionSectionProps {
  activeTarget: DayTypeTarget;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  onChangeCalories: (v: string) => void;
  onChangeProtein: (v: string) => void;
  onChangeCarbs: (v: string) => void;
  onChangeFat: (v: string) => void;
  onImportCronometerFile: (file: File) => void;
}

export function NutritionSection({
  activeTarget,
  calories,
  protein,
  carbs,
  fat,
  onChangeCalories,
  onChangeProtein,
  onChangeCarbs,
  onChangeFat,
  onImportCronometerFile,
}: NutritionSectionProps) {
  const calNum = Number(calories) || 0;
  const protNum = Number(protein) || 0;
  const protTarget = activeTarget.protein || 145;

  const calPct = Math.round((calNum / activeTarget.kcal) * 100);
  const calFillPct = Math.min(100, Math.max(0, (calNum / activeTarget.kcal) * 100));
  const calDiff = activeTarget.kcal - calNum;
  const calBarColor =
    calDiff < -120 ? 'var(--coral)' : calDiff < 100 && calNum > 0 ? 'var(--amber)' : 'var(--emerald)';

  const protPct = Math.round((protNum / protTarget) * 100);
  const protFillPct = Math.min(100, Math.max(0, (protNum / protTarget) * 100));
  const protHit = protNum >= protTarget;

  return (
    <motion.div
      key="modal-nutrition"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-4 sm:space-y-5"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div>
          <h3 className="text-sm font-extrabold sm:text-base" style={{ color: 'var(--text)' }}>
            Daily Calories &amp; Macros
          </h3>
          <p className="text-xs leading-snug" style={{ color: 'var(--muted)' }}>
            Matched to <strong>{activeTarget.shortLabel}</strong> ({activeTarget.kcal.toLocaleString()} kcal &bull;{' '}
            {protTarget}g P / {activeTarget.carbs}g C / {activeTarget.fat}g F)
          </p>
        </div>

        <label
          title="Import Cronometer Daily Nutrition or Servings CSV"
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors sm:w-auto sm:py-2"
          style={{
            backgroundColor: 'var(--emerald-soft)',
            color: 'var(--emerald-text)',
            border: '1px solid var(--emerald-border)',
          }}
        >
          <Upload className="h-4 w-4" />
          <span>Import Cronometer CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportCronometerFile(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
            <label
              htmlFor="caloriesField"
              className="flex items-center gap-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Flame className="h-4 w-4" style={{ color: calBarColor }} />
              <span>Logged Calories</span>
            </label>
            <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
              {calNum.toLocaleString()} / {activeTarget.kcal.toLocaleString()} kcal
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="caloriesField"
              type="number"
              min="0"
              max="15000"
              step="1"
              value={calories}
              onChange={(e) => onChangeCalories(e.target.value)}
              placeholder={String(activeTarget.kcal)}
              className="metricia-input tabular-nums pr-16"
              style={{ minHeight: '48px', fontSize: '1.05rem' }}
            />
            <span className="pointer-events-none absolute right-4 text-sm font-bold" style={{ color: 'var(--muted)' }}>
              kcal
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
            <motion.div
              initial={false}
              animate={{ width: `${calFillPct}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className="h-full rounded-full"
              style={{ backgroundColor: calBarColor }}
            />
          </div>
          <div className="tabular-nums flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <span>
              {calNum === 0
                ? `${activeTarget.kcal.toLocaleString()} kcal daily budget`
                : calDiff >= 0
                  ? `${calDiff.toLocaleString()} kcal remaining`
                  : `+${Math.abs(calDiff).toLocaleString()} kcal over target`}
            </span>
            <span>{calPct}%</span>
          </div>
        </div>

        <div className="surface-subcard flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
            <label htmlFor="proteinField" style={{ color: 'var(--text-secondary)' }}>
              Protein
            </label>
            <span className="tabular-nums" style={{ color: 'var(--muted)' }}>
              {protNum} / {protTarget} g
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="proteinField"
              type="number"
              min="0"
              max="600"
              step="1"
              value={protein}
              onChange={(e) => onChangeProtein(e.target.value)}
              placeholder={String(protTarget)}
              className="metricia-input tabular-nums pr-12"
              style={{ minHeight: '48px', fontSize: '1.05rem' }}
            />
            <span className="pointer-events-none absolute right-4 text-sm font-bold" style={{ color: 'var(--muted)' }}>
              g
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
            <motion.div
              initial={false}
              animate={{ width: `${protFillPct}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className="h-full rounded-full"
              style={{ backgroundColor: protHit ? 'var(--emerald)' : 'var(--sky)' }}
            />
          </div>
          <div className="tabular-nums flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <span style={{ color: protHit ? 'var(--emerald-text)' : 'var(--muted)' }}>
              {protHit
                ? `Target hit (+${protNum - protTarget}g)`
                : `${protTarget - protNum}g left to reach ${protTarget}g`}
            </span>
            <span>{protPct}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
            <label htmlFor="carbsField" style={{ color: 'var(--text-secondary)' }}>
              Carbs (g)
            </label>
            <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
              Target: {activeTarget.carbs} g
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="carbsField"
              type="number"
              min="0"
              max="1500"
              step="1"
              value={carbs}
              onChange={(e) => onChangeCarbs(e.target.value)}
              placeholder={String(activeTarget.carbs)}
              className="metricia-input tabular-nums pr-12"
              style={{ minHeight: '48px', fontSize: '1rem' }}
            />
            <span className="pointer-events-none absolute right-4 text-sm font-bold" style={{ color: 'var(--muted)' }}>
              g
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold sm:text-sm">
            <label htmlFor="fatField" style={{ color: 'var(--text-secondary)' }}>
              Fat
            </label>
            <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
              Target: {activeTarget.fat} g
            </span>
          </div>
          <div className="relative flex items-center">
            <input
              id="fatField"
              type="number"
              min="0"
              max="500"
              step="1"
              value={fat}
              onChange={(e) => onChangeFat(e.target.value)}
              placeholder={String(activeTarget.fat)}
              className="metricia-input tabular-nums pr-12"
              style={{ minHeight: '48px', fontSize: '1rem' }}
            />
            <span className="pointer-events-none absolute right-4 text-sm font-bold" style={{ color: 'var(--muted)' }}>
              g
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
