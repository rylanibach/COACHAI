import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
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
    let q = query(
      collection(db, 'nutrition'),
      where('athleteId', '==', athleteId),
      orderBy('date', 'desc'),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => fromFirestore<NutritionLog>(d));
      // Filter by date string if provided (YYYY-MM-DD)
      if (dateStr) {
        setLogs(all.filter((l) => {
          const d = l.date instanceof Date ? l.date : new Date(l.date);
          return d.toISOString().slice(0, 10) === dateStr;
        }));
      } else {
        setLogs(all);
      }
      setLoading(false);
    }, () => setLoading(false));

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
