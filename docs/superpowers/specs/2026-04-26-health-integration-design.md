# Health Integration Design

**Date:** 2026-04-26  
**Feature:** Apple Health (HealthKit) + Google Health Connect integration for workout tracking  
**Status:** Approved

---

## Overview

Athletes can import workout sessions recorded by their Apple Watch, iPhone, or Android wearable directly into the CoachAI workout log. The import flow replaces manual data entry for cardio and general activity — duration, calories burned, and heart rate are pulled from the platform health store and saved as a `WorkoutLog` in Firestore. A health stats banner on the workout screen shows today's steps and active calories at a glance.

Manual workout logging is unchanged — HealthKit/Health Connect is an addition, not a replacement.

---

## Architecture

### Platform Abstraction

Metro's platform-specific file resolution automatically loads `health.ios.ts` on iOS and `health.android.ts` on Android. Both files export the same interface, so all consuming code is platform-agnostic.

```
src/services/health.ios.ts       — HealthKit via react-native-health
src/services/health.android.ts   — Health Connect via react-native-health-connect
src/hooks/useHealthData.ts        — React hook, consumes whichever service loaded
```

### Shared Service Interface

Both platform files export:

```typescript
requestPermissions(): Promise<boolean>
getRecentWorkoutSessions(days: number): Promise<HealthWorkout[]>
getTodaySteps(): Promise<number>
getTodayActiveCalories(): Promise<number>
```

### Libraries

- **iOS:** `react-native-health` — HealthKit wrapper with Expo config plugin
- **Android:** `react-native-health-connect` — Health Connect wrapper with Expo config plugin
- Both are added to `app.json` plugins and require an Expo dev build (already required by Stripe and notifications)

### Permissions

- **iOS:** `NSHealthShareUsageDescription` plist key — handled by `react-native-health` config plugin
- **Android:** `android.permission.health.READ_EXERCISE`, `READ_STEPS`, `READ_HEART_RATE`, `READ_ACTIVE_CALORIES_BURNED` — handled by `react-native-health-connect` config plugin
- Permissions are requested lazily on first use of the import screen, not on app launch

---

## Data Model

### New: `HealthWorkout` (in `src/models/index.ts`)

Normalized type returned by both platform services before saving to Firestore:

```typescript
export interface HealthWorkout {
  id: string;             // platform-native UUID
  type: string;           // 'Running', 'Cycling', 'Strength Training', etc.
  startDate: Date;
  endDate: Date;
  durationMinutes: number;
  caloriesBurned?: number;
  avgHeartRate?: number;
  steps?: number;         // populated for step-based activities only
  source: 'healthkit' | 'healthconnect';
}
```

### Modified: `WorkoutLog` (in `src/models/index.ts`)

Three optional fields added:

```typescript
healthSource?: 'healthkit' | 'healthconnect';
caloriesBurned?: number;
avgHeartRate?: number;
```

### Firestore Storage

Health-imported workouts are saved as a standard `WorkoutLog` document with a single synthetic exercise entry:

```typescript
exercises: [{ name: "🏃 Running · Apple Health", sets: [] }]
```

This fits the existing schema with no Firestore migration. The `healthSource` field is the signal used by the card UI to choose the summary rendering path.

---

## UI

### New Files

**`app/(tabs)/workout/add.tsx`** — Choice screen reached from the `+` button  
Two large tappable cards:
- "Log Manually" → navigates to existing `log.tsx`
- "Import from Health" → navigates to `health-import.tsx`

**`app/(tabs)/workout/health-import.tsx`** — Import picker screen
- On mount: calls `requestPermissions()`
  - If denied: amber banner "Health access denied. Tap to open Settings." with `Linking.openSettings()`
  - If granted: fetches last 7 days of workout sessions via `useHealthData`
- Each row shows: activity type icon, name, date, duration, calories, heart rate (where available)
- Tap a row → saves to Firestore as `WorkoutLog` → navigates back to workout list
- Empty state: "No workouts found in the last 7 days"
- Loading state: spinner while fetching

### Modified Files

**`app/(tabs)/workout/_layout.tsx`**  
Register two new stack screens: `add` and `health-import`.

**`app/(tabs)/workout/index.tsx`** — Two changes:
1. `+` button routes to `add` instead of `log` directly
2. Health stats banner at the top of the screen showing today's steps and active calories (only visible if permission already granted — no prompt here)
3. Workout cards with `healthSource` set render a summary view: heart icon, duration + calories + heart rate stat chips, no exercises list. Manual workout cards are unchanged.

---

## Hook: `useHealthData`

```typescript
export function useHealthData() {
  // State
  permissionStatus: 'unknown' | 'granted' | 'denied'
  recentWorkouts: HealthWorkout[]
  todaySteps: number
  todayActiveCalories: number
  loading: boolean
  error: string | null

  // Actions
  requestPermissions(): Promise<boolean>
  fetchRecentWorkouts(days?: number): Promise<void>  // default 7
  fetchTodayStats(): Promise<void>
}
```

- `fetchTodayStats` is called automatically when `permissionStatus === 'granted'`
- `fetchRecentWorkouts` is called explicitly from the import screen
- On simulator or web: all methods return empty results with a console.warn

---

## Error Handling

- **Permission denied:** Amber banner with link to Settings. No crash, no retry loop.
- **Health store unavailable** (simulator, web): Log a console.warn, return empty data. The import screen shows "Health not available on this device."
- **Firestore save failure:** Alert the user, stay on the import screen (don't navigate back).
- **Network/API errors:** Show error string from `useHealthData.error` in the import screen.

---

## Implementation Order

1. `src/models/index.ts` — add `HealthWorkout`, extend `WorkoutLog`
2. `app.json` — add config plugins for both health libraries
3. `src/services/health.ios.ts` — HealthKit implementation
4. `src/services/health.android.ts` — Health Connect implementation
5. `src/hooks/useHealthData.ts` — platform-agnostic hook
6. `app/(tabs)/workout/add.tsx` — choice screen
7. `app/(tabs)/workout/health-import.tsx` — import picker screen
8. `app/(tabs)/workout/_layout.tsx` — register new routes
9. `app/(tabs)/workout/index.tsx` — health stats banner + health card variant + reroute `+` button

---

## Verification

1. **Permission flow (iOS):** First tap of "Import from Health" triggers system permission dialog. Denying shows amber banner. Granting proceeds to import list.
2. **Permission flow (Android):** Same flow with Health Connect permission dialog.
3. **Import a workout:** Select a recent HealthKit/Health Connect session → it appears in the workout list as a health-style card with calories and heart rate shown.
4. **Summary card:** Health-imported workout shows heart icon + summary stats. No exercises list.
5. **Stats banner:** Today's steps and active calories appear at top of workout screen after permission is granted.
6. **Manual log unaffected:** "Log Manually" still works exactly as before.
7. **Permission denied gracefully:** Deny Health permission → amber banner appears, app does not crash.
8. **Simulator:** No crash — empty results with console.warn.
9. **TypeScript:** `npx tsc --noEmit` passes clean.

---

## Pre-Implementation Steps (manual)

1. **Install libraries:** `npx expo install react-native-health react-native-health-connect`
2. **Rebuild dev client:** `npx expo run:ios` and `npx expo run:android` after adding config plugins — Expo Go will not work
3. **iOS only:** Verify `NSHealthShareUsageDescription` appears in `ios/<app>/Info.plist` after build
4. **Android only:** Verify Health Connect permissions appear in `AndroidManifest.xml` after build

---

## Notes

- `react-native-health` requires iOS 13+ — all supported devices qualify
- `react-native-health-connect` requires Android 9+ (API 28+); on Android 9–13 users must have Health Connect app installed; Android 14+ has it built-in
- Steps are not always available per workout session — `steps` is optional on `HealthWorkout` and only populated when the platform provides it
- Heart rate is an average over the session duration, not a time-series
- No Firestore rule changes needed — `workouts` collection already allows athlete writes
