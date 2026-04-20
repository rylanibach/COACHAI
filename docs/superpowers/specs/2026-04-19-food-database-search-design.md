# Food Database Search — Design Spec

**Date:** 2026-04-19
**Feature:** Search-first meal logging with USDA + Open Food Facts
**Scope:** Nutrition tab only. Apple Health integration is a separate spec.

---

## Problem

The current meal logging flow (`nutrition/log.tsx`) requires athletes to manually type every macro value. There are a handful of quick-add preset buttons (chicken, rice, eggs, etc.) but no real food database. Athletes have to look up nutrition info elsewhere and transcribe it, which creates friction and inaccuracy.

## Goal

Replace the manual-entry-first flow with a search-first experience backed by two free food databases (USDA FoodData Central + Open Food Facts). Athletes search, tap a food, adjust the serving, and the macros are filled in automatically. Manual entry remains available as a fallback.

---

## Architecture

### New files

| File | Purpose |
|------|---------|
| `src/services/foodDatabase.ts` | All API logic. Calls USDA first, falls back to Open Food Facts if fewer than 3 results. Returns normalized `FoodItem[]`. |
| `src/hooks/useFoodSearch.ts` | Debounced search hook (300ms). Wraps `foodDatabase.ts`, manages loading/results/error state. |
| `src/hooks/useRecentFoods.ts` | Reads athlete's existing Firestore `nutrition` logs, extracts unique meals by name, returns 20 most recent. No new Firestore writes. |
| `app/(tabs)/nutrition/food-search.tsx` | New primary screen for searching and selecting a food. |

### Modified files

| File | Change |
|------|--------|
| `src/models/index.ts` | Add `FoodItem` interface. |
| `app/(tabs)/nutrition/log.tsx` | Remove quick-add buttons. Screen becomes secondary entry point — only reachable via "Enter manually" from `food-search.tsx`. |
| `app/(tabs)/nutrition/index.tsx` | "Add Meal" button navigates to `food-search` instead of `log`. |
| `app/(tabs)/nutrition/_layout.tsx` | Add `food-search` route. |

### Unchanged

- `src/hooks/useNutrition.ts` — `logMeal()` is called unchanged from the food picker.
- `Meal` interface — food search pre-fills the same fields the manual form used.
- Firestore collections — no new collections. Recent foods are derived from existing `nutrition` logs.

---

## Data Model

New interface added to `src/models/index.ts`:

```typescript
export interface FoodItem {
  id: string;           // USDA fdcId or Open Food Facts barcode/slug
  name: string;         // e.g. "Chicken Breast, cooked"
  brand?: string;       // e.g. "Tyson" — packaged foods only
  source: 'usda' | 'off';
  servingSize: number;  // default serving in grams (e.g. 174)
  servingLabel: string; // human label e.g. "1 breast" or "100g"
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}
```

All macro scaling uses: `(grams / 100) × per100g.value`. This works for both the servings picker and the grams input.

---

## API Integration

### USDA FoodData Central
- **Endpoint:** `https://api.nal.usda.gov/fdc/v1/foods/search`
- **Auth:** Free API key (no billing, no credit card). Stored in `app.json` under `extra.usdaApiKey`.
- **Search params:** `query`, `pageSize: 10`, `dataType: ["Survey (FNDDS)", "SR Legacy", "Branded"]`
- **Nutrient IDs:** Energy = 1008, Protein = 1003, Carbs = 1005, Fat = 1004
- **Normalization:** Extract nutrients by ID, compute per-100g values from `value` field (USDA already reports per 100g for SR Legacy; for Branded, divide by `servingSize` and multiply by 100).

### Open Food Facts
- **Endpoint:** `https://world.openfoodfacts.org/cgi/search.pl`
- **Auth:** None required.
- **Search params:** `search_terms`, `json: 1`, `page_size: 10`, `fields: product_name,brands,nutriments,serving_size`
- **Normalization:** Use `nutriments.energy-kcal_100g`, `nutriments.proteins_100g`, `nutriments.carbohydrates_100g`, `nutriments.fat_100g`.

### Fallback logic
```
results = await searchUSDA(query)        // up to 10 results
if (results.length < 3) {
  offResults = await searchOFF(query)    // up to 10 results
  results = deduplicateByName([...results, ...offResults])
}
return results
```

### Filtering
Exclude any food where calories, protein, carbs, or fat is missing or NaN. Better to show fewer results than foods with zeroed macros.

---

## UI Flow

### `nutrition/food-search.tsx`

1. **Default state** — "Recent" tab active. Shows the 20 most recently logged foods (from `useRecentFoods`). If no history: empty state "No recent foods yet. Search above to get started."
2. **Typing** — debounced 300ms → `useFoodSearch` fetches → results replace the Recent list.
3. **Tap a result** — bottom sheet slides up:
   - Food name + brand (if present)
   - **Serving picker:** servings dropdown (0.5 / 1 / 1.5 / 2 / 2.5 / 3) + grams text input. Changing either updates the other.
   - **Live macro preview:** calories / protein / carbs / fat — updates as serving changes.
   - **"Add to Log"** button — calls `useNutrition.logMeal()`, navigates back to `nutrition/index.tsx`.
4. **"Enter manually"** — pinned at bottom of search screen at all times. Navigates to `nutrition/log.tsx`.

### `nutrition/log.tsx` (modified)

- Quick-add preset buttons removed.
- Manual form stays intact for edge cases.
- Reached only via "Enter manually" — no longer the primary "Add Meal" destination.

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| No results from both APIs | "No results for '[query]'. Try a different spelling or add manually." + link to manual form. |
| API timeout / network offline | "Search unavailable. You can still add manually." Recent foods still show (Firestore cached). |
| USDA entry missing any core macro | Exclude from results silently. |
| Open Food Facts entry missing any core macro | Exclude from results silently. |
| USDA has no default serving | Fall back to `servingSize: 100`, `servingLabel: "100g"`. |
| Duplicate food names across sources | USDA results shown first; OFF results appended, de-duplicated by normalized name. |

---

## Out of Scope

- Barcode scanning (separate feature)
- Apple Health nutrition sync (separate spec)
- Saving custom foods / personal food library (future)
- Coach-side food logging (coaches don't use the nutrition tab)
