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
import type { WorkoutLog, Exercise } from '../models';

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

export function useWorkouts(athleteId: string) {
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!athleteId) return;
    const db = getDb();
    // Avoid composite index requirement by sorting client-side
    const q = query(
      collection(db, 'workouts'),
      where('athleteId', '==', athleteId),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => fromFirestore<WorkoutLog>(d));
      // Sort newest first client-side
      all.sort((a, b) => {
        const da = a.date instanceof Date ? a.date : new Date(a.date as string);
        const db_ = b.date instanceof Date ? b.date : new Date(b.date as string);
        return db_.getTime() - da.getTime();
      });
      setWorkouts(all);
      setLoading(false);
    }, (err) => {
      console.error('useWorkouts snapshot error:', err);
      setLoading(false);
    });

    return unsubscribe;
  }, [athleteId]);

  const logWorkout = useCallback(async (params: {
    athleteId: string;
    title: string;
    exercises: Exercise[];
    notes: string;
    durationMinutes: number;
    date: Date;
    healthSource?: 'healthkit' | 'healthconnect';
    caloriesBurned?: number;
    avgHeartRate?: number;
    programDayRef?: string;
  }) => {
    const db = getDb();
    await addDoc(collection(db, 'workouts'), {
      ...params,
      date: params.date,
      createdAt: serverTimestamp(),
    });
  }, []);

  const deleteWorkout = useCallback(async (id: string) => {
    const db = getDb();
    await deleteDoc(doc(db, 'workouts', id));
  }, []);

  return { workouts, loading, logWorkout, deleteWorkout };
}
