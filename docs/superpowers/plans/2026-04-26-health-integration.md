# Health Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Apple Health (iOS) and Google Health Connect (Android) workout import to CoachAI, plus a today's health stats banner on the workout screen.

**Architecture:** Metro's platform-specific file resolution (`health.ios.ts` / `health.android.ts` / `health.ts` fallback) provides a shared interface consumed by `useHealthData`. A new `add.tsx` choice screen routes between manual logging and a `health-import.tsx` picker that fetches recent workouts from the device health store and saves them as `WorkoutLog` documents in Firestore with a synthetic exercise entry.

**Tech Stack:** `react-native-health` (HealthKit/iOS), `react-native-health-connect` (Health Connect/Android), Expo Router v3, Firestore

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/models/index.ts` | Modify | Add `HealthWorkout` type; extend `WorkoutLog` with health fields |
| `src/hooks/useWorkouts.ts` | Modify | Extend `logWorkout` params to accept optional health fields |
| `app.json` | Modify | Add config plugins for both health libraries |
| `src/services/health.ts` | Create | Web/fallback stub (returns empty, logs warnings) — Jest resolves this |
| `src/services/health.ios.ts` | Create | HealthKit implementation (Metro loads this on iOS) |
| `src/services/health.android.ts` | Create | Health Connect implementation (Metro loads this on Android) |
| `src/hooks/useHealthData.ts` | Create | Platform-agnostic React hook wrapping the health service |
| `__tests__/hooks/useHealthData.test.ts` | Create | Unit tests for useHealthData |
| `app/(tabs)/workout/add.tsx` | Create | Choice screen: "Log Manually" vs "Import from Health" |
| `app/(tabs)/workout/health-import.tsx` | Create | Import picker: list recent health workouts, tap to save |
| `app/(tabs)/workout/_layout.tsx` | Modify | Register `add` and `health-import` Stack screens |
| `app/(tabs)/workout/index.tsx` | Modify | Health stats banner; health card variant; reroute `+` to `add` |

---

### Task 1: Data model — add `HealthWorkout` and extend `WorkoutLog` + `logWorkout`

**Files:**
- Modify: `src/models/index.ts`
- Modify: `src/hooks/useWorkouts.ts`

- [ ] **Step 1: Add `HealthWorkout` interface and extend `WorkoutLog` in `src/models/index.ts`**

After the `ExerciseSet` interface (around line 221), add the `HealthWorkout` interface:

```typescript
export interface HealthWorkout {
  id: string;
  type: string;            // e.g. 'Running', 'Cycling', 'Strength Training'
  startDate: Date;
  endDate: Date;
  durationMinutes: number;
  caloriesBurned?: number;
  avgHeartRate?: number;
  steps?: number;          // populated for step-based activities only
  source: 'healthkit' | 'healthconnect';
}
```

Extend `WorkoutLog` by adding three optional fields after `createdAt`:

```typescript
export interface WorkoutLog {
  id: string;
  athleteId: string;
  date: Date;
  title: string;
  exercises: Exercise[];
  notes: string;
  durationMinutes: number;
  createdAt: Date;
  // Health import — undefined for manually-logged workouts
  healthSource?: 'healthkit' | 'healthconnect';
  caloriesBurned?: number;
  avgHeartRate?: number;
}
```

- [ ] **Step 2: Extend `logWorkout` params in `src/hooks/useWorkouts.ts`**

Replace the existing `logWorkout` callback with this updated version that accepts optional health fields:

```typescript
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
}) => {
  const db = getDb();
  await addDoc(collection(db, 'workouts'), {
    ...params,
    date: params.date,
    createdAt: serverTimestamp(),
  });
}, []);
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 4: Commit**

```bash
git add src/models/index.ts src/hooks/useWorkouts.ts
git commit -m "feat(health): add HealthWorkout type, extend WorkoutLog + logWorkout with health fields"
```

---

### Task 2: Install libraries and add `app.json` config plugins

**Files:**
- Modify: `app.json`

- [ ] **Step 1: Install both health libraries**

```bash
npx expo install react-native-health react-native-health-connect
```

Expected: both packages appear in `node_modules/` and `package.json` dependencies.

- [ ] **Step 2: Add config plugins to `app.json`**

In the `"plugins"` array, add two entries after `"expo-web-browser"`:

```json
"plugins": [
  "expo-router",
  "expo-secure-store",
  [
    "expo-notifications",
    {
      "icon": "./assets/images/notification-icon.png",
      "color": "#4F46E5"
    }
  ],
  [
    "@stripe/stripe-react-native",
    {
      "merchantIdentifier": "merchant.com.coachai.app",
      "enableGooglePay": true
    }
  ],
  "expo-web-browser",
  [
    "react-native-health",
    {
      "NSHealthShareUsageDescription": "CoachAI reads your workout data to import sessions into your training log.",
      "NSHealthUpdateUsageDescription": "CoachAI does not write to Apple Health."
    }
  ],
  "react-native-health-connect"
]
```

- [ ] **Step 3: Commit**

```bash
git add app.json package.json package-lock.json
git commit -m "feat(health): install react-native-health + react-native-health-connect, add config plugins"
```

> **Important:** A dev build rebuild is required before testing on device (`npx expo run:ios` / `npx expo run:android`). Expo Go will crash — these are native modules.

---

### Task 3: Health service — fallback stub + iOS HealthKit implementation

**Files:**
- Create: `src/services/health.ts`
- Create: `src/services/health.ios.ts`

- [ ] **Step 1: Create `src/services/health.ts` (fallback/web stub)**

Metro loads `health.ios.ts` on iOS and `health.android.ts` on Android. This file is the fallback for web and simulators, and is what Jest resolves during tests (so it gets properly mocked).

```typescript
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
```

- [ ] **Step 2: Create `src/services/health.ios.ts` (HealthKit implementation)**

```typescript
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
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 4: Commit**

```bash
git add src/services/health.ts src/services/health.ios.ts
git commit -m "feat(health): add health service fallback stub and HealthKit iOS implementation"
```

---

### Task 4: Health service — Android Health Connect implementation

**Files:**
- Create: `src/services/health.android.ts`

- [ ] **Step 1: Create `src/services/health.android.ts`**

```typescript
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
    return granted.length > 0;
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
      records.reduce((sum, r) => sum + (r.energy?.inKilocalories ?? 0), 0)
    );
  } catch {
    return 0;
  }
}
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add src/services/health.android.ts
git commit -m "feat(health): add Health Connect Android implementation"
```

---

### Task 5: `useHealthData` hook

**Files:**
- Create: `src/hooks/useHealthData.ts`
- Create: `__tests__/hooks/useHealthData.test.ts`

- [ ] **Step 1: Write failing tests in `__tests__/hooks/useHealthData.test.ts`**

```typescript
import { renderHook, act } from '@testing-library/react-native';
import { useHealthData } from '@/src/hooks/useHealthData';
import * as HealthService from '@/src/services/health';
import type { HealthWorkout } from '@/src/models';

jest.mock('@/src/services/health', () => ({
  requestPermissions: jest.fn(),
  getRecentWorkoutSessions: jest.fn(),
  getTodaySteps: jest.fn(),
  getTodayActiveCalories: jest.fn(),
}));

const mockService = HealthService as jest.Mocked<typeof HealthService>;

const FAKE_WORKOUT: HealthWorkout = {
  id: 'w1',
  type: 'Running',
  startDate: new Date('2026-04-26T08:00:00Z'),
  endDate: new Date('2026-04-26T08:30:00Z'),
  durationMinutes: 30,
  caloriesBurned: 280,
  source: 'healthkit',
};

describe('useHealthData', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts with unknown permission status and empty data', () => {
    const { result } = renderHook(() => useHealthData());
    expect(result.current.permissionStatus).toBe('unknown');
    expect(result.current.recentWorkouts).toEqual([]);
    expect(result.current.todaySteps).toBe(0);
    expect(result.current.todayActiveCalories).toBe(0);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('sets permissionStatus to granted when service returns true', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(0);
    mockService.getTodayActiveCalories.mockResolvedValue(0);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.permissionStatus).toBe('granted');
  });

  it('sets permissionStatus to denied when service returns false', async () => {
    mockService.requestPermissions.mockResolvedValue(false);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.permissionStatus).toBe('denied');
  });

  it('fetches today stats automatically when permission becomes granted', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(8432);
    mockService.getTodayActiveCalories.mockResolvedValue(340);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.todaySteps).toBe(8432);
    expect(result.current.todayActiveCalories).toBe(340);
  });

  it('does not fetch today stats when permission is denied', async () => {
    mockService.requestPermissions.mockResolvedValue(false);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(mockService.getTodaySteps).not.toHaveBeenCalled();
    expect(mockService.getTodayActiveCalories).not.toHaveBeenCalled();
  });

  it('populates recentWorkouts after fetchRecentWorkouts', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(0);
    mockService.getTodayActiveCalories.mockResolvedValue(0);
    mockService.getRecentWorkoutSessions.mockResolvedValue([FAKE_WORKOUT]);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
      await result.current.fetchRecentWorkouts(7);
    });
    expect(result.current.recentWorkouts).toHaveLength(1);
    expect(result.current.recentWorkouts[0].type).toBe('Running');
    expect(result.current.recentWorkouts[0].durationMinutes).toBe(30);
  });

  it('sets loading true while fetching and false when done', async () => {
    let resolve!: (v: HealthWorkout[]) => void;
    mockService.getRecentWorkoutSessions.mockReturnValue(
      new Promise((r) => { resolve = r; })
    );
    const { result } = renderHook(() => useHealthData());
    act(() => { void result.current.fetchRecentWorkouts(); });
    expect(result.current.loading).toBe(true);
    await act(async () => { resolve([]); });
    expect(result.current.loading).toBe(false);
  });

  it('sets error when fetchRecentWorkouts throws', async () => {
    mockService.getRecentWorkoutSessions.mockRejectedValue(new Error('API error'));
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.fetchRecentWorkouts();
    });
    expect(result.current.error).toBe('API error');
    expect(result.current.loading).toBe(false);
  });

  it('calls getRecentWorkoutSessions with 7 when no argument passed', async () => {
    mockService.getRecentWorkoutSessions.mockResolvedValue([]);
    const { result } = renderHook(() => useHealthData());
    await act(async () => { await result.current.fetchRecentWorkouts(); });
    expect(mockService.getRecentWorkoutSessions).toHaveBeenCalledWith(7);
  });
});
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
npx jest __tests__/hooks/useHealthData.test.ts --no-coverage 2>&1 | tail -10
```

Expected: `Cannot find module '@/src/hooks/useHealthData'` or similar failure.

- [ ] **Step 3: Create `src/hooks/useHealthData.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests — confirm they pass**

```bash
npx jest __tests__/hooks/useHealthData.test.ts --no-coverage 2>&1 | tail -8
```

Expected: `8 passed, 8 total`

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useHealthData.ts __tests__/hooks/useHealthData.test.ts
git commit -m "feat(health): add useHealthData hook with permission management and workout fetching"
```

---

### Task 6: Workout choice screen (`add.tsx`)

**Files:**
- Create: `app/(tabs)/workout/add.tsx`

- [ ] **Step 1: Create `app/(tabs)/workout/add.tsx`**

```typescript
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const HEALTH_RED = '#EF4444';

export default function AddWorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>Add Workout</Text>
      <Text style={styles.subtitle}>
        How would you like to log this workout?
      </Text>

      <TouchableOpacity
        style={[styles.card, SHADOWS.md]}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onPress={() => router.push('/(tabs)/workout/log' as any)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconCircle, { backgroundColor: COLORS.primary + '18' }]}>
          <Ionicons name="barbell" size={32} color={COLORS.primary} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>Log Manually</Text>
          <Text style={styles.cardSubtitle}>
            Enter exercises, sets, reps, and notes
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.card, SHADOWS.md]}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onPress={() => router.push('/(tabs)/workout/health-import' as any)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconCircle, { backgroundColor: HEALTH_RED + '18' }]}>
          <Ionicons name="heart" size={32} color={HEALTH_RED} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>Import from Health</Text>
          <Text style={styles.cardSubtitle}>
            Pull workouts from Apple Health or Google Health Connect
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 32,
    lineHeight: 22,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardText: { flex: 1 },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
});
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/workout/add.tsx"
git commit -m "feat(health): add workout type choice screen"
```

---

### Task 7: Health import screen (`health-import.tsx`)

**Files:**
- Create: `app/(tabs)/workout/health-import.tsx`

- [ ] **Step 1: Create `app/(tabs)/workout/health-import.tsx`**

```typescript
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useWorkouts } from '@/src/hooks/useWorkouts';
import { useHealthData } from '@/src/hooks/useHealthData';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { HealthWorkout } from '@/src/models';

const HEALTH_RED = '#EF4444';

const ACTIVITY_ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  'Running': 'walk',
  'Running (Treadmill)': 'walk',
  'Walking': 'walk',
  'Cycling': 'bicycle',
  'Biking': 'bicycle',
  'Swimming (Pool)': 'water',
  'Swimming (Open Water)': 'water',
  'Strength Training': 'barbell',
  'Weightlifting': 'barbell',
  'Yoga': 'body',
  'Stretching': 'body',
};

const ACTIVITY_EMOJI: Record<string, string> = {
  'Running': '🏃',
  'Running (Treadmill)': '🏃',
  'Walking': '🚶',
  'Cycling': '🚴',
  'Biking': '🚴',
  'Swimming (Pool)': '🏊',
  'Swimming (Open Water)': '🏊',
  'Strength Training': '🏋️',
  'Weightlifting': '🏋️',
  'Yoga': '🧘',
};

function getIcon(type: string): React.ComponentProps<typeof Ionicons>['name'] {
  return ACTIVITY_ICON[type] ?? 'fitness';
}

function getEmoji(type: string): string {
  return ACTIVITY_EMOJI[type] ?? '💪';
}

function formatDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (today.getTime() - d.getTime()) / 86400000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function HealthImportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { logWorkout } = useWorkouts(user?.id ?? '');
  const {
    permissionStatus,
    recentWorkouts,
    loading,
    error,
    requestPermissions,
    fetchRecentWorkouts,
  } = useHealthData();

  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const granted = await requestPermissions();
      if (granted) {
        await fetchRecentWorkouts(7);
      }
    }
    void init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleImport(workout: HealthWorkout) {
    if (!user?.id) return;
    setSaving(workout.id);
    try {
      const sourceLabel = workout.source === 'healthkit' ? 'Apple Health' : 'Google Health';
      const emoji = getEmoji(workout.type);
      await logWorkout({
        athleteId: user.id,
        title: workout.type,
        exercises: [{ name: `${emoji} ${workout.type} · ${sourceLabel}`, sets: [] }],
        notes: '',
        durationMinutes: workout.durationMinutes,
        date: workout.startDate,
        healthSource: workout.source,
        ...(workout.caloriesBurned !== undefined && { caloriesBurned: workout.caloriesBurned }),
        ...(workout.avgHeartRate !== undefined && { avgHeartRate: workout.avgHeartRate }),
      });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save workout. Please try again.');
    } finally {
      setSaving(null);
    }
  }

  function renderWorkout({ item }: { item: HealthWorkout }) {
    const isSaving = saving === item.id;
    return (
      <TouchableOpacity
        style={[styles.row, SHADOWS.sm]}
        onPress={() => handleImport(item)}
        disabled={saving !== null}
        activeOpacity={0.75}
      >
        <View style={styles.rowIcon}>
          <Ionicons name={getIcon(item.type)} size={22} color={HEALTH_RED} />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{item.type}</Text>
          <Text style={styles.rowMeta}>
            {formatDate(item.startDate)}
            {' · '}{item.durationMinutes} min
            {item.caloriesBurned ? ` · ${item.caloriesBurned} cal` : ''}
            {item.avgHeartRate ? ` · ${item.avgHeartRate} bpm` : ''}
          </Text>
        </View>
        {isSaving
          ? <ActivityIndicator size="small" color={COLORS.primary} />
          : <Ionicons name="add-circle" size={24} color={COLORS.primary} />
        }
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.heading}>Import from Health</Text>
      <Text style={styles.subheading}>
        Last 7 days — tap a workout to add it to your log
      </Text>

      {permissionStatus === 'denied' && (
        <TouchableOpacity
          style={styles.banner}
          onPress={() => Linking.openSettings()}
          activeOpacity={0.8}
        >
          <Ionicons name="warning" size={18} color="#92400E" />
          <Text style={styles.bannerText}>
            Health access denied. Tap to open Settings.
          </Text>
        </TouchableOpacity>
      )}

      {error && permissionStatus !== 'denied' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading && (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={HEALTH_RED} />
          <Text style={styles.loadingText}>Reading health data…</Text>
        </View>
      )}

      {!loading && permissionStatus === 'granted' && (
        <FlatList
          data={recentWorkouts}
          keyExtractor={(item) => item.id}
          renderItem={renderWorkout}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons name="heart-dislike-outline" size={48} color={COLORS.textLight} />
              <Text style={styles.emptyTitle}>No workouts found</Text>
              <Text style={styles.emptySubtitle}>
                No workouts recorded in the last 7 days.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    paddingHorizontal: 20,
  },
  subheading: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  bannerText: { color: '#92400E', fontSize: 14, flex: 1, lineHeight: 20 },
  errorBox: {
    backgroundColor: '#FEE2E2',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  errorText: { color: '#991B1B', fontSize: 14 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: { color: COLORS.textSecondary, fontSize: 15, marginTop: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  row: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HEALTH_RED + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  rowMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 32,
  },
});
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/workout/health-import.tsx"
git commit -m "feat(health): add health import picker screen"
```

---

### Task 8: Wire up routes, stats banner, and health workout card variant

**Files:**
- Modify: `app/(tabs)/workout/_layout.tsx`
- Modify: `app/(tabs)/workout/index.tsx`

- [ ] **Step 1: Update `app/(tabs)/workout/_layout.tsx`**

Replace the full file contents with:

```typescript
import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function WorkoutLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.surface },
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
        headerTintColor: COLORS.primary,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="log" options={{ title: 'Log Workout', headerBackTitle: 'Workouts' }} />
      <Stack.Screen name="add" options={{ title: 'Add Workout', headerBackTitle: 'Workouts' }} />
      <Stack.Screen name="health-import" options={{ title: 'Import from Health', headerBackTitle: 'Add Workout' }} />
    </Stack>
  );
}
```

- [ ] **Step 2: Add `useHealthData` import to `app/(tabs)/workout/index.tsx`**

After the existing imports at the top of `index.tsx`, add:

```typescript
import { useHealthData } from '@/src/hooks/useHealthData';
```

- [ ] **Step 3: Add `useHealthData` call in the component body of `index.tsx`**

After the existing `const { workouts, loading, deleteWorkout } = useWorkouts(user?.id ?? '');` line, add:

```typescript
const { permissionStatus, todaySteps, todayActiveCalories } = useHealthData();
const showHealthBanner = permissionStatus === 'granted' && (todaySteps > 0 || todayActiveCalories > 0);
```

- [ ] **Step 4: Reroute both `+` buttons in `index.tsx` to `add` instead of `log`**

Header button — change the `onPress`:
```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
onPress={() => router.push('/(tabs)/workout/add' as any)}
```

Empty state button — change the `onPress`:
```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
onPress={() => router.push('/(tabs)/workout/add' as any)}
```

- [ ] **Step 5: Add health stats banner JSX in `index.tsx`**

Between the closing `</View>` of the header and the opening `<FlatList`, insert:

```typescript
{showHealthBanner && (
  <View style={styles.healthBanner}>
    <View style={styles.healthStat}>
      <Ionicons name="footsteps" size={16} color={COLORS.primary} />
      <Text style={styles.healthStatValue}>{todaySteps.toLocaleString()}</Text>
      <Text style={styles.healthStatLabel}>steps</Text>
    </View>
    <View style={styles.healthDivider} />
    <View style={styles.healthStat}>
      <Ionicons name="flame" size={16} color="#EF4444" />
      <Text style={styles.healthStatValue}>{todayActiveCalories.toLocaleString()}</Text>
      <Text style={styles.healthStatLabel}>cal burned</Text>
    </View>
  </View>
)}
```

- [ ] **Step 6: Update `renderItem` in `index.tsx` to show health card variant**

Replace the existing `renderItem` prop content with:

```typescript
renderItem={({ item }) => {
  const vol = totalVolume(item);
  const isHealthImport = !!item.healthSource;
  return (
    <View style={[styles.card, SHADOWS.sm]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIconCircle}>
          <Ionicons
            name={isHealthImport ? 'heart' : 'barbell'}
            size={20}
            color={isHealthImport ? '#EF4444' : COLORS.primary}
          />
        </View>
        <View style={styles.cardTitleGroup}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardDate}>{formatDate(item.date)}</Text>
        </View>
        <View style={styles.cardBadge}>
          <Text style={styles.cardBadgeText}>{item.durationMinutes} min</Text>
        </View>
      </View>

      {isHealthImport ? (
        <View style={styles.cardStats}>
          {item.caloriesBurned != null && (
            <StatChip icon="flame" label={`${item.caloriesBurned} cal`} />
          )}
          {item.avgHeartRate != null && (
            <StatChip icon="heart-outline" label={`${item.avgHeartRate} bpm`} />
          )}
        </View>
      ) : (
        <View style={styles.cardStats}>
          <StatChip icon="list" label={`${item.exercises.length} exercises`} />
          {vol > 0 && <StatChip icon="trending-up" label={`${vol.toLocaleString()} kg vol`} />}
        </View>
      )}

      {item.notes ? (
        <Text style={styles.cardNotes} numberOfLines={2}>{item.notes}</Text>
      ) : null}
    </View>
  );
}}
```

- [ ] **Step 7: Add new styles to `StyleSheet.create` in `index.tsx`**

After the last existing style (`emptyButtonText`), add:

```typescript
healthBanner: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: COLORS.surface,
  marginHorizontal: 16,
  marginTop: 12,
  borderRadius: 14,
  paddingVertical: 12,
  paddingHorizontal: 20,
  ...SHADOWS.sm,
},
healthStat: {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
},
healthDivider: {
  width: 1,
  height: 20,
  backgroundColor: COLORS.border,
},
healthStatValue: {
  fontSize: 16,
  fontWeight: '700',
  color: COLORS.text,
},
healthStatLabel: {
  fontSize: 12,
  color: COLORS.textSecondary,
},
```

- [ ] **Step 8: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 9: Run full test suite**

```bash
npx jest --passWithNoTests 2>&1 | tail -8
```

Expected: all tests pass (86+ including the 8 new `useHealthData` tests).

- [ ] **Step 10: Commit**

```bash
git add "app/(tabs)/workout/_layout.tsx" "app/(tabs)/workout/index.tsx"
git commit -m "feat(health): wire up routes, stats banner, and health workout card variant"
```

---

## Pre-Launch Notes

- **Rebuild required after Task 2:** Run `npx expo run:ios` and/or `npx expo run:android` before testing on device. Expo Go will crash on native health modules.
- **iOS simulator:** HealthKit is unavailable — `requestPermissions` silently returns `false`. The import screen shows nothing. Test on a physical iOS device.
- **Android emulator:** Health Connect may work on API 34+ AVDs with Google Play. Prefer a physical Android device.
- **Android 9–13:** Users must install the Health Connect app from the Play Store. Android 14+ includes it natively.

---

## Verification Checklist

- [ ] First tap of "Import from Health" triggers iOS system permission dialog
- [ ] First tap of "Import from Health" triggers Android Health Connect permission dialog
- [ ] Granting permission fetches last 7 days of workouts in the import list
- [ ] Tapping a workout → card appears in workout list with heart icon and health stats
- [ ] Manual "Log Manually" path still opens `log.tsx` and saves correctly
- [ ] Today's steps + active calories appear in the banner after permission granted
- [ ] Denying permission → amber banner shown, no crash
- [ ] On simulator/web → `requestPermissions` returns false, no crash, console.warn logged
- [ ] `npx tsc --noEmit` clean (excluding `functions/`)
- [ ] `npx jest` all tests pass
