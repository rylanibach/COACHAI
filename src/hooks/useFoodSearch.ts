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
    let cancelled = false;

    timerRef.current = setTimeout(async () => {
      try {
        const items = await searchFoods(query);
        if (!cancelled) {
          setResults(items);
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError('Search unavailable. You can still add manually.');
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query]);

  return { query, setQuery, results, loading, error };
}
