import Constants from 'expo-constants';
import type { FoodItem } from '@/src/models';

const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1';

// USDA FoodData Central nutrient IDs
const NUTRIENT = {
  calories: 1008,
  protein: 1003,
  carbs: 1005,
  fat: 1004,
};

// ── Internal USDA types ────────────────────────────────────────────
interface USDAFood {
  fdcId: number;
  description: string;
  brandOwner?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  dataType: string;
  foodNutrients: Array<{ nutrientId: number; value: number }>;
}

// ── Internal OFF types ─────────────────────────────────────────────
interface OFFProduct {
  product_name?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: {
    'energy-kcal_100g'?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
  };
}

// ── Helpers ────────────────────────────────────────────────────────
function getNutrient(
  nutrients: USDAFood['foodNutrients'],
  id: number
): number | null {
  const found = nutrients.find((n) => n.nutrientId === id);
  return found != null ? found.value : null;
}

export function normalizeUSDA(food: USDAFood): FoodItem | null {
  const calories = getNutrient(food.foodNutrients, NUTRIENT.calories);
  const protein = getNutrient(food.foodNutrients, NUTRIENT.protein);
  const carbs = getNutrient(food.foodNutrients, NUTRIENT.carbs);
  const fat = getNutrient(food.foodNutrients, NUTRIENT.fat);

  if (calories === null || protein === null || carbs === null || fat === null) {
    return null;
  }

  const servingSize = food.servingSize ?? 100;
  const servingLabel = food.servingSize
    ? `${food.servingSize}${food.servingSizeUnit ?? 'g'}`
    : '100g';

  return {
    id: `usda-${food.fdcId}`,
    name: food.description,
    brand: food.brandOwner,
    source: 'usda',
    servingSize,
    servingLabel,
    per100g: { calories, protein, carbs, fat },
  };
}

export function normalizeOFF(product: OFFProduct): FoodItem | null {
  const n = product.nutriments;
  if (!n) return null;

  const calories = n['energy-kcal_100g'];
  const protein = n.proteins_100g;
  const carbs = n.carbohydrates_100g;
  const fat = n.fat_100g;

  if (
    calories == null || protein == null ||
    carbs == null || fat == null
  ) return null;

  const name = product.product_name?.trim();
  if (!name) return null;

  // Parse "170g" or "30.5g" from serving_size string
  const gramsMatch = product.serving_size?.match(/(\d+(?:\.\d+)?)\s*g/i);
  const servingSize = gramsMatch ? parseFloat(gramsMatch[1]) : 100;
  const servingLabel = product.serving_size ?? '100g';

  return {
    id: `off-${name.toLowerCase().replace(/\s+/g, '-').slice(0, 40)}`,
    name,
    brand: product.brands?.split(',')[0]?.trim(),
    source: 'off',
    servingSize,
    servingLabel,
    per100g: { calories, protein, carbs, fat },
  };
}

export function deduplicateByName(items: FoodItem[]): FoodItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.name.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ── API calls ──────────────────────────────────────────────────────
async function searchUSDA(query: string): Promise<FoodItem[]> {
  const apiKey =
    (Constants.expoConfig?.extra?.usdaApiKey as string | undefined) ??
    'DEMO_KEY';
  const params = new URLSearchParams({
    api_key: apiKey,
    query,
    pageSize: '10',
    dataType: 'Survey (FNDDS),SR Legacy,Branded',
  });
  const res = await fetch(`${USDA_BASE}/foods/search?${params.toString()}`);
  if (!res.ok) throw new Error(`USDA ${res.status}`);
  const json = (await res.json()) as { foods?: USDAFood[] };
  return (json.foods ?? [])
    .map(normalizeUSDA)
    .filter((f): f is FoodItem => f !== null);
}

async function searchOFF(query: string): Promise<FoodItem[]> {
  const params = new URLSearchParams({
    search_terms: query,
    json: '1',
    page_size: '10',
    fields: 'product_name,brands,nutriments,serving_size',
  });
  const res = await fetch(
    `https://world.openfoodfacts.org/cgi/search.pl?${params.toString()}`
  );
  if (!res.ok) throw new Error(`OFF ${res.status}`);
  const json = (await res.json()) as { products?: OFFProduct[] };
  return (json.products ?? [])
    .map(normalizeOFF)
    .filter((f): f is FoodItem => f !== null);
}

// ── Public API ─────────────────────────────────────────────────────
/**
 * Search USDA first. If fewer than 3 results, append Open Food Facts results
 * and deduplicate by name (USDA takes precedence).
 */
export async function searchFoods(query: string): Promise<FoodItem[]> {
  let usdaResults: FoodItem[] = [];
  try {
    usdaResults = await searchUSDA(query);
    if (usdaResults.length >= 3) return usdaResults;
  } catch {
    // USDA unavailable — fall through to OFF
  }
  const offResults = await searchOFF(query);
  return deduplicateByName([...usdaResults, ...offResults]);
}
