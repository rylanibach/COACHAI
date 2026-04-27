// Minimal type augmentation for react-native-health.
// The published types (v1.19.0) do not include getWorkoutSamples; this declaration
// adds the method signature so health.ios.ts compiles without runtime changes.
import 'react-native-health';
import type { HealthInputOptions } from 'react-native-health';

export interface WorkoutSample {
  id?: string;
  startDate: string;
  endDate: string;
  activityName?: string;
  duration: number;
  calories?: number;
}

declare module 'react-native-health' {
  interface AppleHealthKit {
    getWorkoutSamples(
      options: HealthInputOptions,
      callback: (error: string | null, results: WorkoutSample[]) => void,
    ): void;
  }
}
