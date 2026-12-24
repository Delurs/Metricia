import { LOCAL_FOOD_DATABASE } from '../constants/defaults';
import type { DayTypeTarget, FoodItem } from '../types/metricia';

const STOP_WORDS = new Set([
  'i',
  'im',
  'ive',
  'just',
  'ate',
  'eat',
  'eating',
  'had',
  'have',
  'having',
  'drank',
  'drink',
  'drinking',
  'bought',
  'ordered',
  'consumed',
  'from',
  'at',
  'in',
  'on',
  'the',
  'a',
  'an',
  'some',
  'this',
  'that',
  'these',
  'those',
  'my',
  'for',
  'of',
  'to',
  'can',
  'could',
  'should',
  'would',
  'may',
  'is',
  'it',
  'ok',
  'okay',
  'fine',
  'good',
  'allowed',
  'healthy',
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'merienda',
  'today',
  'tonight',
  'earlier',
  'about',
  'what',
  'how',
  'many',
  'much',
  'calories',
  'macros',
  'nutrition',
  'facts',
]);

function normalizeSpelling(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\bsandwhich(es)?\b/g, 'sandwich')
    .replace(/\bspagetti\b/g, 'spaghetti')
    .replace(/\b7[\s-]*eleven\b/g, '7 eleven')
    .replace(/\b7[\s-]*11\b/g, '7 eleven')
    .replace(/\b711\b/g, '7 eleven')
    .replace(/\buncle\s+john\b/g, 'uncle johns')
    .replace(/\bministop\b/g, 'uncle johns ministop')
    .replace(/\bmc\s*donald'?s?\b/g, 'mcdonalds')
    .replace(/[?!.,;:/()+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanNaturalFoodQuery(raw: string): string {
  let q = String(raw || '').trim();
  q = q.replace(/[?!.]+$/g, '').trim();
  q = q.replace(/^(hey|hi|hello)\s+/i, '');
  q = q.replace(
    /^(i\s+(just\s+)?)?(ate|had|drank|ordered|bought|consumed|want\s+to\s+eat|wanna\s+eat)\s+(some|a|an|this|these|my)?\s*/i,
    '',
  );
  q = q.replace(/^(can|could|should|may)\s+i\s+(eat|have|drink|fit|take)\s+(this|these|some|a|an|my)?\s*/i, '');
  q = q.replace(/^is\s+(.+?)\s+(ok|okay|fine|good|allowed|healthy)(\s+to\s+eat)?$/i, '$1');
  return q.trim() || raw.trim();
}

export function extractFoodTokens(raw: string): string[] {
  const norm = normalizeSpelling(cleanNaturalFoodQuery(raw));
  return norm
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

function isMultiFoodComboQuery(raw: string): boolean {
  const cleaned = cleanNaturalFoodQuery(raw).toLowerCase();
  return /\b(and|plus)\b/.test(cleaned) || cleaned.includes('+');
}

interface ScoredItem {
  item: FoodItem;
  score: number;
  fullMatch: boolean;
}

function scoreLocalDatabase(rawQuery: string, customFoods: FoodItem[]): ScoredItem[] {
  const cleanedNorm = normalizeSpelling(cleanNaturalFoodQuery(rawQuery));
  const tokens = extractFoodTokens(rawQuery);
  // Keep "7" when paired with "eleven"
  if (cleanedNorm.includes('7 eleven') && !tokens.includes('7')) {
    tokens.push('7');
  }

  if (tokens.length === 0 && !cleanedNorm) return [];

  const pool: FoodItem[] = [...customFoods, ...LOCAL_FOOD_DATABASE];
  const scored: ScoredItem[] = [];

  for (const item of pool) {
    const hay = normalizeSpelling(`${item.name} ${(item.aliases ?? []).join(' ')}`);
    let matchedCount = 0;
    for (const tk of tokens) {
      const singular = tk.length > 4 && tk.endsWith('s') ? tk.slice(0, -1) : tk;
      if (hay.includes(tk) || (singular !== tk && hay.includes(singular))) {
        matchedCount++;
      }
    }

    if (tokens.length === 0) {
      if (hay.includes(cleanedNorm)) {
        scored.push({ item, score: 100, fullMatch: true });
      }
      continue;
    }

    const ratio = matchedCount / tokens.length;
    if (matchedCount === 0 || ratio < 0.5) continue;

    const fullMatch = matchedCount === tokens.length;
    let score = ratio * 80 + matchedCount * 12;
    if (fullMatch) score += 35;
    if (normalizeSpelling(item.name).includes(cleanedNorm)) score += 25;
    if (item.source === 'custom') score += 8;

    scored.push({ item, score, fullMatch });
  }

  return scored.sort((a, b) => b.score - a.score);
}

interface OffProductRaw {
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

function normalizeOffProduct(prod?: OffProductRaw | null): FoodItem | null {
  if (!prod) return null;
  const n = prod.nutriments ?? {};
  const nameBase = (prod.product_name ?? '').trim();
  if (!nameBase) return null;

  const brand = (prod.brands ?? '').split(',')[0].trim();
  const title = brand && !nameBase.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${nameBase}` : nameBase;

  const servingKcalNum = Number(n['energy-kcal_serving']);
  if (Number.isFinite(servingKcalNum) && servingKcalNum > 0) {
    return {
      name: title,
      serving: prod.serving_size ? `1 serving (${prod.serving_size})` : '1 serving',
      kcal: Math.round(servingKcalNum),
      p: Number(Number(n.proteins_serving ?? 0).toFixed(1)),
      c: Number(Number(n.carbohydrates_serving ?? 0).toFixed(1)),
      f: Number(Number(n.fat_serving ?? 0).toFixed(1)),
      source: 'off',
    };
  }

  const kcal100 = Number(n['energy-kcal_100g'] ?? n['energy-kcal']);
  if (!Number.isFinite(kcal100) || kcal100 <= 0) return null;
  const servQty = Number(prod.serving_quantity);
  const factor = Number.isFinite(servQty) && servQty > 0 && servQty <= 500 ? servQty / 100 : 1;

  return {
    name: title,
    serving: factor !== 1 ? `1 serving (${Math.round(servQty)}g)` : 'per 100g',
    kcal: Math.round(kcal100 * factor),
    p: Number((Number(n.proteins_100g ?? 0) * factor).toFixed(1)),
    c: Number((Number(n.carbohydrates_100g ?? 0) * factor).toFixed(1)),
    f: Number((Number(n.fat_100g ?? 0) * factor).toFixed(1)),
    source: 'off',
  };
}

interface GeminiFoodEstimateRaw {
  items?: Array<{
    name?: string;
    serving?: string;
    kcal?: number;
    p?: number;
    c?: number;
    f?: number;
    note?: string;
  }>;
}

let cachedModelListKey = '';
let cachedModelNames: string[] = [];

interface GeminiModelListRaw {
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
}

async function resolveAvailableGeminiModels(cleanKey: string): Promise<string[]> {
  if (cachedModelListKey === cleanKey && cachedModelNames.length > 0) {
    return cachedModelNames;
  }

  const fallbackModels = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash-lite'];
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`,
      { signal: controller.signal },
    );
    if (!resp.ok) return fallbackModels;

    const data = (await resp.json()) as GeminiModelListRaw;
    const supported = (data.models ?? [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name ?? '').replace(/^models\//, '').trim())
      .filter(
        (name) =>
          name.startsWith('gemini-') &&
          !name.includes('embedding') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !name.includes('audio') &&
          !name.includes('veo') &&
          !name.includes('imagen'),
      );

    if (supported.length === 0) return fallbackModels;

    const rankModel = (name: string): number => {
      const isFlash = name.includes('flash');
      const isLite = name.includes('lite');
      const isPreview = name.includes('preview') || name.includes('exp');
      const isLatest = name.includes('latest');
      if (isFlash && !isLite && !isPreview && !isLatest) return 1;
      if (isFlash && !isLite && isLatest) return 2;
      if (isFlash && isLite && !isPreview) return 3;
      if (isFlash && !isLite && isPreview) return 4;
      if (isFlash) return 5;
      if (name.includes('pro') && !isPreview) return 6;
      return 7;
    };

    const sorted = [...supported].sort((a, b) => {
      const rDiff = rankModel(a) - rankModel(b);
      if (rDiff !== 0) return rDiff;
      return b.localeCompare(a);
    });

    // Try up to 4 top discovered models
    const merged = Array.from(new Set([...sorted.slice(0, 4), ...fallbackModels]));
    cachedModelListKey = cleanKey;
    cachedModelNames = merged;
    return merged;
  } catch {
    return fallbackModels;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function estimateFoodWithGemini(
  rawQuery: string,
  apiKey: string,
  userContextHint?: string,
): Promise<FoodItem[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Add your free Gemini API key first to use AI estimation.');
  }

  const contextBlock = userContextHint
    ? `\nUser's live fat-loss & muscle-retention context today: ${userContextHint}\nFactor this into "note" (e.g. warn strictly if fat/oil is high on a low-activity day, or highlight protein-to-calorie efficiency).`
    : '';

  const prompt = `You are a precision sports nutritionist & evidence-based fat-loss coach with deep knowledge of Philippine convenience stores (7-Eleven PH, Uncle John's/Ministop, Lawson, FamilyMart), Philippine street foods (tusok-tusok, siomai, ihaw, merienda), Filipino fast-food chains (Jollibee, McDo PH, Mang Inasal, Chowking, KFC PH), karinderya ulam, supplements (Pure Form Creatine, Kirkland Fish Oil), and global foods.${contextBlock}

User query: "${rawQuery.trim()}"

Return realistic, honest calorie and macro estimates in strict JSON with this exact shape:
{
  "items": [
    {
      "name": "Clear descriptive food/brand name",
      "serving": "Realistic serving size matching the user's stated quantity (or 1 standard serving if unspecified)",
      "kcal": 350,
      "p": 22,
      "c": 28,
      "f": 16,
      "note": "Brief 1-2 sentence sports-nutrition note covering cooking oil/fat density, protein quality for muscle retention, or fat-loss fit."
    }
  ]
}

Rules:
- Return 1 to 3 items in "items".
- Item 1 MUST directly represent the full meal/quantity described by the user.
- If preparation could vary (e.g. steamed vs fried, with rice vs no rice), include 1-2 common variants as Items 2-3.
- Ensure kcal roughly aligns with (4*p + 4*c + 9*f). Round kcal to an integer and p/c/f to at most 1 decimal.`;

  const models = await resolveAvailableGeminiModels(cleanKey);
  let lastErr = 'Gemini AI estimation failed';

  for (const model of models) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        },
      );

      if (!resp.ok) {
        if (resp.status === 400 || resp.status === 403) {
          throw new Error('Invalid Gemini API key — double-check your key from Google AI Studio.');
        }
        if (resp.status === 429) {
          throw new Error('Gemini free-tier rate limit reached — wait a moment and try again.');
        }
        lastErr = `Gemini API HTTP ${resp.status}`;
        continue;
      }

      const json = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) continue;

      const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleanedJson) as GeminiFoodEstimateRaw;
      if (!Array.isArray(parsed.items)) continue;

      const validItems: FoodItem[] = parsed.items
        .filter((x) => Boolean(x && x.name && Number(x.kcal) > 0))
        .slice(0, 3)
        .map((x) => ({
          name: String(x.name).trim(),
          serving: String(x.serving || '1 serving').trim(),
          kcal: Math.max(1, Math.round(Number(x.kcal) || 0)),
          p: Math.max(0, Number(Number(x.p || 0).toFixed(1))),
          c: Math.max(0, Number(Number(x.c || 0).toFixed(1))),
          f: Math.max(0, Number(Number(x.f || 0).toFixed(1))),
          source: 'ai' as const,
          note: x.note ? String(x.note).trim() : undefined,
        }));

      if (validItems.length > 0) {
        // Put the working model at the front of the cache for instant future lookups
        if (cachedModelNames[0] !== model) {
          cachedModelNames = [model, ...cachedModelNames.filter((m) => m !== model)];
        }
        return validItems;
      }
    } catch (err) {
      if (err instanceof Error && (err.message.includes('Invalid Gemini') || err.message.includes('rate limit'))) {
        throw err;
      }
      lastErr = err instanceof Error ? err.message : lastErr;
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error(lastErr);
}

export interface FoodSearchOptions {
  customFoods?: FoodItem[];
  geminiApiKey?: string;
  forceAi?: boolean;
  userContextHint?: string;
}

export interface FoodSearchResponse {
  items: FoodItem[];
  usedAi: boolean;
  aiError?: string;
}

export async function searchFoodDatabase(
  rawQuery: string,
  options: FoodSearchOptions = {},
): Promise<FoodSearchResponse> {
  const { customFoods = [], geminiApiKey = '', forceAi = false, userContextHint } = options;
  const cleaned = cleanNaturalFoodQuery(rawQuery);
  const tokens = extractFoodTokens(rawQuery);
  const isBarcode = /^\d{8,14}$/.test(cleaned);

  // Explicit "Ask AI" request
  if (forceAi && geminiApiKey.trim()) {
    const aiItems = await estimateFoodWithGemini(rawQuery, geminiApiKey, userContextHint);
    const localFallbacks = scoreLocalDatabase(rawQuery, customFoods).map((s) => s.item);
    return {
      items: [...aiItems, ...localFallbacks].slice(0, 8),
      usedAi: true,
    };
  }

  const scoredLocal = isBarcode ? [] : scoreLocalDatabase(rawQuery, customFoods);
  const hasHighConfidenceLocal = scoredLocal.some((s) => s.fullMatch) && !isMultiFoodComboQuery(rawQuery);

  // Query Open Food Facts for barcodes or packaged terms
  const apiMatches: FoodItem[] = [];
  const offSearchTerm = isBarcode ? cleaned : tokens.join(' ') || cleaned;

  if (offSearchTerm && (!hasHighConfidenceLocal || isBarcode)) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3800);
    try {
      if (isBarcode) {
        const resp = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleaned)}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`,
          { signal: controller.signal },
        );
        if (resp.ok) {
          const data = (await resp.json()) as { product?: OffProductRaw };
          const norm = normalizeOffProduct(data.product);
          if (norm) apiMatches.push(norm);
        }
      } else {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(offSearchTerm)}&search_simple=1&action=process&json=1&page_size=5&fields=product_name,brands,serving_size,serving_quantity,nutriments`;
        const resp = await fetch(url, { signal: controller.signal });
        if (resp.ok) {
          const data = (await resp.json()) as { products?: OffProductRaw[] };
          if (Array.isArray(data.products)) {
            for (const p of data.products) {
              const norm = normalizeOffProduct(p);
              if (norm) apiMatches.push(norm);
              if (apiMatches.length >= 4) break;
            }
          }
        }
      }
    } catch {
      // Offline / timeout fallback
    } finally {
      window.clearTimeout(timer);
    }
  }

  const combined: FoodItem[] = scoredLocal.map((s) => s.item);
  for (const m of apiMatches) {
    if (!combined.some((c) => c.name.toLowerCase() === m.name.toLowerCase())) {
      combined.push(m);
    }
  }

  // Automatic Layer 3 Gemini AI Fallback when key is present and query isn't an exact local/barcode hit
  if (geminiApiKey.trim() && !isBarcode && (!hasHighConfidenceLocal || combined.length === 0)) {
    try {
      const aiItems = await estimateFoodWithGemini(rawQuery, geminiApiKey, userContextHint);
      const merged: FoodItem[] = [...aiItems];
      for (const item of combined) {
        if (!merged.some((m) => m.name.toLowerCase() === item.name.toLowerCase())) {
          merged.push(item);
        }
      }
      return {
        items: merged.slice(0, 8),
        usedAi: true,
      };
    } catch (err) {
      return {
        items: combined.slice(0, 8),
        usedAi: false,
        aiError: err instanceof Error ? err.message : 'AI lookup unavailable',
      };
    }
  }

  return {
    items: combined.slice(0, 8),
    usedAi: false,
  };
}

export interface FoodEvalActivityContext {
  currentFat?: number;
  liftedToday?: boolean;
  cardioActive?: boolean;
  isStrictHighFatLowActivity?: boolean;
  estimatedTdeeKcal?: number;
}

export interface FoodAdviceEvaluation {
  scaledKcal: number;
  scaledP: number;
  scaledC: number;
  scaledF: number;
  fatAddedGramsEstimate: number;
  tone: 'green' | 'amber' | 'coral';
  verdictLabel: string;
  headline: string;
  detail: string;
}

export function evaluateFoodFit(
  item: FoodItem,
  multiplier: number,
  currentCal: number,
  currentProt: number,
  target: DayTypeTarget,
  weekendKcal: number,
  activityCtx: FoodEvalActivityContext = {},
): FoodAdviceEvaluation {
  const mult = Math.max(0.25, multiplier || 1);
  const scaledKcal = Math.round(item.kcal * mult);
  const scaledP = Number((item.p * mult).toFixed(1));
  const scaledC = Number((item.c * mult).toFixed(1));
  const scaledF = Number((item.f * mult).toFixed(1));

  const currentFat = activityCtx.currentFat ?? 0;
  const fatLimit = target.fat || 48;
  const remFatAfter = Number((fatLimit - (currentFat + scaledF)).toFixed(1));

  const remCalAfter = target.kcal - (currentCal + scaledKcal);
  const remProtAfter = Math.max(0, (target.protein || 145) - (currentProt + scaledP));
  const minKcalForRemainingProt = Math.round(remProtAfter * 4.3);

  const tdee = activityCtx.estimatedTdeeKcal ?? target.kcal + 400;
  const netDeficitAfter = tdee - (currentCal + scaledKcal);
  const fatBurnedAfterG = Math.round(netDeficitAfter / 7.7);

  const hour = new Date().getHours();
  const timeNote =
    hour < 12
      ? "It's still morning — leave headroom for lunch and a high-protein dinner."
      : hour < 18
        ? "It's afternoon — keep enough budget open for dinner protein."
        : 'Evening check — judged directly against your remaining daily budget.';

  // 1. Calorie budget blown -> Strict "Do Not Eat" deficit guard
  if (remCalAfter < -80) {
    const over = Math.abs(remCalAfter);
    const halfKcal = Math.round(scaledKcal * 0.5);
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      fatAddedGramsEstimate: Math.round(over / 7.7),
      tone: 'coral',
      verdictLabel: 'Do Not Eat — Over Budget',
      headline: `Do not eat this right now — it pushes you +${over.toLocaleString()} kcal over your ${target.kcal.toLocaleString()} kcal target and brings back the belly fat you worked hard to burn!`,
      detail: `Strict fix: skip it today, cut to a 0.5× portion (~${halfKcal} kcal) + 35m Zone 2 Air Walker, or save it for your ${weekendKcal.toLocaleString()} kcal Weekend day.`,
    };
  }

  // 2. Strict High-Fat + Low Lifting/Cardio violation!
  if (
    scaledF >= 12 &&
    remFatAfter < -6 &&
    (activityCtx.isStrictHighFatLowActivity || (!activityCtx.liftedToday && !activityCtx.cardioActive))
  ) {
    const fatOver = Math.abs(Math.round(remFatAfter));
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      fatAddedGramsEstimate: fatOver,
      tone: 'coral',
      verdictLabel: 'Strict Skip — High Fat',
      headline: `Strict Coach: Skip this — it packs ${scaledF}g fat (pushing you +${fatOver}g past your ${fatLimit}g fat limit) on a low-activity window with no lift or cardio logged.`,
      detail: `Dietary fat carries 9 kcal/g with near-zero thermic burn (0–3% TEF). Swap for grilled/steamed lean protein (chicken breast, inasal pecho, tuna in water, egg whites) or complete 35–45m Zone 2 cardio first.`,
    };
  }

  // 3. Moderate fat ceiling overshoot even when active
  if (scaledF >= 14 && remFatAfter < -8) {
    const fatOver = Math.abs(Math.round(remFatAfter));
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      fatAddedGramsEstimate: fatOver,
      tone: 'amber',
      verdictLabel: 'High Fat — Trim Portion',
      headline: `Calories fit (${remCalAfter} kcal left), but ${scaledF}g fat pushes daily fat +${fatOver}g over your ${fatLimit}g target.`,
      detail: `Keep the rest of today's meals nearly fat-free (lean protein + rice/veggies) or use a 0.5× portion so high lipid density doesn't crowd out recovery carbs & protein.`,
    };
  }

  // 4. Crowds out remaining protein requirement
  if (remCalAfter < minKcalForRemainingProt && remProtAfter >= 20) {
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      fatAddedGramsEstimate: 0,
      tone: 'amber',
      verdictLabel: 'Risks Muscle Protein Goal',
      headline: `Leaves ${remCalAfter >= 0 ? `${remCalAfter} kcal` : `0 kcal`} for ${Math.round(remProtAfter)}g remaining protein (~${minKcalForRemainingProt} kcal needed even from pure lean protein).`,
      detail: `In a deficit, falling short of ${target.protein}g protein risks burning lean muscle instead of fat. Take 0.5× and pair with whey, chicken breast, or tuna in water.`,
    };
  }

  // 5. Right at calorie ceiling
  if (remCalAfter < 80) {
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      fatAddedGramsEstimate: 0,
      tone: 'amber',
      verdictLabel: 'Fits (At Ceiling)',
      headline: `Lands at your daily ceiling (${remCalAfter >= 0 ? `${remCalAfter} kcal` : `+${Math.abs(remCalAfter)} kcal`}, ${Math.max(0, remFatAfter)}g fat left) — est. net burn ~${Math.max(0, fatBurnedAfterG)}g body fat today.`,
      detail: 'Good to eat only if all other meals and oils (including fish oil softgels) are already logged.',
    };
  }

  // 6. Clean fit!
  const protDensityNote =
    scaledKcal > 0 && (scaledP * 4) / scaledKcal >= 0.35
      ? ` High-protein pick (${Math.round(((scaledP * 4) / scaledKcal) * 100)}% kcal from protein) — great for muscle retention!`
      : '';

  return {
    scaledKcal,
    scaledP,
    scaledC,
    scaledF,
    fatAddedGramsEstimate: 0,
    tone: 'green',
    verdictLabel: 'Yes — Supports Fat Loss',
    headline: `Fits cleanly: ${remCalAfter.toLocaleString()} kcal, ${Math.round(remProtAfter)}g P, and ${Math.max(0, remFatAfter)}g F left (est. ~${Math.max(0, fatBurnedAfterG)}g fat burned today).${protDensityNote}`,
    detail: timeNote,
  };
}
