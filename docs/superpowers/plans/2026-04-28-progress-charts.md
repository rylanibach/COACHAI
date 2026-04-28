# Progress Charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Embed four toggleable progress charts (bodyweight, calories, workout volume, steps) in the athlete home screen and coach client profile, backed by a single `useProgressData` hook that aggregates data from Firestore.

**Architecture:** A new `useProgressData(userId)` hook opens four Firestore subscriptions (`checkIns`, `nutrition`, `workouts`, `stepLogs`) and transforms raw docs into chart-ready point arrays. A reusable `ProgressChartCard` component renders either a `LineChart` or `BarChart` from `react-native-gifted-charts`, persisting the toggle preference per chart in AsyncStorage. Daily steps are passively cached to a new `stepLogs` Firestore collection by the existing `useHealthData` hook each time it fetches from the device health service.

**Tech Stack:** `react-native-gifted-charts` (new), `react-native-svg` (already installed), `@react-native-async-storage/async-storage` (already installed), Firestore `onSnapshot`, existing `getWeekStart` utility.

---

## File Map

| Action | File | Purpose |
|---|---|---|
| Modify | `src/models/index.ts` | Add `StepLog` interface |
| Modify | `firestore.rules` | Add `stepLogs` collection rules |
| Create | `src/hooks/useProgressData.ts` | Aggregate 4 data sources into chart arrays |
| Modify | `src/hooks/useHealthData.ts` | Cache today's steps to `stepLogs` |
| Modify | `app/(tabs)/workout/index.tsx` | Pass `userId` to `useHealthData` |
| Modify | `app/(tabs)/workout/health-import.tsx` | Pass `userId` to `useHealthData` |
| Create | `src/components/ProgressChartCard.tsx` | Reusable Line/Bar chart card with toggle |
| Modify | `app/(tabs)/athlete-home.tsx` | Add "My Progress" section with 4 cards |
| Modify | `app/(tabs)/clients/[id].tsx` | Add "Progress" section for coaches |
| Create | `__tests__/hooks/useProgressData.test.ts` | Unit tests for volume computation logic |

---

## Task 1: Install react-native-gifted-charts

**Files:**
- Modify: `package.json` (via npm)

- [ ] **Step 1: Install the library**

```bash
cd /Users/rylanibach/appstore
npx expo install react-native-gifted-charts
```

Expected: package installs without peer-dependency errors (`react-native-svg` is already at 15.12.1, which satisfies the requirement).

- [ ] **Step 2: Verify the import resolves**

```bash
node -e "require('./node_modules/react-native-gifted-charts/src/index')" 2>&1 | head -5
```

Expected: either silent or a benign React Native environment warning — no "module not found" error.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: install react-native-gifted-charts"
```

---

## Task 2: Add StepLog model and Firestore rules

**Files:**
- Modify: `src/models/index.ts` (append after `FoodItem`)
- Modify: `firestore.rules` (append before closing brace)
- Test: `npx tsc --noEmit`

- [ ] **Step 1: Write the failing type check**

```bash
# Confirm StepLog does NOT exist yet
grep -n "StepLog" /Users/rylanibach/appstore/src/models/index.ts
```

Expected: no output (interface not yet defined).

- [ ] **Step 2: Add StepLog to models**

Open `src/models/index.ts` and append at the very end of the file (after the `FoodItem` interface closing brace):

```typescript
export interface StepLog {
  id: string;
  athleteId: string;
  date: string;       // ISO "YYYY-MM-DD"
  steps: number;
  createdAt: Date;
}
```

- [ ] **Step 3: Add stepLogs Firestore rules**

Open `firestore.rules`. Find the closing `}` of the `checkIns` match block (the last rule before the two closing braces that close the database and service blocks). Add the `stepLogs` block immediately after `checkIns`:

```
    // ─── Step logs ────────────────────────────────────────────────────────────
    // Athletes write their own; any authenticated user can read (coaches view client data)
    match /stepLogs/{logId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && request.resource.data.athleteId == request.auth.uid;
    }
```

The final lines of `firestore.rules` should look like:

```
    // ─── Step logs ────────────────────────────────────────────────────────────
    // Athletes write their own; any authenticated user can read (coaches view client data)
    match /stepLogs/{logId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && request.resource.data.athleteId == request.auth.uid;
    }
  }
}
```

- [ ] **Step 4: Run type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/models/index.ts firestore.rules
git commit -m "feat(charts): add StepLog model and stepLogs Firestore rules"
```

---

## Task 3: Create useProgressData hook

**Files:**
- Create: `src/hooks/useProgressData.ts`
- Create: `__tests__/hooks/useProgressData.test.ts`

**Background:** This hook opens four `onSnapshot` subscriptions and returns chart-ready arrays. It follows the exact same `fromFirestore` pattern used by `useNutrition` and `useWorkouts`. Volume is grouped client-side by ISO week using the existing `getWeekStart` utility.

- [ ] **Step 1: Write failing unit tests**

Create `__tests__/hooks/useProgressData.test.ts`:

```typescript
import { computeVolumePoints } from '@/src/hooks/useProgressData';
import type { WorkoutLog } from '@/src/models';

function makeWorkout(dateIso: string, reps: number, weight: number): WorkoutLog {
  return {
    id: `w-${dateIso}`,
    athleteId: 'a1',
    date: new Date(dateIso),
    title: 'Test',
    exercises: [{ name: 'Squat', sets: [{ reps, weight, completed: true }] }],
    notes: '',
    durationMinutes: 30,
    createdAt: new Date(dateIso),
  };
}

describe('computeVolumePoints', () => {
  it('returns empty array for no workouts', () => {
    expect(computeVolumePoints([])).toEqual([]);
  });

  it('computes volume for a single workout', () => {
    const workouts = [makeWorkout('2026-04-07', 10, 100)]; // 10 reps × 100kg = 1000
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(1);
    expect(points[0].value).toBe(1000);
  });

  it('sums sets across exercises in one workout', () => {
    const w = makeWorkout('2026-04-07', 0, 0);
    w.exercises = [
      { name: 'Squat', sets: [{ reps: 5, weight: 100, completed: true }, { reps: 5, weight: 100, completed: true }] },
      { name: 'Bench', sets: [{ reps: 8, weight: 60, completed: true }] },
    ];
    // 5×100 + 5×100 + 8×60 = 500+500+480 = 1480
    const points = computeVolumePoints([w]);
    expect(points[0].value).toBe(1480);
  });

  it('groups workouts in the same ISO week together', () => {
    // Mon and Thu of same week
    const workouts = [
      makeWorkout('2026-04-06', 10, 100), // Mon Apr 6
      makeWorkout('2026-04-09', 10, 50),  // Thu Apr 9 — same week
    ];
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(1);
    expect(points[0].value).toBe(1000 + 500); // 1500
  });

  it('produces separate points for different weeks', () => {
    const workouts = [
      makeWorkout('2026-04-06', 10, 100), // Week 1
      makeWorkout('2026-04-13', 10, 100), // Week 2
    ];
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(2);
  });

  it('returns points sorted ascending by date', () => {
    const workouts = [
      makeWorkout('2026-04-13', 5, 100),
      makeWorkout('2026-04-06', 10, 100),
    ];
    const points = computeVolumePoints(workouts);
    expect(points[0].date.getTime()).toBeLessThan(points[1].date.getTime());
  });

  it('treats undefined reps and weight as 0', () => {
    const w = makeWorkout('2026-04-07', 0, 0);
    w.exercises = [{ name: 'Plank', sets: [{ completed: true }] }];
    const points = computeVolumePoints([w]);
    expect(points[0].value).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd /Users/rylanibach/appstore && npx jest __tests__/hooks/useProgressData.test.ts --no-coverage 2>&1 | tail -15
```

Expected: FAIL — `computeVolumePoints` not found.

- [ ] **Step 3: Create the hook**

Create `src/hooks/useProgressData.ts`:

```typescript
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
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd /Users/rylanibach/appstore && npx jest __tests__/hooks/useProgressData.test.ts --no-coverage 2>&1 | tail -15
```

Expected: PASS — 7 tests passing.

- [ ] **Step 5: Run full type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useProgressData.ts __tests__/hooks/useProgressData.test.ts
git commit -m "feat(charts): add useProgressData hook with volume computation"
```

---

## Task 4: Cache daily steps in useHealthData

**Files:**
- Modify: `src/hooks/useHealthData.ts`
- Modify: `app/(tabs)/workout/index.tsx` (pass userId)
- Modify: `app/(tabs)/workout/health-import.tsx` (pass userId)

**Background:** `useHealthData` currently takes no arguments. We add an optional `userId?: string` param and, inside `fetchTodayStats`, write a `stepLogs` doc after fetching steps. The doc ID is `{userId}_{isoDate}` for idempotent upserts via `setDoc` with merge.

- [ ] **Step 1: Modify useHealthData**

Replace the entire contents of `src/hooks/useHealthData.ts` with:

```typescript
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
```

- [ ] **Step 2: Update workout/index.tsx caller**

Open `app/(tabs)/workout/index.tsx`. Find the line:

```typescript
  const { permissionStatus, todaySteps, todayActiveCalories } = useHealthData();
```

Replace with:

```typescript
  const { permissionStatus, todaySteps, todayActiveCalories } = useHealthData(user?.id);
```

Confirm `user` is already available in that file (it uses `useAuth`). If the `useAuth` import is missing, add:
```typescript
import { useAuth } from '@/src/hooks/useAuth';
```
and add inside the component:
```typescript
const { user } = useAuth();
```

- [ ] **Step 3: Check workout/index.tsx for useAuth**

```bash
grep -n "useAuth\|const { user" /Users/rylanibach/appstore/app/\(tabs\)/workout/index.tsx | head -10
```

If `useAuth` is not imported or `user` is not destructured, add them. If they are already present, Step 2 is complete.

- [ ] **Step 4: Update workout/health-import.tsx caller**

Open `app/(tabs)/workout/health-import.tsx`. Find:

```typescript
  } = useHealthData();
```

Replace with:

```typescript
  } = useHealthData(user?.id);
```

Confirm `user` is available from `useAuth` in that file. It already uses `useAuth` (grep first):

```bash
grep -n "useAuth\|const { user" /Users/rylanibach/appstore/app/\(tabs\)/workout/health-import.tsx | head -10
```

Add `useAuth` import and `user` destructure if missing.

- [ ] **Step 5: Type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useHealthData.ts app/\(tabs\)/workout/index.tsx app/\(tabs\)/workout/health-import.tsx
git commit -m "feat(charts): cache daily steps to stepLogs Firestore collection"
```

---

## Task 5: Create ProgressChartCard component

**Files:**
- Create: `src/components/ProgressChartCard.tsx`

**Background:** Renders a white card with a header showing the metric name, subtitle, and latest value. Below the header: two toggle buttons (Line / Bar). Below that: the chart from `react-native-gifted-charts`. At the bottom: date range labels. Line/Bar preference is loaded from and saved to AsyncStorage using key `'chartType_' + chartId`.

- [ ] **Step 1: Create the component**

Create `src/components/ProgressChartCard.tsx`:

```typescript
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { COLORS } from '@/src/utils/constants';
import type { ChartPoint } from '@/src/hooks/useProgressData';

type ChartType = 'line' | 'bar';

interface ProgressChartCardProps {
  title: string;
  subtitle: string;
  data: ChartPoint[];
  color: string;
  unit?: string;
  chartId: string;
  targetValue?: number;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatValue(value: number, unit?: string): string {
  const formatted = value >= 1000 ? value.toLocaleString() : String(Math.round(value * 10) / 10);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function ProgressChartCard({
  title,
  subtitle,
  data,
  color,
  unit,
  chartId,
  targetValue,
}: ProgressChartCardProps) {
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = windowWidth - 64; // 16px screen padding each side + 16px card padding each side
  const [chartType, setChartType] = useState<ChartType>('line');
  const storageKey = `chartType_${chartId}`;

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((val) => {
      if (val === 'line' || val === 'bar') setChartType(val);
    });
  }, [storageKey]);

  function handleToggle(type: ChartType) {
    setChartType(type);
    void AsyncStorage.setItem(storageKey, type);
  }

  const latestValue = data.length > 0 ? data[data.length - 1].value : null;
  const oldestDate = data.length > 0 ? data[0].date : null;
  const newestDate = data.length > 0 ? data[data.length - 1].date : null;

  const chartData = data.map((p) => ({ value: p.value }));

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {latestValue !== null && (
          <Text style={[styles.latestValue, { color }]}>
            {formatValue(latestValue, unit)}
          </Text>
        )}
      </View>

      {/* Toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, chartType === 'line' && { backgroundColor: color, borderColor: color }]}
          onPress={() => handleToggle('line')}
        >
          <Text style={[styles.toggleLabel, chartType === 'line' && styles.toggleLabelActive]}>
            Line
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, chartType === 'bar' && { backgroundColor: color, borderColor: color }]}
          onPress={() => handleToggle('bar')}
        >
          <Text style={[styles.toggleLabel, chartType === 'bar' && styles.toggleLabelActive]}>
            Bar
          </Text>
        </TouchableOpacity>
      </View>

      {/* Chart */}
      {data.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No data yet</Text>
        </View>
      ) : chartType === 'line' ? (
        <LineChart
          data={chartData}
          color={color}
          thickness={2.5}
          height={80}
          width={chartWidth}
          curved
          hideDataPoints={data.length > 10}
          dataPointsColor={color}
          dataPointsRadius={4}
          hideYAxisText
          hideAxes
          noOfSections={3}
          initialSpacing={0}
          spacing={Math.max(8, Math.floor(chartWidth / Math.max(data.length, 1)))}
          showReferenceLine1={targetValue !== undefined}
          referenceLine1Position={targetValue}
          referenceLine1Config={{ color, dashWidth: 5, dashGap: 4, thickness: 1 }}
        />
      ) : (
        <BarChart
          data={chartData.map((d) => ({ ...d, frontColor: color }))}
          frontColor={color}
          height={80}
          width={chartWidth}
          hideYAxisText
          hideAxes
          noOfSections={3}
          barBorderRadius={3}
          barWidth={Math.max(6, Math.floor((chartWidth / Math.max(data.length, 1)) - 4))}
          initialSpacing={2}
          spacing={4}
        />
      )}

      {/* Date range */}
      {oldestDate && newestDate && (
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>{formatDate(oldestDate)}</Text>
          <Text style={styles.dateLabel}>{formatDate(newestDate)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 2,
  },
  latestValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  toggleLabelActive: {
    color: '#fff',
  },
  empty: {
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  dateLabel: {
    fontSize: 10,
    color: COLORS.textLight,
  },
});
```

- [ ] **Step 2: Type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/ProgressChartCard.tsx
git commit -m "feat(charts): add ProgressChartCard component with Line/Bar toggle"
```

---

## Task 6: Add progress section to athlete home screen

**Files:**
- Modify: `app/(tabs)/athlete-home.tsx`

**Background:** Import `useProgressData` and `ProgressChartCard`. Add a "My Progress" section at the bottom of the scroll content (after the streak card / coach card area). Four chart cards are rendered stacked vertically.

- [ ] **Step 1: Add imports**

Open `app/(tabs)/athlete-home.tsx`. At the top of the import list, add:

```typescript
import { useProgressData } from '@/src/hooks/useProgressData';
import { ProgressChartCard } from '@/src/components/ProgressChartCard';
```

- [ ] **Step 2: Add hook call**

Inside `AthleteHomeScreen`, after the existing `useAthleteCheckIn` call, add:

```typescript
  const { bodyweight, calories, volume, steps } = useProgressData(user?.id ?? '');
```

- [ ] **Step 3: Add the progress section JSX**

In the `<ScrollView>` content, after the last existing card (the streak card or find-coach card, whichever renders last), add:

```typescript
      {/* Progress charts */}
      <View style={styles.progressSection}>
        <Text style={styles.sectionHeading}>My Progress</Text>
        <Text style={styles.sectionHeadingSub}>Last 90 days</Text>
        <ProgressChartCard
          title="Bodyweight"
          subtitle="from weekly check-ins"
          data={bodyweight}
          color="#059669"
          unit="kg"
          chartId="bodyweight"
        />
        <ProgressChartCard
          title="Daily Calories"
          subtitle="from nutrition logs"
          data={calories}
          color="#F97316"
          unit="kcal"
          chartId="calories"
          targetValue={user?.calorieGoal}
        />
        <ProgressChartCard
          title="Workout Volume"
          subtitle="weekly sets × reps × weight"
          data={volume}
          color="#7C3AED"
          chartId="volume"
        />
        <ProgressChartCard
          title="Daily Steps"
          subtitle="from Apple Health / Health Connect"
          data={steps}
          color="#0EA5E9"
          chartId="steps"
        />
      </View>
```

- [ ] **Step 4: Add the section styles**

In the `StyleSheet.create({...})` at the bottom of `athlete-home.tsx`, add:

```typescript
  progressSection: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 2,
  },
  sectionHeadingSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 14,
  },
```

- [ ] **Step 5: Type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add app/\(tabs\)/athlete-home.tsx
git commit -m "feat(charts): add My Progress section to athlete home screen"
```

---

## Task 7: Add progress section to coach client profile

**Files:**
- Modify: `app/(tabs)/clients/[id].tsx`

**Background:** The coach client profile currently shows contact info, goals, tags, sessions, and check-ins. Add a "Progress" section below the check-ins section. The charts use `client.userId` (the athlete's Firebase UID). If `client.userId` is falsy (manually-added client with no app account), the section is hidden.

- [ ] **Step 1: Add imports**

Open `app/(tabs)/clients/[id].tsx`. Add at the top:

```typescript
import { useProgressData } from '@/src/hooks/useProgressData';
import { ProgressChartCard } from '@/src/components/ProgressChartCard';
```

- [ ] **Step 2: Add hook call**

Inside the component (after the existing `useCoachCheckIns` call), add:

```typescript
  const { bodyweight, calories, volume, steps } = useProgressData(client?.userId ?? '');
```

- [ ] **Step 3: Add the progress section JSX**

Find the end of the check-ins section (look for the closing `</View>` of `styles.checkInsSection` or wherever the check-ins block ends). After it, add:

```typescript
      {/* Progress charts — only shown for athletes with an app account */}
      {client?.userId ? (
        <View style={styles.progressSection}>
          <Text style={styles.sectionTitle}>Progress</Text>
          <ProgressChartCard
            title="Bodyweight"
            subtitle="from weekly check-ins"
            data={bodyweight}
            color="#059669"
            unit="kg"
            chartId={`bodyweight_${client.userId}`}
          />
          <ProgressChartCard
            title="Daily Calories"
            subtitle="from nutrition logs"
            data={calories}
            color="#F97316"
            unit="kcal"
            chartId={`calories_${client.userId}`}
          />
          <ProgressChartCard
            title="Workout Volume"
            subtitle="weekly sets × reps × weight"
            data={volume}
            color="#7C3AED"
            chartId={`volume_${client.userId}`}
          />
          <ProgressChartCard
            title="Daily Steps"
            subtitle="from Apple Health / Health Connect"
            data={steps}
            color="#0EA5E9"
            chartId={`steps_${client.userId}`}
          />
        </View>
      ) : null}
```

**Note on chart IDs:** The coach may view multiple clients in one session. Prefixing with `client.userId` ensures AsyncStorage stores a separate preference per client so toggling one client's charts doesn't affect another's.

- [ ] **Step 4: Add the section style**

In `StyleSheet.create({...})` at the bottom of `clients/[id].tsx`, add:

```typescript
  progressSection: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
```

The `sectionTitle` style already exists in this file — reuse it for the "Progress" heading.

- [ ] **Step 5: Type check**

```bash
cd /Users/rylanibach/appstore && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 6: Run full test suite**

```bash
cd /Users/rylanibach/appstore && npx jest --no-coverage 2>&1 | tail -15
```

Expected: all tests pass (including the 7 `useProgressData` tests from Task 3).

- [ ] **Step 7: Commit**

```bash
git add app/\(tabs\)/clients/\[id\].tsx
git commit -m "feat(charts): add Progress section to coach client profile"
```

---

## Verification Checklist

After all tasks complete, verify end-to-end behavior:

1. **Steps cache:** Sign in on a physical device with health permissions granted → navigate to workout tab → check Firestore console for a `stepLogs/{uid}_{today}` document with `steps > 0`.

2. **Bodyweight chart:** Submit a weekly check-in with a weight value → return to athlete home → "My Progress" section shows Bodyweight chart with one data point at today's date.

3. **Calories chart:** Log a nutrition entry → athlete home Calories chart shows the day's total. If `user.calorieGoal` is set, a dashed reference line appears at target level (line chart only).

4. **Volume chart:** Log a workout with sets/reps/weight → athlete home Workout Volume chart updates this week's bar/line.

5. **Steps chart:** After step cache write (step 1 above), athlete home Steps chart shows today's step count.

6. **Toggle persistence:** Toggle the Bodyweight chart to "Bar" → kill and reopen the app → chart opens as Bar (AsyncStorage persisted).

7. **Coach view:** Coach navigates to a connected athlete's profile → "Progress" section renders with all four charts showing that athlete's data. Section is absent for manually-added clients without `userId`.

8. **Empty state:** Athlete with no check-ins/nutrition logs/workouts → each chart card shows "No data yet" placeholder.

9. **TypeScript:** `npx tsc --noEmit` passes clean.

10. **Tests:** `npx jest --no-coverage` passes all tests.
