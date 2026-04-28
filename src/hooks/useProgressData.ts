import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import { getWeekStart } from '../utils/weekStart';
import type { CheckIn, NutritionLog, WorkoutLog, StepLog } from '../models';

export interface ChartPoint {
  date: Date;
  value: number;
}

export interface ProgressData {
  bodyweight: ChartPoint[];
  calories: ChartPoint[];
  volume: ChartPoint[];
  steps: ChartPoint[];
  loading: boolean;
}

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

function cutoffDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export function computeVolumePoints(workouts: WorkoutLog[]): ChartPoint[] {
  const cutoff = cutoffDate();
  const weekMap = new Map<string, number>();

  for (const w of workouts) {
    const date = w.date instanceof Date ? w.date : new Date(w.date as string);
    if (date < cutoff) continue;
    const weekStart = getWeekStart(date);
    const key = weekStart.toISOString().slice(0, 10);
    const vol = w.exercises.reduce((exSum, ex) => {
      return exSum + ex.sets.reduce((sSum, set) => {
        return sSum + (set.reps ?? 0) * (set.weight ?? 0);
      }, 0);
    }, 0);
    weekMap.set(key, (weekMap.get(key) ?? 0) + vol);
  }

  return [...weekMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({ date: new Date(key), value }));
}

export function useProgressData(userId: string): ProgressData {
  const [bodyweight, setBodyweight] = useState<ChartPoint[]>([]);
  const [calories, setCalories] = useState<ChartPoint[]>([]);
  const [volume, setVolume] = useState<ChartPoint[]>([]);
  const [steps, setSteps] = useState<ChartPoint[]>([]);
  const [loadCount, setLoadCount] = useState(0);

  const loading = loadCount < 4;

  useEffect(() => {
    if (!userId) return;
    const db = getDb();
    const cutoff = cutoffDate();

    // 1 — Bodyweight from checkIns
    const checkInsQ = query(
      collection(db, 'checkIns'),
      where('athleteId', '==', userId),
    );
    const unsubCheckIns = onSnapshot(checkInsQ, (snap) => {
      const points: ChartPoint[] = snap.docs
        .map((d) => fromFirestore<CheckIn>(d))
        .filter((ci) => ci.weightKg !== null && ci.weekStart >= cutoff)
        .map((ci) => ({ date: ci.weekStart, value: ci.weightKg as number }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      setBodyweight(points);
      setLoadCount((n) => n + 1);
    });

    // 2 — Daily calories from nutrition
    const nutritionQ = query(
      collection(db, 'nutrition'),
      where('athleteId', '==', userId),
    );
    const unsubNutrition = onSnapshot(nutritionQ, (snap) => {
      const points: ChartPoint[] = snap.docs
        .map((d) => fromFirestore<NutritionLog>(d))
        .filter((log) => {
          const date = log.date instanceof Date ? log.date : new Date(log.date as string);
          return date >= cutoff;
        })
        .map((log) => ({
          date: log.date instanceof Date ? log.date : new Date(log.date as string),
          value: log.totalCalories,
        }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      setCalories(points);
      setLoadCount((n) => n + 1);
    });

    // 3 — Workout volume (grouped by week)
    const workoutsQ = query(
      collection(db, 'workouts'),
      where('athleteId', '==', userId),
    );
    const unsubWorkouts = onSnapshot(workoutsQ, (snap) => {
      const workouts = snap.docs.map((d) => fromFirestore<WorkoutLog>(d));
      setVolume(computeVolumePoints(workouts));
      setLoadCount((n) => n + 1);
    });

    // 4 — Daily steps from stepLogs
    const stepsQ = query(
      collection(db, 'stepLogs'),
      where('athleteId', '==', userId),
    );
    const unsubSteps = onSnapshot(stepsQ, (snap) => {
      const points: ChartPoint[] = snap.docs
        .map((d) => fromFirestore<StepLog>(d))
        .filter((log) => new Date(log.date) >= cutoff)
        .map((log) => ({ date: new Date(log.date), value: log.steps }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      setSteps(points);
      setLoadCount((n) => n + 1);
    });

    return () => {
      unsubCheckIns();
      unsubNutrition();
      unsubWorkouts();
      unsubSteps();
    };
  }, [userId]);

  return { bodyweight, calories, volume, steps, loading };
}
