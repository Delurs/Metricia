import { motion } from 'motion/react';
import { Check, Flame, ShieldCheck, Upload } from 'lucide-react';
import type { DayTypeTarget } from '../../types/metricia';

interface NutritionSectionProps {
  activeTarget: DayTypeTarget;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  creatineGrams: number;
  fishOilSoftgels: number;
  onChangeCalories: (v: string) => void;
  onChangeProtein: (v: string) => void;
  onChangeCarbs: (v: string) => void;
  onChangeFat: (v: string) => void;
  onChangeCreatineGrams: (grams: number) => void;
  onChangeFishOilSoftgels: (nextCount: number) => void;
  onImportCronometerFile: (file: File) => void;
}

export function NutritionSection({
  activeTarget,
  calories,
  protein,
  carbs,
  fat,
  creatineGrams,
  fishOilSoftgels,
  onChangeCalories,
  onChangeProtein,
  onChangeCarbs,
  onChangeFat,
  onChangeCreatineGrams,
  onChangeFishOilSoftgels,
  onImportCronometerFile,
}: NutritionSectionProps) {
  const calNum = Number(calories) || 0;
  const protNum = Number(protein) || 0;
  const fatNum = Number(fat) || 0;
  const protTarget = activeTarget.protein || 145;
  const fatTarget = activeTarget.fat || 48;

  const calPct = Math.round((calNum / activeTarget.kcal) * 100);
  const calFillPct = Math.min(100, Math.max(0, (calNum / activeTarget.kcal) * 100));
  const calDiff = activeTarget.kcal - calNum;
  const calBarColor =
    calDiff < -120 ? 'var(--coral)' : calDiff < 100 && calNum > 0 ? 'var(--amber)' : 'var(--emerald)';

  const protPct = Math.round((protNum / protTarget) * 100);
  const protFillPct = Math.min(100, Math.max(0, (protNum / protTarget) * 100));
  const protHit = protNum >= protTarget;

  const fatOver = fatNum - fatTarget;
  const creatineTaken = creatineGrams > 0;
  const omega3Mg = fishOilSoftgels * 300;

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
              Fat (9 kcal/g)
            </label>
            <span
              className="tabular-nums text-xs font-bold"
              style={{
                color: fatOver > 7 ? 'var(--coral)' : fatOver > 0 ? 'var(--amber)' : 'var(--muted)',
              }}
            >
              {fatNum > 0 && fatOver > 0
                ? `+${Math.round(fatOver)}g over ${fatTarget}g ceiling`
                : `Ceiling: ${fatTarget} g`}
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
              style={{
                minHeight: '48px',
                fontSize: '1rem',
                borderColor: fatOver > 7 ? 'var(--coral-border)' : undefined,
              }}
            />
            <span className="pointer-events-none absolute right-4 text-sm font-bold" style={{ color: 'var(--muted)' }}>
              g
            </span>
          </div>
        </div>
      </div>

      {/* Evidence-Based Daily Supplement Stack */}
      <div className="surface-subcard space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />
            <span className="text-xs font-extrabold sm:text-sm" style={{ color: 'var(--text)' }}>
              Daily Ergogenic &amp; Recovery Stack
            </span>
          </div>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
            Muscle retention &amp; Omega-3 lipid accounting
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Pure Form Creatine Monohydrate */}
          <div
            className="flex items-center justify-between gap-3 rounded-2xl p-3 transition-colors"
            style={{
              backgroundColor: creatineTaken ? 'var(--emerald-soft)' : 'var(--input)',
              border: `1px solid ${creatineTaken ? 'var(--emerald-border)' : 'var(--border)'}`,
            }}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold sm:text-[13px]" style={{ color: 'var(--text)' }}>
                  Pure Form Creatine
                </span>
                <span
                  className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--card-inner)', color: 'var(--emerald-text)' }}
                >
                  5g · 0 kcal
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                1 level scoop daily — saturates ATP to preserve strength &amp; muscle fullness in a cut.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onChangeCreatineGrams(creatineTaken ? 0 : 5)}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-all"
              style={
                creatineTaken
                  ? {
                      backgroundColor: 'var(--emerald)',
                      color: 'var(--cta-text)',
                    }
                  : {
                      backgroundColor: 'var(--card)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-strong)',
                    }
              }
            >
              {creatineTaken && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
              <span>{creatineTaken ? '5g Taken' : 'Take 5g'}</span>
            </button>
          </div>

          {/* Kirkland Signature Fish Oil 1000 mg (300 mg Omega-3) */}
          <div
            className="flex flex-col justify-between gap-2.5 rounded-2xl p-3 transition-colors sm:flex-row sm:items-center"
            style={{
              backgroundColor: fishOilSoftgels > 0 ? 'var(--emerald-soft)' : 'var(--input)',
              border: `1px solid ${fishOilSoftgels > 0 ? 'var(--emerald-border)' : 'var(--border)'}`,
            }}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold sm:text-[13px]" style={{ color: 'var(--text)' }}>
                  Kirkland Fish Oil 1000mg
                </span>
                <span
                  className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--card-inner)', color: 'var(--emerald-text)' }}
                >
                  {fishOilSoftgels > 0
                    ? `${omega3Mg}mg Ω-3 · +${fishOilSoftgels * 10} kcal / ${fishOilSoftgels}g F`
                    : '300mg Ω-3 / softgel'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                10 kcal &amp; 1g fat per softgel (take w/ meal). Auto-syncs when meals are logged.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {[0, 1, 2, 3].map((count) => {
                const active = fishOilSoftgels === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeFishOilSoftgels(count)}
                    className="tabular-nums cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition-all"
                    style={
                      active
                        ? {
                            backgroundColor: count === 0 ? 'var(--card-inner)' : 'var(--emerald)',
                            color: count === 0 ? 'var(--text)' : 'var(--cta-text)',
                            border: count === 0 ? '1px solid var(--border-strong)' : '1px solid transparent',
                          }
                        : {
                            backgroundColor: 'var(--card)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border)',
                          }
                    }
                  >
                    {count === 0 ? '0' : `${count}×`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
