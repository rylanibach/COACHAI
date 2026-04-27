// src/services/health.ios.ts — loaded by Metro on iOS only
import AppleHealthKit, {
  HealthKitPermissions,
  HealthInputOptions,
} from 'react-native-health';
import type { HealthWorkout } from '../models';

const PERMISSIONS: HealthKitPermissions = {
  permissions: {
    read: [
      AppleHealthKit.Constants.Permissions.Steps,
      AppleHealthKit.Constants.Permissions.ActiveEnergyBurned,
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.Workout,
    ],
    write: [],
  },
};

export function requestPermissions(): Promise<boolean> {
  return new Promise((resolve) => {
    AppleHealthKit.initHealthKit(PERMISSIONS, (error) => {
      if (error) {
        console.warn('[health.ios] initHealthKit error:', error);
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
}

export function getRecentWorkoutSessions(days: number): Promise<HealthWorkout[]> {
  return new Promise((resolve, reject) => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const options: HealthInputOptions = {
      startDate: startDate.toISOString(),
      endDate: new Date().toISOString(),
      ascending: false,
      limit: 50,
    };
    AppleHealthKit.getWorkoutSamples(options, (error, results) => {
      if (error) {
        reject(new Error(String(error)));
        return;
      }
      const workouts: HealthWorkout[] = (results ?? []).map((r) => ({
        id: r.id ?? r.startDate,
        type: r.activityName ?? 'Workout',
        startDate: new Date(r.startDate),
        endDate: new Date(r.endDate),
        durationMinutes: Math.round(r.duration / 60),
        caloriesBurned: r.calories ? Math.round(r.calories) : undefined,
        source: 'healthkit' as const,
      }));
      resolve(workouts);
    });
  });
}

export function getTodaySteps(): Promise<number> {
  return new Promise((resolve) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    AppleHealthKit.getStepCount(
      { startDate: start.toISOString() },
      (error, result) => {
        if (error) { resolve(0); return; }
        resolve(Math.round(result?.value ?? 0));
      }
    );
  });
}

export function getTodayActiveCalories(): Promise<number> {
  return new Promise((resolve) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const options: HealthInputOptions = {
      startDate: start.toISOString(),
      endDate: new Date().toISOString(),
      ascending: false,
      limit: 1000,
    };
    AppleHealthKit.getActiveEnergyBurned(options, (error, results) => {
      if (error) { resolve(0); return; }
      const total = (results ?? []).reduce((sum, r) => sum + (r.value ?? 0), 0);
      resolve(Math.round(total));
    });
  });
}
