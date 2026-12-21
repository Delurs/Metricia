import { LOCAL_FOOD_DATABASE } from '../constants/defaults';
import type { DayTypeTarget, FoodItem } from '../types/metricia';

export function cleanNaturalFoodQuery(raw: string): string {
  let q = String(raw || '').trim();
  q = q.replace(/[?!.]+$/g, '').trim();
  q = q.replace(/^(hey|hi|hello)\s+/i, '');
  q = q.replace(/^(can|could|should|may)\s+i\s+(eat|have|drink|fit|take)\s+(this|these|some|a|an|my)?\s*/i, '');
  q = q.replace(/^is\s+(.+?)\s+(ok|okay|fine|good|allowed|healthy)(\s+to\s+eat)?$/i, '$1');
  return q.trim() || raw.trim();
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

export async function searchFoodDatabase(rawQuery: string): Promise<FoodItem[]> {
  const cleaned = cleanNaturalFoodQuery(rawQuery);
  const qLower = cleaned.toLowerCase();

  const localMatches = LOCAL_FOOD_DATABASE.filter((item) => {
    const hay = item.name.toLowerCase();
    return (
      hay.includes(qLower) ||
      qLower
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .every((w) => hay.includes(w))
    );
  });

  const apiMatches: FoodItem[] = [];
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4200);
  try {
    if (/^\d{8,14}$/.test(cleaned)) {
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
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(cleaned)}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,brands,serving_size,serving_quantity,nutriments`;
      const resp = await fetch(url, { signal: controller.signal });
      if (resp.ok) {
        const data = (await resp.json()) as { products?: OffProductRaw[] };
        if (Array.isArray(data.products)) {
          for (const p of data.products) {
            const norm = normalizeOffProduct(p);
            if (norm) apiMatches.push(norm);
            if (apiMatches.length >= 5) break;
          }
        }
      }
    }
  } catch {
    // Graceful offline / timeout fallback to local database
  } finally {
    window.clearTimeout(timer);
  }

  const combined = [...localMatches];
  for (const m of apiMatches) {
    if (!combined.some((c) => c.name.toLowerCase() === m.name.toLowerCase())) {
      combined.push(m);
    }
  }
  return combined.slice(0, 6);
}

export interface FoodAdviceEvaluation {
  scaledKcal: number;
  scaledP: number;
  scaledC: number;
  scaledF: number;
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
): FoodAdviceEvaluation {
  const mult = Math.max(0.25, multiplier || 1);
  const scaledKcal = Math.round(item.kcal * mult);
  const scaledP = Number((item.p * mult).toFixed(1));
  const scaledC = Number((item.c * mult).toFixed(1));
  const scaledF = Number((item.f * mult).toFixed(1));

  const remCalAfter = target.kcal - (currentCal + scaledKcal);
  const remProtAfter = Math.max(0, (target.protein || 145) - (currentProt + scaledP));
  const minKcalForRemainingProt = Math.round(remProtAfter * 4.3);

  const hour = new Date().getHours();
  const timeNote =
    hour < 12
      ? "It's still morning — leave comfortable headroom for lunch and a high-protein dinner."
      : hour < 18
        ? "It's afternoon — keep enough budget open for dinner protein."
        : 'Evening check — judged directly against what remains in your daily budget.';

  if (remCalAfter < -80) {
    const over = Math.abs(remCalAfter);
    const halfKcal = Math.round(scaledKcal * 0.5);
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      tone: 'coral',
      verdictLabel: 'Over Budget Today',
      headline: `Pushes you +${over.toLocaleString()} kcal over your ${target.kcal.toLocaleString()} kcal (${target.shortLabel}) target.`,
      detail: `Trim to a 0.5× portion (~${halfKcal} kcal) if you want a taste now, or save a full serving for your ${weekendKcal.toLocaleString()} kcal Weekend day.`,
    };
  }

  if (remCalAfter < minKcalForRemainingProt && remProtAfter >= 20) {
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      tone: 'amber',
      verdictLabel: 'Tight on Protein Room',
      headline: `Calories fit (${remCalAfter >= 0 ? `${remCalAfter} kcal left` : `+${Math.abs(remCalAfter)} kcal`}), but you still need ${Math.round(remProtAfter)}g protein today (~${minKcalForRemainingProt} kcal even from lean sources).`,
      detail: `Have a 0.5× portion and pair or follow with chicken breast, tuna in water, egg whites, or whey. ${timeNote}`,
    };
  }

  if (remCalAfter < 80) {
    return {
      scaledKcal,
      scaledP,
      scaledC,
      scaledF,
      tone: 'amber',
      verdictLabel: 'Fits (At Ceiling)',
      headline: `Lands right at your calorie ceiling (${remCalAfter >= 0 ? `${remCalAfter} kcal remaining` : `+${Math.abs(remCalAfter)} kcal`}) with ${Math.round(remProtAfter)}g protein left.`,
      detail: 'Good to eat as long as the rest of your meals for today are already logged.',
    };
  }

  return {
    scaledKcal,
    scaledP,
    scaledC,
    scaledF,
    tone: 'green',
    verdictLabel: 'Yes — Fits Budget',
    headline: `Fits cleanly with ${remCalAfter.toLocaleString()} kcal remaining and ${Math.round(remProtAfter)}g protein left to reach ${target.protein}g.`,
    detail: timeNote,
  };
}
