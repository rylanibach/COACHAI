import { useState, useEffect, useCallback } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getDb } from '../services/firebase';
import * as HealthService from '../services/health';
import type { HealthWorkout } from '../models';

type PermissionStatus = 'unknown' | 'granted' | 'denied';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function useHealthData(userId?: string) {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('unknown');
  const [recentWorkouts, setRecentWorkouts] = useState<HealthWorkout[]>([]);
  const [todaySteps, setTodaySteps] = useState(0);
  const [todayActiveCalories, setTodayActiveCalories] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTodayStats = useCallback(async () => {
    try {
      const [steps, calories] = await Promise.all([
        HealthService.getTodaySteps(),
        HealthService.getTodayActiveCalories(),
      ]);
      setTodaySteps(steps);
      setTodayActiveCalories(calories);

      if (userId && steps > 0) {
        const db = getDb();
        const isoDate = todayIso();
        const docId = `${userId}_${isoDate}`;
        void setDoc(
          doc(db, 'stepLogs', docId),
          { athleteId: userId, date: isoDate, steps, createdAt: serverTimestamp() },
          { merge: true },
        );
      }
    } catch {
      // Stats are non-critical — fail silently
    }
  }, [userId]);

  useEffect(() => {
    if (permissionStatus === 'granted') {
      void fetchTodayStats();
    }
  }, [permissionStatus, fetchTodayStats]);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    const granted = await HealthService.requestPermissions();
    setPermissionStatus(granted ? 'granted' : 'denied');
    return granted;
  }, []);

  const fetchRecentWorkouts = useCallback(async (days = 7): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const workouts = await HealthService.getRecentWorkoutSessions(days);
      setRecentWorkouts(workouts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workouts');
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    permissionStatus,
    recentWorkouts,
    todaySteps,
    todayActiveCalories,
    loading,
    error,
    requestPermissions,
    fetchRecentWorkouts,
    fetchTodayStats,
  };
}
