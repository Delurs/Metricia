import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { LOCAL_FOOD_DATABASE } from '../constants/defaults';
import {
  formatShortDate,
  inferDayTypeFromDate,
  shiftDateISO,
  todayLocalISO,
} from '../lib/dates';
import { computeFatBurnSnapshot } from '../lib/fatBurnEngine';
import { evaluateFoodFit, searchFoodDatabase } from '../lib/foodAdvisor';
import { FatBurnInsightPanel } from './FatBurnInsightPanel';
import type { DailyLog, FoodItem, UserProfile } from '../types/metricia';

interface FoodAdvisorTabProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  existingLog: DailyLog | undefined;
  logsAsc: DailyLog[];
  effectiveCurrentWeight: number;
  profile: UserProfile;
  geminiApiKey: string;
  customFoods: FoodItem[];
  onSaveGeminiApiKey: (key: string) => void;
  onSaveCustomFood: (food: FoodItem) => void;
  onDeleteCustomFood: (foodName: string) => void;
  onAddFoodMacros: (
    dateISO: string,
    added: { kcal: number; p: number; c: number; f: number; creatineGrams?: number; fishOilSoftgels?: number },
    foodName: string,
  ) => void;
  onNotify: (msg: string) => void;
}

const PORTION_PRESETS = ['0.5', '1', '1.5', '2'];

function sourceLabel(src?: FoodItem['source']): string {
  if (src === 'ai') return '✨ Gemini AI';
  if (src === 'custom') return '★ Saved';
  if (src === 'off') return 'Open Food Facts';
  return 'PH Local DB';
}

export function FoodAdvisorTab({
  selectedDate,
  onChangeDate,
  existingLog,
  logsAsc,
  effectiveCurrentWeight,
  profile,
  geminiApiKey,
  customFoods,
  onSaveGeminiApiKey,
  onSaveCustomFood,
  onDeleteCustomFood,
  onAddFoodMacros,
  onNotify,
}: FoodAdvisorTabProps) {
  const defaultList = useMemo(
    () => [...customFoods, ...LOCAL_FOOD_DATABASE.slice(0, 16)],
    [customFoods],
  );

  const [foodQuery, setFoodQuery] = useState('');
  const [foodSearching, setFoodSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FoodItem[] | null>(null);
  const [selectedFoodIdx, setSelectedFoodIdx] = useState(0);
  const [foodPortionMult, setFoodPortionMult] = useState<string>('1');

  const [keyDrawerOpen, setKeyDrawerOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(geminiApiKey);

  const activeList = searchResults ?? defaultList;

  const dayType = existingLog?.dayType ?? inferDayTypeFromDate(selectedDate);
  const activeTarget = profile.dayTypes[dayType] ?? profile.dayTypes.mwf;
  const protTarget = activeTarget.protein || 145;
  const fatTarget = activeTarget.fat || 48;

  const calNum = existingLog?.calories ?? 0;
  const protNum = existingLog?.protein ?? 0;
  const fatNum = existingLog?.fat ?? 0;

  const calDiff = activeTarget.kcal - calNum;
  const calFillPct = Math.min(100, Math.max(0, (calNum / activeTarget.kcal) * 100));
  const calBarColor =
    calDiff < -120 ? 'var(--coral)' : calDiff < 100 && calNum > 0 ? 'var(--amber)' : 'var(--emerald)';

  const protFillPct = Math.min(100, Math.max(0, (protNum / protTarget) * 100));
  const protHit = protNum >= protTarget;

  const fatDiff = fatTarget - fatNum;
  const fatFillPct = Math.min(100, Math.max(0, (fatNum / fatTarget) * 100));
  const fatBarColor =
    fatDiff < -7 ? 'var(--coral)' : fatDiff < 6 && fatNum > 0 ? 'var(--amber)' : 'var(--emerald)';

  const fatSnap = useMemo(
    () => computeFatBurnSnapshot(selectedDate, existingLog, logsAsc, profile, effectiveCurrentWeight),
    [selectedDate, existingLog, logsAsc, profile, effectiveCurrentWeight],
  );

  const liftedToday = Boolean(existingLog && existingLog.session !== 'Rest Day');
  const cardioActive = Boolean(
    existingLog && existingLog.cardioMode !== 'Rest' && ((existingLog.cardioDuration ?? 0) > 0 || (existingLog.watchKcal ?? 0) > 0),
  );

  const selectedFood = activeList[selectedFoodIdx] ?? activeList[0] ?? LOCAL_FOOD_DATABASE[0];
  const multNum = parseFloat(foodPortionMult) || 1;
  const foodEval = selectedFood
    ? evaluateFoodFit(
        selectedFood,
        multNum,
        calNum,
        protNum,
        activeTarget,
        profile.dayTypes.wknd.kcal,
        {
          currentFat: fatNum,
          liftedToday,
          cardioActive,
          isStrictHighFatLowActivity: fatSnap.isStrictHighFatLowActivity,
          estimatedTdeeKcal: fatSnap.estimatedTdeeKcal,
        },
      )
    : null;

  const isToday = selectedDate === todayLocalISO();
  const hasKey = Boolean(geminiApiKey.trim());

  const alreadySavedCustom = useMemo(
    () =>
      Boolean(
        selectedFood &&
          (selectedFood.source === 'custom' ||
            selectedFood.source === 'local' ||
            customFoods.some((c) => c.name.toLowerCase() === selectedFood.name.toLowerCase())),
      ),
    [selectedFood, customFoods],
  );

  async function runFoodLookup(forceAi = false) {
    if (!foodQuery.trim()) {
      setSearchResults(null);
      setSelectedFoodIdx(0);
      onNotify('Type what you ate or want to eat first');
      return;
    }

    if (forceAi && !hasKey) {
      setKeyInput('');
      setKeyDrawerOpen(true);
      onNotify('Paste your free Google AI Studio key to unlock AI estimates');
      return;
    }

    setFoodSearching(true);
    try {
      const userContextHint = `Target ${activeTarget.kcal} kcal (${calDiff} kcal left), Protein ${protNum}/${protTarget}g (${fatSnap.proteinPerKg}g/kg), Fat ${fatNum}/${fatTarget}g (${fatDiff}g fat left), Lifted today: ${liftedToday ? 'Yes' : 'No'}, Cardio today: ${cardioActive ? 'Yes' : 'No'}, Est TDEE: ${fatSnap.estimatedTdeeKcal} kcal, Strict high-fat/low-activity warning: ${fatSnap.isStrictHighFatLowActivity ? 'ACTIVE' : 'No'}.`;
      const res = await searchFoodDatabase(foodQuery, {
        customFoods,
        geminiApiKey,
        forceAi,
        userContextHint,
      });
      setFoodSearching(false);

      if (res.aiError && res.items.length > 0) {
        onNotify(`${res.aiError} — showing local matches`);
      }

      if (res.items.length === 0) {
        onNotify(
          hasKey
            ? `No match found for "${foodQuery.trim()}"`
            : `Not in offline DB — click "Connect Free AI" to estimate any food`,
        );
        if (!hasKey) setKeyDrawerOpen(true);
        return;
      }

      setSearchResults(res.items);
      setSelectedFoodIdx(0);
      setFoodPortionMult('1');
    } catch (err) {
      setFoodSearching(false);
      onNotify(err instanceof Error ? err.message : 'Food lookup failed');
    }
  }

  function handleResetQuickStaples() {
    setFoodQuery('');
    setSearchResults(null);
    setSelectedFoodIdx(0);
    setFoodPortionMult('1');
  }

  function handleSaveInlineKey() {
    onSaveGeminiApiKey(keyInput.trim());
    setKeyDrawerOpen(false);
  }

  function handleBookmarkFood() {
    if (!selectedFood) return;
    onSaveCustomFood({
      ...selectedFood,
      source: 'custom',
    });
  }

  function handleAddToNutrition() {
    if (!selectedFood || !foodEval) return;
    const shortName = selectedFood.name.split('(')[0].trim();
    const lower = selectedFood.name.toLowerCase();
    const isCreatineItem = lower.includes('creatine');
    const isFishOilItem = lower.includes('fish oil') || lower.includes('omega-3') || lower.includes('omega 3');

    onAddFoodMacros(
      selectedDate,
      {
        kcal: Math.round(foodEval.scaledKcal),
        p: Math.round(foodEval.scaledP),
        c: Math.round(foodEval.scaledC),
        f: Math.round(foodEval.scaledF),
        creatineGrams: isCreatineItem ? Math.max(1, Math.round(5 * multNum)) : undefined,
        fishOilSoftgels: isFishOilItem ? Math.max(1, Math.round(1 * multNum)) : undefined,
      },
      shortName,
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 lg:h-full lg:min-h-0 lg:grid-cols-12">
      {/* Left Column: Conversational Lookup + PH / AI Results */}
      <section className="surface-card flex min-w-0 flex-col rounded-3xl p-4 lg:col-span-5 lg:h-full lg:min-h-0 xl:p-5">
        <div className="flex shrink-0 items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald)' }}
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-extrabold tracking-tight sm:text-base" style={{ color: 'var(--text)' }}>
                Can I Eat This?
              </h3>
              <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                PH convenience, street foods, barcodes &amp; free Gemini AI.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setKeyInput(geminiApiKey);
              setKeyDrawerOpen((o) => !o);
            }}
            className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-colors"
            style={
              hasKey
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    color: 'var(--emerald-text)',
                    border: '1px solid var(--emerald-border)',
                  }
                : {
                    backgroundColor: 'var(--card-inner)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-strong)',
                  }
            }
          >
            <KeyRound className="h-3 w-3" />
            <span>{hasKey ? 'AI Active' : 'Connect Free AI'}</span>
          </button>
        </div>

        {/* Inline Free Gemini Key Setup Drawer */}
        <AnimatePresence initial={false}>
          {keyDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="shrink-0 overflow-hidden"
            >
              <div
                className="surface-subcard mt-2.5 space-y-2 rounded-2xl p-3"
                style={{ borderColor: 'var(--emerald-border)' }}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold" style={{ color: 'var(--text)' }}>
                    Google AI Studio Key (100% Free Tier)
                  </span>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 font-bold hover:underline"
                    style={{ color: 'var(--emerald-text)' }}
                  >
                    <span>Get Key</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Paste key (AIza...) — saved in browser only"
                    className="metricia-input font-mono-num text-xs"
                    style={{ minHeight: '34px', padding: '4px 10px' }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveInlineKey}
                    className="metricia-cta-btn shrink-0 cursor-pointer rounded-xl px-3 text-xs font-extrabold"
                  >
                    Save
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Conversational Search Input */}
        <div className="mt-3 flex shrink-0 gap-1.5">
          <input
            type="text"
            value={foodQuery}
            onChange={(e) => setFoodQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void runFoodLookup(false);
              }
            }}
            placeholder='Search any food...'
            className="metricia-input min-w-0 flex-1 text-xs"
            style={{ minHeight: '42px', padding: '6px 12px' }}
          />
          <button
            type="button"
            onClick={() => void runFoodLookup(false)}
            disabled={foodSearching}
            className="metricia-cta-btn flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 text-xs font-extrabold"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{foodSearching ? '...' : 'Check'}</span>
          </button>
          <button
            type="button"
            title="Force Gemini AI estimate for custom portions or meal combos"
            onClick={() => void runFoodLookup(true)}
            disabled={foodSearching}
            className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold transition-colors"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              color: 'var(--emerald-text)',
              border: '1px solid var(--emerald-border)',
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI</span>
          </button>
        </div>

        {/* Results / Quick Staples Header */}
        <div
          className="mt-3 mb-1.5 flex shrink-0 items-center justify-between gap-2 text-[11px] font-bold"
          style={{ color: 'var(--muted)' }}
        >
          <span className="truncate">
            {searchResults ? `Results (${searchResults.length})` : 'PH Convenience, Street Foods & Staples'}
          </span>
          {searchResults && (
            <button
              type="button"
              onClick={handleResetQuickStaples}
              className="shrink-0 cursor-pointer font-bold hover:underline"
              style={{ color: 'var(--emerald-text)' }}
            >
              Reset List
            </button>
          )}
        </div>

        {/* Scrollable Food List (capped height on mobile so Verdict card stays right below) */}
        <div className="metricia-scroll max-h-[240px] space-y-1.5 overflow-y-auto pr-1 lg:max-h-none lg:flex-1 lg:min-h-0">
          {activeList.map((item, idx) => {
            const active = idx === selectedFoodIdx;
            return (
              <div key={`${item.name}_${idx}`} className="relative flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedFoodIdx(idx)}
                  className="flex flex-1 min-w-0 cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--emerald-soft)',
                          border: '1.5px solid var(--emerald)',
                        }
                      : {
                          backgroundColor: 'var(--card-inner)',
                          border: '1px solid var(--border)',
                        }
                  }
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="truncate text-xs font-bold"
                        style={{ color: active ? 'var(--emerald-text)' : 'var(--text)' }}
                      >
                        {item.name}
                      </span>
                      {item.source === 'ai' && (
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.2 text-[9.5px] font-extrabold"
                          style={{ backgroundColor: 'var(--lavender-soft)', color: 'var(--lavender)' }}
                        >
                          AI
                        </span>
                      )}
                      {item.source === 'custom' && (
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.2 text-[9.5px] font-extrabold"
                          style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
                        >
                          Saved
                        </span>
                      )}
                    </div>
                    <div className="tabular-nums mt-0.5 truncate text-[10.5px]" style={{ color: 'var(--muted)' }}>
                      {item.serving} · {item.p}g P / {item.c}g C / {item.f}g F
                    </div>
                  </div>
                  <span
                    className="tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
                    style={{
                      backgroundColor: active ? 'rgba(44, 224, 152, 0.2)' : 'var(--input)',
                      color: active ? 'var(--emerald-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.kcal} kcal
                  </span>
                </button>

                {item.source === 'custom' && (
                  <button
                    type="button"
                    title="Remove from saved foods"
                    onClick={() => onDeleteCustomFood(item.name)}
                    className="shrink-0 cursor-pointer rounded-xl p-2 hover:opacity-80"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Right Column: Remaining Daily Budget + Verdict Simulator */}
      <section className="surface-card flex min-w-0 flex-col justify-between rounded-3xl p-4 lg:col-span-7 lg:h-full lg:min-h-0 xl:p-5">
        {/* Top Row: Date Stepper & Active Budget Status */}
        <div className="shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Utensils className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />
              <span className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                Remaining Budget
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
              >
                {activeTarget.shortLabel}
              </span>
            </div>

            <div
              className="flex shrink-0 items-center rounded-full p-0.5 text-xs font-bold"
              style={{ backgroundColor: 'var(--card-inner)', border: '1px solid var(--border)' }}
            >
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, -1))}
                aria-label="Previous day"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full sm:h-6 sm:w-6"
                style={{ color: 'var(--muted)' }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span
                className="tabular-nums whitespace-nowrap px-2 text-[11px] sm:text-[11.5px]"
                style={{ color: isToday ? 'var(--emerald-text)' : 'var(--text)' }}
              >
                {isToday ? `Today, ${formatShortDate(selectedDate)}` : formatShortDate(selectedDate)}
              </span>
              <button
                type="button"
                onClick={() => onChangeDate(shiftDateISO(selectedDate, 1))}
                aria-label="Next day"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full sm:h-6 sm:w-6"
                style={{ color: 'var(--muted)' }}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Calorie, Protein & Fat Ceiling Progress Strips */}
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="surface-subcard rounded-2xl p-2.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold">
                <span className="flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                  <Flame className="h-3.5 w-3.5 shrink-0" style={{ color: calBarColor }} />
                  <span>Calories</span>
                </span>
                <span className="tabular-nums font-bold" style={{ color: 'var(--text)' }}>
                  {calNum.toLocaleString()} / {activeTarget.kcal.toLocaleString()}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
                <motion.div
                  initial={false}
                  animate={{ width: `${calFillPct}%` }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: calBarColor }}
                />
              </div>
              <div className="tabular-nums mt-1 text-[10.5px]" style={{ color: 'var(--muted)' }}>
                {calDiff >= 0
                  ? `${calDiff.toLocaleString()} kcal left`
                  : `+${Math.abs(calDiff).toLocaleString()} kcal over`}
              </div>
            </div>

            <div className="surface-subcard rounded-2xl p-2.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>Protein</span>
                <span className="tabular-nums font-bold" style={{ color: 'var(--text)' }}>
                  {protNum} / {protTarget}g
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
                <motion.div
                  initial={false}
                  animate={{ width: `${protFillPct}%` }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: protHit ? 'var(--emerald)' : 'var(--sky)' }}
                />
              </div>
              <div className="tabular-nums mt-1 text-[10.5px]" style={{ color: protHit ? 'var(--emerald-text)' : 'var(--muted)' }}>
                {protHit ? `Hit (${fatSnap.proteinPerKg}g/kg)` : `${protTarget - protNum}g left (${fatSnap.proteinPerKg}g/kg)`}
              </div>
            </div>

            <div className="surface-subcard rounded-2xl p-2.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold">
                <span style={{ color: 'var(--text-secondary)' }}>Fat Ceiling</span>
                <span className="tabular-nums font-bold" style={{ color: 'var(--text)' }}>
                  {fatNum} / {fatTarget}g
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--track)' }}>
                <motion.div
                  initial={false}
                  animate={{ width: `${fatFillPct}%` }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: fatBarColor }}
                />
              </div>
              <div
                className="tabular-nums mt-1 text-[10.5px]"
                style={{ color: fatDiff < -5 ? 'var(--coral)' : 'var(--muted)' }}
              >
                {fatDiff >= 0 ? `${fatDiff}g left (9 kcal/g)` : `+${Math.abs(fatDiff)}g over limit!`}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Middle Area on Desktop so Fat-Burn Calc + Verdict both fit cleanly */}
        <div className="metricia-scroll my-2.5 flex flex-col gap-2.5 lg:my-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
          <FatBurnInsightPanel snapshot={fatSnap} dateKey={selectedDate} />

          {/* Selected Food Verdict Card */}
          {selectedFood && foodEval && (
            <div className="surface-subcard flex flex-1 flex-col justify-between rounded-2xl p-3 xl:p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h4 className="text-sm font-extrabold sm:text-[15px]" style={{ color: 'var(--text)' }}>
                    {selectedFood.name}
                  </h4>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                    style={{
                      backgroundColor: selectedFood.source === 'ai' ? 'var(--lavender-soft)' : 'var(--input)',
                      color: selectedFood.source === 'ai' ? 'var(--lavender)' : 'var(--muted)',
                    }}
                  >
                    {sourceLabel(selectedFood.source)}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold"
                    style={
                      foodEval.tone === 'green'
                        ? {
                            backgroundColor: 'var(--emerald-soft)',
                            color: 'var(--emerald-text)',
                            border: '1px solid var(--emerald-border)',
                          }
                        : foodEval.tone === 'amber'
                          ? {
                              backgroundColor: 'var(--amber-soft)',
                              color: 'var(--amber)',
                              border: '1px solid var(--amber-border)',
                            }
                          : {
                              backgroundColor: 'var(--coral-soft)',
                              color: 'var(--coral)',
                              border: '1px solid var(--coral-border)',
                            }
                    }
                  >
                    {foodEval.verdictLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--muted)' }}>
                  Serving: {selectedFood.serving} × {foodPortionMult || 1}
                </p>
              </div>

              {/* Portion Multiplier Presets + Bookmark */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-1">
                {!alreadySavedCustom && (
                  <button
                    type="button"
                    onClick={handleBookmarkFood}
                    title="Save to your offline custom foods"
                    className="mr-0.5 flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold sm:mr-1 sm:px-2 sm:py-1"
                    style={{
                      backgroundColor: 'var(--emerald-soft)',
                      color: 'var(--emerald-text)',
                      border: '1px solid var(--emerald-border)',
                    }}
                  >
                    <BookmarkPlus className="h-3 w-3" />
                    <span>Save Food</span>
                  </button>
                )}

                {PORTION_PRESETS.map((p) => {
                  const active = foodPortionMult === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setFoodPortionMult(p)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold sm:px-2 sm:py-1"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--emerald)',
                              color: 'var(--cta-text)',
                            }
                          : {
                              backgroundColor: 'var(--input)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border)',
                            }
                      }
                    >
                      {p}×
                    </button>
                  );
                })}
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="10"
                  aria-label="Custom portion multiplier"
                  value={foodPortionMult}
                  onChange={(e) => setFoodPortionMult(e.target.value)}
                  className="metricia-input tabular-nums text-center text-xs"
                  style={{ width: '58px', minHeight: '32px', padding: '2px 5px' }}
                />
              </div>
            </div>

            {/* 4 Scaled Macro Tiles */}
            <div className="my-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-4 lg:my-2.5">
              <div className="surface-inset rounded-xl p-2 text-center">
                <div className="truncate text-[10px] font-semibold sm:text-[10.5px]" style={{ color: 'var(--muted)' }}>
                  Calories
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold" style={{ color: 'var(--emerald-text)' }}>
                  {foodEval.scaledKcal}
                </div>
              </div>
              <div className="surface-inset rounded-xl p-2 text-center">
                <div className="truncate text-[10px] font-semibold sm:text-[10.5px]" style={{ color: 'var(--muted)' }}>
                  Protein
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold">
                  {foodEval.scaledP}g
                </div>
              </div>
              <div className="surface-inset rounded-xl p-2 text-center">
                <div className="truncate text-[10px] font-semibold sm:text-[10.5px]" style={{ color: 'var(--muted)' }}>
                  Carbs
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold">
                  {foodEval.scaledC}g
                </div>
              </div>
              <div className="surface-inset rounded-xl p-2 text-center">
                <div className="truncate text-[10px] font-semibold sm:text-[10.5px]" style={{ color: 'var(--muted)' }}>
                  Fat
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold">
                  {foodEval.scaledF}g
                </div>
              </div>
            </div>

              {/* Actionable Rule-Based Recommendation + Optional AI Basis Note */}
              <div className="surface-inset space-y-1 rounded-xl px-3 py-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {selectedFood.note && (
                  <p className="text-[11px]" style={{ color: 'var(--lavender)' }}>
                    <strong>Note:</strong> {selectedFood.note}
                  </p>
                )}
                <p>
                  <strong style={{ color: 'var(--text)' }}>{foodEval.headline}</strong> {foodEval.detail}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 1-Click Add CTA */}
        <motion.button
          type="button"
          whileHover={{ y: -1, filter: 'brightness(1.04)' }}
          whileTap={{ scale: 0.99 }}
          onClick={handleAddToNutrition}
          className="metricia-cta-btn shrink-0 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold tracking-tight sm:py-2.5 xl:py-3"
        >
          <Plus className="h-4 w-4 stroke-[2.8]" />
          <span>Add to {isToday ? "Today's" : formatShortDate(selectedDate)} Nutrition</span>
        </motion.button>
      </section>
    </div>
  );
}
