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
