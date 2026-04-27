// src/services/health.android.ts — loaded by Metro on Android only
import {
  initialize,
  requestPermission,
  readRecords,
  getSdkStatus,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import type { HealthWorkout } from '../models';

// Health Connect exercise type codes → readable names
// Full reference: https://developer.android.com/reference/kotlin/androidx/health/connect/client/records/ExerciseSessionRecord
const EXERCISE_TYPE_NAMES: Record<number, string> = {
  0: 'Other',
  2: 'Cycling',
  4: 'Boxing',
  7: 'Dancing',
  29: 'Hiking',
  37: 'Martial Arts',
  44: 'Pilates',
  50: 'Rock Climbing',
  54: 'Rowing',
  56: 'Running',
  57: 'Running (Treadmill)',
  62: 'Soccer',
  65: 'Strength Training',
  68: 'Stretching',
  70: 'Swimming (Open Water)',
  71: 'Swimming (Pool)',
  73: 'Table Tennis',
  74: 'Tennis',
  75: 'Training',
  78: 'Volleyball',
  79: 'Walking',
  80: 'Water Polo',
  82: 'Weightlifting',
  84: 'Wheelchair',
  87: 'Yoga',
};


export async function requestPermissions(): Promise<boolean> {
  try {
    const status = await getSdkStatus();
    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
      console.warn('[health.android] Health Connect SDK not available, status:', status);
      return false;
    }
    await initialize();
    const granted = await requestPermission([
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
    ]);
    // Only proceed if ExerciseSession read was granted — it's required for getRecentWorkoutSessions
    return granted.some(
      (p) => p.accessType === 'read' && p.recordType === 'ExerciseSession'
    );
  } catch (e) {
    console.warn('[health.android] requestPermissions error:', e);
    return false;
  }
}

export async function getRecentWorkoutSessions(days: number): Promise<HealthWorkout[]> {
  try {
    const startTime = new Date();
    startTime.setDate(startTime.getDate() - days);
    const { records } = await readRecords('ExerciseSession', {
      timeRangeFilter: {
        operator: 'between',
        startTime: startTime.toISOString(),
        endTime: new Date().toISOString(),
      },
    });
    return records.map((r) => {
      const start = new Date(r.startTime);
      const end = new Date(r.endTime);
      const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
      const typeName = EXERCISE_TYPE_NAMES[r.exerciseType ?? 0] ?? 'Workout';
      return {
        id: r.metadata?.id ?? r.startTime,
        type: typeName,
        startDate: start,
        endDate: end,
        durationMinutes,
        source: 'healthconnect' as const,
        // TODO: avgHeartRate and caloriesBurned require separate HeartRate and
        // TotalCaloriesBurned record queries — ExerciseSession does not bundle them.
        // Implement in a follow-up.
      };
    });
  } catch (e) {
    console.warn('[health.android] getRecentWorkoutSessions error:', e);
    return [];
  }
}

export async function getTodaySteps(): Promise<number> {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const { records } = await readRecords('Steps', {
      timeRangeFilter: {
        operator: 'between',
        startTime: start.toISOString(),
        endTime: new Date().toISOString(),
      },
    });
    return records.reduce((sum, r) => sum + (r.count ?? 0), 0);
  } catch {
    return 0;
  }
}

export async function getTodayActiveCalories(): Promise<number> {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const { records } = await readRecords('ActiveCaloriesBurned', {
      timeRangeFilter: {
        operator: 'between',
        startTime: start.toISOString(),
        endTime: new Date().toISOString(),
      },
    });
    return Math.round(
      records.reduce((sum, r) => sum + r.energy.inKilocalories, 0)
    );
  } catch {
    return 0;
  }
}
