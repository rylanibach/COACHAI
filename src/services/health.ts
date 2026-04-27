// src/services/health.ts
// Fallback implementation for web, simulators, and server-side rendering.
// Metro prefers health.ios.ts (iOS) and health.android.ts (Android) over this file.
import type { HealthWorkout } from '../models';

export function requestPermissions(): Promise<boolean> {
  console.warn('[health] Health integration not available on this platform.');
  return Promise.resolve(false);
}

export function getRecentWorkoutSessions(_days: number): Promise<HealthWorkout[]> {
  console.warn('[health] Health integration not available on this platform.');
  return Promise.resolve([]);
}

export function getTodaySteps(): Promise<number> {
  return Promise.resolve(0);
}

export function getTodayActiveCalories(): Promise<number> {
  return Promise.resolve(0);
}
