import { useState, useEffect, useCallback } from 'react';
import * as HealthService from '../services/health';
import type { HealthWorkout } from '../models';

type PermissionStatus = 'unknown' | 'granted' | 'denied';

export function useHealthData() {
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
    } catch {
      // Stats are non-critical — fail silently
    }
  }, []);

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
