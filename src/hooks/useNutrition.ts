import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { NutritionLog, Meal } from '../models';

function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    if (val instanceof Timestamp) {
      converted[key] = val.toDate();
    } else {
      converted[key] = val;
    }
  }
  return converted as T;
}

export function useNutrition(athleteId: string, dateStr?: string) {
  const [logs, setLogs] = useState<NutritionLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!athleteId) return;
    const db = getDb();
    // Avoid composite index requirement by sorting client-side
    const q = query(
      collection(db, 'nutrition'),
      where('athleteId', '==', athleteId),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      let all = snap.docs.map((d) => fromFirestore<NutritionLog>(d));
      // Sort newest first
      all.sort((a, b) => {
        const da = a.date instanceof Date ? a.date : new Date(a.date as string);
        const db_ = b.date instanceof Date ? b.date : new Date(b.date as string);
        return db_.getTime() - da.getTime();
      });
      // Filter by date string if provided (YYYY-MM-DD)
      if (dateStr) {
        all = all.filter((l) => {
          const d = l.date instanceof Date ? l.date : new Date(l.date as string);
          return d.toISOString().slice(0, 10) === dateStr;
        });
      }
      setLogs(all);
      setLoading(false);
    }, (err) => {
      console.error('useNutrition snapshot error:', err);
      setLoading(false);
    });

    return unsubscribe;
  }, [athleteId, dateStr]);

  const logMeal = useCallback(async (params: {
    athleteId: string;
    date: Date;
    meals: Meal[];
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    waterGlasses: number;
  }) => {
    const db = getDb();
    await addDoc(collection(db, 'nutrition'), {
      ...params,
      createdAt: serverTimestamp(),
    });
  }, []);

  const deleteLog = useCallback(async (id: string) => {
    const db = getDb();
    await deleteDoc(doc(db, 'nutrition', id));
  }, []);

  return { logs, loading, logMeal, deleteLog };
}
