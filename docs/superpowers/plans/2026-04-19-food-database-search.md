# Food Database Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace manual macro-entry meal logging with a search-first experience backed by USDA FoodData Central + Open Food Facts, with serving size picker and Firestore-based recent foods.

**Architecture:** A new `foodDatabase` service handles all API calls and returns a normalized `FoodItem` type. A `useFoodSearch` hook debounces queries against that service. A `useRecentFoods` hook derives the 20 most recently logged foods from the athlete's existing Firestore nutrition logs. A new `food-search` screen is the primary entry point for meal logging; the existing manual `log` screen becomes a fallback.

**Tech Stack:** React Native, Expo Router, Firestore (existing), USDA FoodData Central REST API (free key), Open Food Facts REST API (no key needed), `expo-constants` for API key access.

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `src/models/index.ts` | Modify | Add `FoodItem` interface |
| `app.json` | Modify | Add `usdaApiKey` placeholder to `extra` |
| `src/services/foodDatabase.ts` | Create | USDA + OFF API calls, normalization, fallback logic |
| `src/hooks/useFoodSearch.ts` | Create | Debounced search hook (300ms) |
| `src/hooks/useRecentFoods.ts` | Create | Derives 20 recent foods from Firestore nutrition logs |
| `app/(tabs)/nutrition/food-search.tsx` | Create | Search screen with result list + food detail bottom sheet |
| `app/(tabs)/nutrition/_layout.tsx` | Modify | Add `food-search` route |
| `app/(tabs)/nutrition/index.tsx` | Modify | Route "Add Meal" to `food-search` instead of `log` |
| `app/(tabs)/nutrition/log.tsx` | Modify | Remove quick-add preset buttons |
| `__tests__/services/foodDatabase.test.ts` | Create | Unit tests for normalization + dedup |
| `__tests__/hooks/useFoodSearch.test.ts` | Create | Tests for debounce, loading, error |
| `__tests__/hooks/useRecentFoods.test.ts` | Create | Tests for dedup + limit logic |

---

## Task 1: Add `FoodItem` to models and USDA key to `app.json`

**Files:**
- Modify: `src/models/index.ts`
- Modify: `app.json`

- [ ] **Step 1: Add FoodItem interface to `src/models/index.ts`**

Add after the `Meal` interface (end of file):

```typescript
export interface FoodItem {
  id: string;            // "usda-{fdcId}" or "off-{slug}" or "recent-{name}"
  name: string;          // e.g. "Chicken Breast, cooked"
  brand?: string;        // e.g. "Tyson" — packaged foods only
  source: 'usda' | 'off';
  servingSize: number;   // default serving in grams (e.g. 174)
  servingLabel: string;  // human label e.g. "174g" or "1 breast"
  per100g: {
    calories: number;
    protein: number;     // grams
    carbs: number;       // grams
    fat: number;         // grams
  };
}
```

- [ ] **Step 2: Add USDA API key placeholder to `app.json`**

In `app.json`, add `usdaApiKey` inside `extra` (after `stripePublishableKey`):

```json
"extra": {
  "router": {},
  "eas": {
    "projectId": "d9b45395-b52e-4a5d-8c3c-d07bc54bdb49"
  },
  "stripePublishableKey": "pk_test_REPLACE_WITH_YOUR_STRIPE_PUBLISHABLE_KEY",
  "usdaApiKey": "DEMO_KEY"
}
```

Note: `DEMO_KEY` is a valid USDA key for testing (rate-limited to 30 req/hour). Replace with a free key from https://fdc.nal.usda.gov/api-key-signup before production.

- [ ] **Step 3: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/models/index.ts app.json
git commit -m "feat(nutrition): add FoodItem model and USDA API key config"
```

---

## Task 2: Create `foodDatabase` service

**Files:**
- Create: `src/services/foodDatabase.ts`
- Create: `__tests__/services/foodDatabase.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `__tests__/services/foodDatabase.test.ts`:

```typescript
import {
  normalizeUSDA,
  normalizeOFF,
  deduplicateByName,
} from '../../src/services/foodDatabase';

const VALID_USDA_FOOD = {
  fdcId: 171477,
  description: 'Chicken Breast, cooked',
  brandOwner: 'Generic',
  servingSize: 174,
  servingSizeUnit: 'g',
  dataType: 'SR Legacy',
  foodNutrients: [
    { nutrientId: 1008, value: 165 },
    { nutrientId: 1003, value: 31 },
    { nutrientId: 1005, value: 0 },
    { nutrientId: 1004, value: 3.6 },
  ],
};

const VALID_OFF_PRODUCT = {
  product_name: 'Greek Yogurt',
  brands: 'Fage, Other',
  serving_size: '170g',
  nutriments: {
    'energy-kcal_100g': 97,
    proteins_100g: 10,
    carbohydrates_100g: 4,
    fat_100g: 5,
  },
};

describe('normalizeUSDA', () => {
  it('returns a FoodItem for a valid USDA food', () => {
    const result = normalizeUSDA(VALID_USDA_FOOD);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Chicken Breast, cooked');
    expect(result!.source).toBe('usda');
    expect(result!.per100g.calories).toBe(165);
    expect(result!.per100g.protein).toBe(31);
    expect(result!.per100g.carbs).toBe(0);
    expect(result!.per100g.fat).toBe(3.6);
    expect(result!.servingSize).toBe(174);
    expect(result!.servingLabel).toBe('174g');
    expect(result!.id).toBe('usda-171477');
  });

  it('returns null when calories nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1008),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when protein nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1003),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when carbs nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1005),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when fat nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1004),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('defaults servingSize to 100 and servingLabel to "100g" when not provided', () => {
    const food = { ...VALID_USDA_FOOD, servingSize: undefined, servingSizeUnit: undefined };
    const result = normalizeUSDA(food);
    expect(result!.servingSize).toBe(100);
    expect(result!.servingLabel).toBe('100g');
  });
});

describe('normalizeOFF', () => {
  it('returns a FoodItem for a valid OFF product', () => {
    const result = normalizeOFF(VALID_OFF_PRODUCT);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Greek Yogurt');
    expect(result!.brand).toBe('Fage');
    expect(result!.source).toBe('off');
    expect(result!.per100g.calories).toBe(97);
    expect(result!.per100g.protein).toBe(10);
    expect(result!.servingSize).toBe(170);
    expect(result!.servingLabel).toBe('170g');
  });

  it('returns null when product_name is missing', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, product_name: undefined })).toBeNull();
  });

  it('returns null when product_name is empty string', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, product_name: '  ' })).toBeNull();
  });

  it('returns null when calories are missing', () => {
    const product = {
      ...VALID_OFF_PRODUCT,
      nutriments: { ...VALID_OFF_PRODUCT.nutriments, 'energy-kcal_100g': undefined },
    };
    expect(normalizeOFF(product)).toBeNull();
  });

  it('returns null when nutriments is missing', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, nutriments: undefined })).toBeNull();
  });

  it('defaults servingSize to 100 when serving_size has no gram value', () => {
    const product = { ...VALID_OFF_PRODUCT, serving_size: '1 cup' };
    const result = normalizeOFF(product);
    expect(result!.servingSize).toBe(100);
  });

  it('uses only the first brand when multiple brands are listed', () => {
    const result = normalizeOFF(VALID_OFF_PRODUCT);
    expect(result!.brand).toBe('Fage');
  });
});

describe('deduplicateByName', () => {
  const makeFood = (id: string, name: string) => ({
    id,
    name,
    source: 'usda' as const,
    servingSize: 100,
    servingLabel: '100g',
    per100g: { calories: 100, protein: 10, carbs: 10, fat: 5 },
  });

  it('removes items with duplicate names (case-insensitive)', () => {
    const items = [
      makeFood('1', 'Chicken Breast'),
      makeFood('2', 'chicken breast'),
      makeFood('3', 'Brown Rice'),
    ];
    const result = deduplicateByName(items);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('1');
    expect(result[1].id).toBe('3');
  });

  it('preserves all items when all names are unique', () => {
    const items = [makeFood('1', 'Apple'), makeFood('2', 'Banana'), makeFood('3', 'Cherry')];
    expect(deduplicateByName(items)).toHaveLength(3);
  });

  it('returns empty array for empty input', () => {
    expect(deduplicateByName([])).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest __tests__/services/foodDatabase.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../../src/services/foodDatabase'`

- [ ] **Step 3: Create `src/services/foodDatabase.ts`**

```typescript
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
  const usdaResults = await searchUSDA(query);
  if (usdaResults.length >= 3) return usdaResults;
  const offResults = await searchOFF(query);
  return deduplicateByName([...usdaResults, ...offResults]);
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest __tests__/services/foodDatabase.test.ts --no-coverage
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/foodDatabase.ts __tests__/services/foodDatabase.test.ts
git commit -m "feat(nutrition): add foodDatabase service with USDA + Open Food Facts"
```

---

## Task 3: Create `useFoodSearch` hook

**Files:**
- Create: `src/hooks/useFoodSearch.ts`
- Create: `__tests__/hooks/useFoodSearch.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `__tests__/hooks/useFoodSearch.test.ts`:

```typescript
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useFoodSearch } from '../../src/hooks/useFoodSearch';

jest.mock('../../src/services/foodDatabase', () => ({
  searchFoods: jest.fn(),
}));

import { searchFoods } from '../../src/services/foodDatabase';
const mockSearchFoods = searchFoods as jest.Mock;

const MOCK_FOOD = {
  id: 'usda-1',
  name: 'Chicken Breast',
  source: 'usda' as const,
  servingSize: 174,
  servingLabel: '174g',
  per100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
};

beforeEach(() => {
  jest.useFakeTimers();
  mockSearchFoods.mockResolvedValue([]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('useFoodSearch', () => {
  it('starts with empty state', () => {
    const { result } = renderHook(() => useFoodSearch());
    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('sets loading to true immediately when query is set', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    expect(result.current.loading).toBe(true);
  });

  it('does not call searchFoods before 300ms debounce', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(299); });
    expect(mockSearchFoods).not.toHaveBeenCalled();
  });

  it('calls searchFoods after 300ms and returns results', async () => {
    mockSearchFoods.mockResolvedValue([MOCK_FOOD]);
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSearchFoods).toHaveBeenCalledWith('chicken');
    expect(result.current.results).toEqual([MOCK_FOOD]);
    expect(result.current.error).toBeNull();
  });

  it('resets results and loading when query is cleared', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { result.current.setQuery(''); });
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it('debounces rapid input — only calls searchFoods once for final value', async () => {
    mockSearchFoods.mockResolvedValue([]);
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('c'); });
    act(() => { jest.advanceTimersByTime(100); });
    act(() => { result.current.setQuery('ch'); });
    act(() => { jest.advanceTimersByTime(100); });
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSearchFoods).toHaveBeenCalledTimes(1);
    expect(mockSearchFoods).toHaveBeenCalledWith('chicken');
  });

  it('sets error message when searchFoods throws', async () => {
    mockSearchFoods.mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(
      'Search unavailable. You can still add manually.'
    );
    expect(result.current.results).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest __tests__/hooks/useFoodSearch.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../../src/hooks/useFoodSearch'`

- [ ] **Step 3: Create `src/hooks/useFoodSearch.ts`**

```typescript
import { useState, useEffect, useRef } from 'react';
import { searchFoods } from '@/src/services/foodDatabase';
import type { FoodItem } from '@/src/models';

export interface UseFoodSearchResult {
  query: string;
  setQuery: (q: string) => void;
  results: FoodItem[];
  loading: boolean;
  error: string | null;
}

export function useFoodSearch(): UseFoodSearchResult {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);

    timerRef.current = setTimeout(async () => {
      try {
        const items = await searchFoods(query);
        setResults(items);
        setError(null);
      } catch {
        setError('Search unavailable. You can still add manually.');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query]);

  return { query, setQuery, results, loading, error };
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest __tests__/hooks/useFoodSearch.test.ts --no-coverage
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useFoodSearch.ts __tests__/hooks/useFoodSearch.test.ts
git commit -m "feat(nutrition): add useFoodSearch hook with 300ms debounce"
```

---

## Task 4: Create `useRecentFoods` hook

**Files:**
- Create: `src/hooks/useRecentFoods.ts`
- Create: `__tests__/hooks/useRecentFoods.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `__tests__/hooks/useRecentFoods.test.ts`:

```typescript
import { renderHook } from '@testing-library/react-native';
import { useRecentFoods } from '../../src/hooks/useRecentFoods';

jest.mock('../../src/hooks/useNutrition', () => ({
  useNutrition: jest.fn(),
}));

import { useNutrition } from '../../src/hooks/useNutrition';
const mockUseNutrition = useNutrition as jest.Mock;

const MEAL_CHICKEN = { name: 'Chicken Breast', calories: 280, protein: 54, carbs: 0, fat: 7, time: '12:00' };
const MEAL_RICE = { name: 'Brown Rice', calories: 200, protein: 4, carbs: 42, fat: 2, time: '12:00' };

describe('useRecentFoods', () => {
  it('returns empty array when there are no logs', () => {
    mockUseNutrition.mockReturnValue({ logs: [], loading: false });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toEqual([]);
  });

  it('extracts unique meals and returns them as FoodItems', () => {
    mockUseNutrition.mockReturnValue({
      logs: [{ id: 'log1', meals: [MEAL_CHICKEN, MEAL_RICE] }],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(2);
    expect(result.current[0].name).toBe('Chicken Breast');
    expect(result.current[0].source).toBe('usda');
    expect(result.current[0].per100g.calories).toBe(280);
    expect(result.current[1].name).toBe('Brown Rice');
  });

  it('deduplicates meals with the same name (case-insensitive)', () => {
    mockUseNutrition.mockReturnValue({
      logs: [
        { id: 'log1', meals: [MEAL_CHICKEN] },
        { id: 'log2', meals: [{ ...MEAL_CHICKEN, name: 'chicken breast' }] },
      ],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(1);
    expect(result.current[0].name).toBe('Chicken Breast');
  });

  it('returns at most 20 foods', () => {
    const meals = Array.from({ length: 25 }, (_, i) => ({
      name: `Food ${i}`,
      calories: 100,
      protein: 10,
      carbs: 10,
      fat: 5,
      time: '12:00',
    }));
    mockUseNutrition.mockReturnValue({
      logs: [{ id: 'log1', meals }],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(20);
  });

  it('calls useNutrition without a dateStr so all logs are returned', () => {
    mockUseNutrition.mockReturnValue({ logs: [], loading: false });
    renderHook(() => useRecentFoods('athlete-1'));
    expect(mockUseNutrition).toHaveBeenCalledWith('athlete-1', undefined);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest __tests__/hooks/useRecentFoods.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../../src/hooks/useRecentFoods'`

- [ ] **Step 3: Create `src/hooks/useRecentFoods.ts`**

```typescript
import { useMemo } from 'react';
import { useNutrition } from '@/src/hooks/useNutrition';
import type { FoodItem } from '@/src/models';

const MAX_RECENT = 20;

/**
 * Derives the 20 most recently logged unique foods from the athlete's
 * existing Firestore nutrition logs. No new writes — reads only.
 *
 * Each returned FoodItem uses the stored macro values as "1 serving"
 * so the athlete can adjust via the serving picker (0.5x, 2x, etc.).
 */
export function useRecentFoods(athleteId: string): FoodItem[] {
  // No dateStr → returns all logs, sorted newest first (see useNutrition)
  const { logs } = useNutrition(athleteId, undefined);

  return useMemo(() => {
    const seen = new Set<string>();
    const recent: FoodItem[] = [];

    for (const log of logs) {
      for (const meal of log.meals) {
        const key = meal.name.toLowerCase().trim();
        if (seen.has(key)) continue;
        seen.add(key);
        recent.push({
          id: `recent-${key.replace(/\s+/g, '-').slice(0, 40)}`,
          name: meal.name,
          source: 'usda', // source is irrelevant for recent foods
          servingSize: 100,
          servingLabel: '1 serving',
          // Store absolute values as per100g so that choosing 100g
          // (= 1 serving) reproduces the original logged amounts.
          per100g: {
            calories: meal.calories,
            protein: meal.protein,
            carbs: meal.carbs,
            fat: meal.fat,
          },
        });
        if (recent.length >= MAX_RECENT) return recent;
      }
    }

    return recent;
  }, [logs]);
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest __tests__/hooks/useRecentFoods.test.ts --no-coverage
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useRecentFoods.ts __tests__/hooks/useRecentFoods.test.ts
git commit -m "feat(nutrition): add useRecentFoods hook from Firestore nutrition logs"
```

---

## Task 5: Create `food-search` screen

**Files:**
- Create: `app/(tabs)/nutrition/food-search.tsx`

- [ ] **Step 1: Create `app/(tabs)/nutrition/food-search.tsx`**

```typescript
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useNutrition } from '@/src/hooks/useNutrition';
import { useFoodSearch } from '@/src/hooks/useFoodSearch';
import { useRecentFoods } from '@/src/hooks/useRecentFoods';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { FoodItem, Meal } from '@/src/models';

const SERVING_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3];

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function FoodSearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { logMeal } = useNutrition(user?.id ?? '');
  const { query, setQuery, results, loading, error } = useFoodSearch();
  const recentFoods = useRecentFoods(user?.id ?? '');

  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servings, setServings] = useState(1);
  const [gramsText, setGramsText] = useState('100');
  const [saving, setSaving] = useState(false);

  const isSearching = query.trim().length > 0;
  const displayList = isSearching ? results : recentFoods;
  const showEmpty = !isSearching && recentFoods.length === 0;
  const showNoResults = isSearching && !loading && results.length === 0 && !error;

  function openFood(food: FoodItem) {
    setSelectedFood(food);
    setServings(1);
    setGramsText(String(food.servingSize));
  }

  function closeFood() {
    setSelectedFood(null);
  }

  function handleServingsChange(val: number) {
    if (!selectedFood) return;
    setServings(val);
    setGramsText(String(Math.round(selectedFood.servingSize * val)));
  }

  function handleGramsChange(text: string) {
    const cleaned = text.replace(/[^0-9]/g, '');
    setGramsText(cleaned);
    if (selectedFood && cleaned) {
      setServings(
        parseFloat((parseInt(cleaned) / selectedFood.servingSize).toFixed(2))
      );
    }
  }

  function computeMacros(): { calories: number; protein: number; carbs: number; fat: number } {
    if (!selectedFood) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    const grams = parseInt(gramsText) || 0;
    const factor = grams / 100;
    return {
      calories: Math.round(selectedFood.per100g.calories * factor),
      protein: Math.round(selectedFood.per100g.protein * factor),
      carbs: Math.round(selectedFood.per100g.carbs * factor),
      fat: Math.round(selectedFood.per100g.fat * factor),
    };
  }

  async function handleAddToLog() {
    if (!selectedFood || !user?.id) return;
    const macros = computeMacros();
    if (macros.calories === 0) {
      Alert.alert('Invalid serving', 'Enter a gram amount greater than zero.');
      return;
    }
    const meal: Meal = {
      name: selectedFood.name,
      calories: macros.calories,
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
      time: nowTimeStr(),
    };
    setSaving(true);
    try {
      await logMeal({
        athleteId: user.id,
        date: new Date(),
        meals: [meal],
        totalCalories: macros.calories,
        totalProtein: macros.protein,
        totalCarbs: macros.carbs,
        totalFat: macros.fat,
        waterGlasses: 0,
      });
      closeFood();
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save meal. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const macros = computeMacros();

  const renderItem = useCallback(
    ({ item }: { item: FoodItem }) => {
      const defaultCals = Math.round(
        (item.per100g.calories * item.servingSize) / 100
      );
      return (
        <TouchableOpacity
          style={[styles.foodRow, SHADOWS.sm]}
          onPress={() => openFood(item)}
          activeOpacity={0.75}
        >
          <View style={styles.foodRowLeft}>
            <Text style={styles.foodName} numberOfLines={1}>
              {item.name}
            </Text>
            {item.brand && (
              <Text style={styles.foodBrand} numberOfLines={1}>
                {item.brand}
              </Text>
            )}
          </View>
          <View style={styles.foodRowRight}>
            <Text style={styles.foodCalories}>{defaultCals} kcal</Text>
            <Text style={styles.foodServing}>{item.servingLabel}</Text>
          </View>
        </TouchableOpacity>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search foods..."
          placeholderTextColor={COLORS.textLight}
          value={query}
          onChangeText={setQuery}
          autoFocus
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
        {loading && <ActivityIndicator size="small" color={COLORS.primary} />}
      </View>

      {/* Section label */}
      <Text style={styles.sectionLabel}>
        {isSearching ? 'Search Results' : 'Recent Foods'}
      </Text>

      {/* Content */}
      {showEmpty ? (
        <View style={styles.emptyState}>
          <Ionicons name="time-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>
            {'No recent foods yet.\nSearch above to get started.'}
          </Text>
        </View>
      ) : showNoResults ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>
            {`No results for "${query}".\nTry a different spelling or add manually.`}
          </Text>
        </View>
      ) : error ? (
        <View style={styles.emptyState}>
          <Ionicons name="wifi-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={displayList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Enter manually — pinned at bottom */}
      <View style={[styles.manualContainer, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={styles.manualButton}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/nutrition/log' as any)}
          activeOpacity={0.8}
        >
          <Ionicons name="create-outline" size={16} color={COLORS.textSecondary} />
          <Text style={styles.manualButtonText}>Enter manually</Text>
        </TouchableOpacity>
      </View>

      {/* Food detail bottom sheet */}
      <Modal
        visible={!!selectedFood}
        animationType="slide"
        transparent
        onRequestClose={closeFood}
      >
        <TouchableOpacity
          style={styles.backdrop}
          onPress={closeFood}
          activeOpacity={1}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheet}
        >
          {selectedFood && (
            <ScrollView
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.sheetHandle} />

              <Text style={styles.sheetFoodName}>{selectedFood.name}</Text>
              {selectedFood.brand && (
                <Text style={styles.sheetBrand}>{selectedFood.brand}</Text>
              )}

              {/* Servings picker */}
              <Text style={styles.sheetLabel}>
                Servings ({selectedFood.servingLabel})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.servingScroll}
              >
                {SERVING_OPTIONS.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.servingPill,
                      servings === s && styles.servingPillActive,
                    ]}
                    onPress={() => handleServingsChange(s)}
                  >
                    <Text
                      style={[
                        styles.servingPillText,
                        servings === s && styles.servingPillTextActive,
                      ]}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Grams input */}
              <Text style={styles.sheetLabel}>Or enter grams</Text>
              <View style={styles.gramsRow}>
                <TextInput
                  style={styles.gramsInput}
                  value={gramsText}
                  onChangeText={handleGramsChange}
                  keyboardType="numeric"
                  placeholder="100"
                  placeholderTextColor={COLORS.textLight}
                />
                <Text style={styles.gramsUnit}>g</Text>
              </View>

              {/* Live macro preview */}
              <View style={styles.macroPreview}>
                <MacroPill label="Calories" value={macros.calories} color={COLORS.primary} />
                <MacroPill label="Protein" value={macros.protein} color="#8B5CF6" unit="g" />
                <MacroPill label="Carbs" value={macros.carbs} color={COLORS.secondary} unit="g" />
                <MacroPill label="Fat" value={macros.fat} color="#EF4444" unit="g" />
              </View>

              <TouchableOpacity
                style={[styles.addButton, saving && styles.addButtonDisabled]}
                onPress={handleAddToLog}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Add to Log</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function MacroPill({
  label,
  value,
  color,
  unit = '',
}: {
  label: string;
  value: number;
  color: string;
  unit?: string;
}) {
  return (
    <View style={styles.macroPill}>
      <Text style={[styles.macroPillValue, { color }]}>
        {value}
        {unit}
      </Text>
      <Text style={styles.macroPillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    margin: 16,
    marginBottom: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.text },

  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginHorizontal: 16,
    marginBottom: 8,
  },

  listContent: { paddingHorizontal: 16, paddingBottom: 120 },

  foodRow: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  foodRowLeft: { flex: 1, marginRight: 12 },
  foodName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  foodBrand: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  foodRowRight: { alignItems: 'flex-end' },
  foodCalories: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  foodServing: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },

  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 32,
    paddingBottom: 80,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  manualContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  manualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  manualButtonText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },

  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
  },
  sheetContent: { padding: 24, paddingBottom: 40 },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetFoodName: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  sheetBrand: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  sheetLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 16,
    marginBottom: 8,
  },
  servingScroll: { marginBottom: 4 },
  servingPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  servingPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  servingPillText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  servingPillTextActive: { color: '#fff' },

  gramsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gramsInput: {
    width: 100,
    height: 46,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gramsUnit: { fontSize: 16, color: COLORS.textSecondary, fontWeight: '600' },

  macroPreview: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
  },
  macroPill: { alignItems: 'center', gap: 4 },
  macroPillValue: { fontSize: 20, fontWeight: '800' },
  macroPillLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  addButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  addButtonDisabled: { opacity: 0.6 },
  addButtonText: { fontSize: 17, fontWeight: '700', color: '#fff' },
});
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/(tabs)/nutrition/food-search.tsx
git commit -m "feat(nutrition): add food-search screen with bottom sheet serving picker"
```

---

## Task 6: Wire up routing

**Files:**
- Modify: `app/(tabs)/nutrition/_layout.tsx`
- Modify: `app/(tabs)/nutrition/index.tsx`

- [ ] **Step 1: Add `food-search` route to `_layout.tsx`**

Replace the entire content of `app/(tabs)/nutrition/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function NutritionLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.surface },
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
        headerTintColor: COLORS.primary,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="food-search"
        options={{ title: 'Add Meal', headerBackTitle: 'Nutrition' }}
      />
      <Stack.Screen
        name="log"
        options={{ title: 'Enter Manually', headerBackTitle: 'Add Meal' }}
      />
    </Stack>
  );
}
```

- [ ] **Step 2: Update "Add Meal" button in `nutrition/index.tsx` to route to `food-search`**

In `app/(tabs)/nutrition/index.tsx`, there are two places that route to `'/(tabs)/nutrition/log'`. Change both to `'/(tabs)/nutrition/food-search'`.

Change the header button (`onPress` on the `+` button):

```typescript
onPress={() => router.push('/(tabs)/nutrition/food-search' as any)}
```

Change the `+ Add Meal` text button in the section header:

```typescript
onPress={() => router.push('/(tabs)/nutrition/food-search' as any)}
```

- [ ] **Step 3: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add app/(tabs)/nutrition/_layout.tsx app/(tabs)/nutrition/index.tsx
git commit -m "feat(nutrition): route Add Meal to food-search screen"
```

---

## Task 7: Remove quick-add buttons from `log.tsx`

**Files:**
- Modify: `app/(tabs)/nutrition/log.tsx`

- [ ] **Step 1: Remove `QUICK_FOODS` constant and `applyQuickFood` function**

Delete these from `app/(tabs)/nutrition/log.tsx`:

```typescript
// Quick-add common foods
const QUICK_FOODS = [
  { name: 'Chicken Breast (100g)', calories: 165, protein: 31, carbs: 0, fat: 4 },
  { name: 'Brown Rice (100g)', calories: 216, protein: 5, carbs: 45, fat: 2 },
  { name: 'Egg (1 large)', calories: 78, protein: 6, carbs: 1, fat: 5 },
  { name: 'Banana', calories: 89, protein: 1, carbs: 23, fat: 0 },
  { name: 'Protein Shake', calories: 120, protein: 25, carbs: 3, fat: 2 },
  { name: 'Greek Yogurt (170g)', calories: 100, protein: 17, carbs: 6, fat: 1 },
];
```

And delete the `applyQuickFood` function:

```typescript
function applyQuickFood(mealIdx: number, food: typeof QUICK_FOODS[0]) {
  setMeals((prev) =>
    prev.map((m, i) =>
      i === mealIdx
        ? {
            ...m,
            name: food.name,
            calories: String(food.calories),
            protein: String(food.protein),
            carbs: String(food.carbs),
            fat: String(food.fat),
          }
        : m
    )
  );
}
```

- [ ] **Step 2: Remove the quick food pills ScrollView from each meal card**

Inside the `meals.map(...)` render, delete the entire quick food ScrollView block:

```typescript
{/* Quick food pills */}
<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll}>
  {QUICK_FOODS.map((food) => (
    <TouchableOpacity
      key={food.name}
      style={styles.quickPill}
      onPress={() => applyQuickFood(i, food)}
    >
      <Text style={styles.quickPillText}>{food.name.split(' (')[0]}</Text>
    </TouchableOpacity>
  ))}
</ScrollView>
```

- [ ] **Step 3: Remove now-unused styles**

Delete `quickScroll` and `quickPill` and `quickPillText` from the `StyleSheet.create({...})` at the bottom of `log.tsx`:

```typescript
quickScroll: { marginBottom: 10 },
quickPill: {
  backgroundColor: COLORS.secondary + '18',
  borderRadius: 20,
  paddingHorizontal: 12,
  paddingVertical: 6,
  marginRight: 8,
},
quickPillText: { fontSize: 12, color: COLORS.secondary, fontWeight: '600' },
```

- [ ] **Step 4: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Run full test suite**

```bash
npx jest --testPathPattern="^(?!.*\.claude/worktrees)" --no-coverage
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add app/(tabs)/nutrition/log.tsx
git commit -m "feat(nutrition): remove quick-add food presets from manual log screen"
```

---

## Task 8: Add USDA key to launch checklist + final verification

**Files:**
- Modify: `LAUNCH_CHECKLIST.md`

- [ ] **Step 1: Add USDA API key item to `LAUNCH_CHECKLIST.md`**

Under the `## Payments (Stripe Connect)` section, add a new section:

```markdown
## Food Database

- [ ] Sign up for a free USDA FoodData Central API key at https://fdc.nal.usda.gov/api-key-signup
- [ ] Replace `"DEMO_KEY"` in `app.json` → `extra.usdaApiKey` with your real key (free, no billing)
```

- [ ] **Step 2: Run full type check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Run full test suite**

```bash
npx jest --testPathPattern="^(?!.*\.claude/worktrees)" --no-coverage
```

Expected: all tests pass (now includes `foodDatabase`, `useFoodSearch`, `useRecentFoods`).

- [ ] **Step 4: Commit**

```bash
git add LAUNCH_CHECKLIST.md
git commit -m "chore: add USDA API key to launch checklist"
```
