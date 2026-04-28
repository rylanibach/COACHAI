# Workout Program Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let coaches build reusable multi-week training programs and assign them to clients; athletes see a "Today's Workout" card on their home screen and can pre-fill their workout log from the program.

**Architecture:** Two new Firestore top-level collections (`programs`, `programAssignments`). Two new hooks (`usePrograms`, `useTodayWorkout`). Coach screens live under `app/(tabs)/clients/programs/`. Athlete surfaces are additive changes to `athlete-home.tsx`, `workout/index.tsx`, and `workout/log.tsx`. All existing workout logging is unchanged — program pre-fill is opt-in.

**Tech Stack:** Expo Router v3, Firestore, TypeScript, React Native, `@testing-library/react-native`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/models/index.ts` | Modify | Add `Program`, `ProgramWeek`, `ProgramDay`, `ProgramExercise`, `ProgramAssignment` types; add `programDayRef` to `WorkoutLog` |
| `firestore.rules` | Modify | Add security rules for `programs` and `programAssignments` collections |
| `src/utils/programDay.ts` | Create | Pure helper: compute today's day key + day from an assignment + program |
| `src/hooks/usePrograms.ts` | Create | Firestore CRUD for programs + assign to client |
| `src/hooks/useTodayWorkout.ts` | Create | Live hook: active assignment → today's ProgramDay |
| `__tests__/utils/programDay.test.ts` | Create | Unit tests for day-key computation logic |
| `__tests__/hooks/usePrograms.test.ts` | Create | Unit tests for usePrograms |
| `app/(tabs)/clients/_layout.tsx` | Modify | Register 4 new program Stack screens |
| `app/(tabs)/clients/programs/index.tsx` | Create | Coach's program library list |
| `app/(tabs)/clients/programs/new.tsx` | Create | Create program form (name + weeks) |
| `app/(tabs)/clients/programs/[id].tsx` | Create | Program detail/editor (weeks → days) |
| `app/(tabs)/clients/programs/[id]/day.tsx` | Create | Day editor (exercises list with sets/reps/weight) |
| `app/(tabs)/clients/[id].tsx` | Modify | Add "Active Program" section |
| `app/(tabs)/athlete-home.tsx` | Modify | Add `TodayWorkoutCard` below the greeting header |
| `app/(tabs)/workout/index.tsx` | Modify | Add program progress banner |
| `app/(tabs)/workout/log.tsx` | Modify | Accept `prefill` params; add "Mark Program Day Complete" button |

---

### Task 1: Data model — add program types + extend WorkoutLog

**Files:**
- Modify: `src/models/index.ts`

- [ ] **Step 1: Add the new interfaces to `src/models/index.ts`**

After the `HealthWorkout` interface (around line 227), add:

```typescript
// ─── Workout Programs ─────────────────────────────────────────────────────────

export interface ProgramExercise {
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
}

export interface ProgramDay {
  dayNumber: number;   // 1-based within the week (1 = Mon, 2 = Tue, etc.)
  label: string;       // e.g. "Push Day", "Leg Day", "Full Body A"
  exercises: ProgramExercise[];
}

export interface ProgramWeek {
  weekNumber: number;  // 1-based
  days: ProgramDay[];
}

export interface Program {
  id: string;
  coachId: string;
  name: string;        // e.g. "8-Week Beginner Strength"
  durationWeeks: number;
  weeks: ProgramWeek[];
  createdAt: Date;
  updatedAt: Date;
}

export type AssignmentStatus = 'active' | 'completed' | 'cancelled';

export interface ProgramAssignment {
  id: string;
  programId: string;
  coachId: string;
  clientId: string;        // athlete's user ID
  startDate: Date;
  status: AssignmentStatus;
  completedDays: string[]; // day keys e.g. ["w1d1", "w1d2", "w2d1"]
  createdAt: Date;
}
```

- [ ] **Step 2: Add `programDayRef` to `WorkoutLog`**

In the `WorkoutLog` interface, after `avgHeartRate?: number;`, add:

```typescript
  programDayRef?: string;  // e.g. "w3d1" — set when logged from a program session
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output (clean).

- [ ] **Step 4: Commit**

```bash
git add src/models/index.ts
git commit -m "feat(programs): add Program, ProgramAssignment types; extend WorkoutLog with programDayRef"
```

---

### Task 2: Firestore security rules

**Files:**
- Modify: `firestore.rules`

- [ ] **Step 1: Add rules for `programs` and `programAssignments`**

At the end of the `match /databases/{database}/documents {` block (before the final closing `}`), add:

```
    // ─── Programs ─────────────────────────────────────────────────────────────
    // Any authenticated user can read programs (athletes need to read their assigned program)
    // Only the owning coach can create, update, or delete
    match /programs/{programId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null
        && request.auth.uid == request.resource.data.coachId;
      allow update, delete: if request.auth != null
        && resource.data.coachId == request.auth.uid;
    }

    // ─── Program Assignments ──────────────────────────────────────────────────
    // Coach and assigned athlete can read; coach creates; both can update (athlete marks days complete)
    match /programAssignments/{assignmentId} {
      allow read: if request.auth != null
        && (resource.data.coachId == request.auth.uid
            || resource.data.clientId == request.auth.uid);
      allow create: if request.auth != null
        && request.auth.uid == request.resource.data.coachId;
      allow update: if request.auth != null
        && (resource.data.coachId == request.auth.uid
            || resource.data.clientId == request.auth.uid);
    }
```

- [ ] **Step 2: Commit**

```bash
git add firestore.rules
git commit -m "feat(programs): add Firestore security rules for programs and programAssignments"
```

---

### Task 3: Pure day-computation utility + tests

**Files:**
- Create: `src/utils/programDay.ts`
- Create: `__tests__/utils/programDay.test.ts`

- [ ] **Step 1: Write failing tests in `__tests__/utils/programDay.test.ts`**

```typescript
import {
  computeTodayDayKey,
  computeTodayDay,
  makeDayKey,
} from '@/src/utils/programDay';
import type { Program } from '@/src/models';

const PROGRAM: Program = {
  id: 'p1',
  coachId: 'c1',
  name: 'Test Program',
  durationWeeks: 4,
  createdAt: new Date(),
  updatedAt: new Date(),
  weeks: [
    {
      weekNumber: 1,
      days: [
        { dayNumber: 1, label: 'Push', exercises: [] },
        { dayNumber: 3, label: 'Pull', exercises: [] },
        { dayNumber: 5, label: 'Legs', exercises: [] },
      ],
    },
    {
      weekNumber: 2,
      days: [
        { dayNumber: 1, label: 'Push 2', exercises: [] },
      ],
    },
  ],
};

describe('makeDayKey', () => {
  it('formats week and day numbers into a key', () => {
    expect(makeDayKey(1, 1)).toBe('w1d1');
    expect(makeDayKey(3, 5)).toBe('w3d5');
  });
});

describe('computeTodayDayKey', () => {
  it('returns w1d1 key on the start date (elapsed = 0)', () => {
    const startDate = new Date('2026-04-21T00:00:00Z'); // Monday
    const today = new Date('2026-04-21T12:00:00Z');
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toEqual({ weekNumber: 1, dayNumber: 1, dayKey: 'w1d1' });
  });

  it('returns null dayNumber on a rest day (no matching day)', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-22T12:00:00Z'); // elapsed = 1, dayOfWeek slot = 2 (no day)
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toBeNull();
  });

  it('advances to week 2 after 7 elapsed days', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-28T12:00:00Z'); // elapsed = 7
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toEqual({ weekNumber: 2, dayNumber: 1, dayKey: 'w2d1' });
  });

  it('returns null when elapsed days exceed program duration', () => {
    const startDate = new Date('2026-04-01T00:00:00Z');
    const today = new Date('2026-05-10T12:00:00Z'); // >4 weeks
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toBeNull();
  });
});

describe('computeTodayDay', () => {
  it('returns the matching ProgramDay when a session exists today', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-21T12:00:00Z');
    const day = computeTodayDay(startDate, PROGRAM, today);
    expect(day?.label).toBe('Push');
  });

  it('returns null on a rest day', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-22T12:00:00Z');
    const day = computeTodayDay(startDate, PROGRAM, today);
    expect(day).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
npx jest __tests__/utils/programDay.test.ts --no-coverage 2>&1 | tail -5
```

Expected: `Cannot find module '@/src/utils/programDay'`

- [ ] **Step 3: Create `src/utils/programDay.ts`**

```typescript
import type { Program, ProgramDay } from '../models';

export function makeDayKey(weekNumber: number, dayNumber: number): string {
  return `w${weekNumber}d${dayNumber}`;
}

interface DayResult {
  weekNumber: number;
  dayNumber: number;
  dayKey: string;
}

/**
 * Given a program start date and a reference "today", returns the week number,
 * day number, and day key for today's session — or null if it's a rest day or
 * the program has ended.
 */
export function computeTodayDayKey(
  startDate: Date,
  program: Program,
  today: Date = new Date()
): DayResult | null {
  const startMs = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate()
  ).getTime();
  const todayMs = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  ).getTime();

  const elapsedDays = Math.floor((todayMs - startMs) / 86400000);
  if (elapsedDays < 0) return null;

  const weekIndex = Math.floor(elapsedDays / 7);
  if (weekIndex >= program.durationWeeks) return null;

  const weekNumber = weekIndex + 1;
  const daySlot = (elapsedDays % 7) + 1; // 1-based slot within the week

  const week = program.weeks.find((w) => w.weekNumber === weekNumber);
  if (!week) return null;

  const day = week.days.find((d) => d.dayNumber === daySlot);
  if (!day) return null;

  return { weekNumber, dayNumber: day.dayNumber, dayKey: makeDayKey(weekNumber, day.dayNumber) };
}

/**
 * Returns the ProgramDay for today, or null if rest day / program ended.
 */
export function computeTodayDay(
  startDate: Date,
  program: Program,
  today: Date = new Date()
): ProgramDay | null {
  const result = computeTodayDayKey(startDate, today, today);
  if (!result) return null;
  // Re-derive from the program using weekNumber + dayNumber
  const week = program.weeks.find((w) => w.weekNumber === result.weekNumber);
  return week?.days.find((d) => d.dayNumber === result.dayNumber) ?? null;
}
```

Wait — `computeTodayDay` has a bug in the code above (passes `today` instead of `startDate`). Fix it:

```typescript
export function computeTodayDay(
  startDate: Date,
  program: Program,
  today: Date = new Date()
): ProgramDay | null {
  const result = computeTodayDayKey(startDate, program, today);
  if (!result) return null;
  const week = program.weeks.find((w) => w.weekNumber === result.weekNumber);
  return week?.days.find((d) => d.dayNumber === result.dayNumber) ?? null;
}
```

- [ ] **Step 4: Run tests — confirm they pass**

```bash
npx jest __tests__/utils/programDay.test.ts --no-coverage 2>&1 | tail -5
```

Expected: `5 passed, 5 total`

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add src/utils/programDay.ts __tests__/utils/programDay.test.ts
git commit -m "feat(programs): add programDay utility with tests for day-key computation"
```

---

### Task 4: `usePrograms` hook

**Files:**
- Create: `src/hooks/usePrograms.ts`

- [ ] **Step 1: Create `src/hooks/usePrograms.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  getDocs,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { Program, ProgramAssignment } from '../models';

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

export function usePrograms(coachId: string) {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [assignments, setAssignments] = useState<ProgramAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();

    const unsubPrograms = onSnapshot(
      query(collection(db, 'programs'), where('coachId', '==', coachId)),
      (snap) => {
        const all = snap.docs.map((d) => fromFirestore<Program>(d));
        all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setPrograms(all);
        setLoading(false);
      },
      (err) => { console.error('usePrograms programs error:', err); setLoading(false); }
    );

    const unsubAssignments = onSnapshot(
      query(collection(db, 'programAssignments'), where('coachId', '==', coachId)),
      (snap) => {
        setAssignments(snap.docs.map((d) => fromFirestore<ProgramAssignment>(d)));
      },
      (err) => { console.error('usePrograms assignments error:', err); }
    );

    return () => { unsubPrograms(); unsubAssignments(); };
  }, [coachId]);

  const createProgram = useCallback(async (name: string, durationWeeks: number): Promise<string> => {
    const db = getDb();
    const ref = await addDoc(collection(db, 'programs'), {
      coachId,
      name,
      durationWeeks,
      weeks: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }, [coachId]);

  const updateProgram = useCallback(async (programId: string, updates: Partial<Omit<Program, 'id' | 'coachId' | 'createdAt'>>): Promise<void> => {
    const db = getDb();
    await updateDoc(doc(db, 'programs', programId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const deleteProgram = useCallback(async (programId: string): Promise<void> => {
    const db = getDb();
    await deleteDoc(doc(db, 'programs', programId));
  }, []);

  const assignProgram = useCallback(async (
    programId: string,
    clientId: string,
    startDate: Date
  ): Promise<void> => {
    const db = getDb();
    // Cancel any existing active assignment for this client
    const existing = await getDocs(
      query(
        collection(db, 'programAssignments'),
        where('clientId', '==', clientId),
        where('status', '==', 'active')
      )
    );
    await Promise.all(
      existing.docs.map((d) => updateDoc(d.ref, { status: 'cancelled' }))
    );
    await addDoc(collection(db, 'programAssignments'), {
      programId,
      coachId,
      clientId,
      startDate,
      status: 'active',
      completedDays: [],
      createdAt: serverTimestamp(),
    });
  }, [coachId]);

  const getAssignment = useCallback((clientId: string): ProgramAssignment | undefined => {
    return assignments.find(
      (a) => a.clientId === clientId && a.status === 'active'
    );
  }, [assignments]);

  const assignmentCountForProgram = useCallback((programId: string): number => {
    return assignments.filter((a) => a.programId === programId && a.status === 'active').length;
  }, [assignments]);

  return {
    programs,
    loading,
    createProgram,
    updateProgram,
    deleteProgram,
    assignProgram,
    getAssignment,
    assignmentCountForProgram,
  };
}
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/usePrograms.ts
git commit -m "feat(programs): add usePrograms hook with CRUD and assign"
```

---

### Task 5: `useTodayWorkout` hook

**Files:**
- Create: `src/hooks/useTodayWorkout.ts`

- [ ] **Step 1: Create `src/hooks/useTodayWorkout.ts`**

```typescript
import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDoc,
  doc,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { Program, ProgramAssignment, ProgramDay } from '../models';
import { computeTodayDayKey, computeTodayDay, makeDayKey } from '../utils/programDay';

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

export interface TodayWorkout {
  assignment: ProgramAssignment;
  program: Program;
  todayDayKey: string | null;
  todayDay: ProgramDay | null;
  isRestDay: boolean;
  weekNumber: number;
  loading: boolean;
}

const LOADING_STATE: TodayWorkout = {
  assignment: null as unknown as ProgramAssignment,
  program: null as unknown as Program,
  todayDayKey: null,
  todayDay: null,
  isRestDay: false,
  weekNumber: 1,
  loading: true,
};

export function useTodayWorkout(athleteId: string): TodayWorkout {
  const [state, setState] = useState<TodayWorkout>(LOADING_STATE);

  useEffect(() => {
    if (!athleteId) {
      setState({ ...LOADING_STATE, loading: false });
      return;
    }
    const db = getDb();

    const unsubscribe = onSnapshot(
      query(
        collection(db, 'programAssignments'),
        where('clientId', '==', athleteId),
        where('status', '==', 'active')
      ),
      async (snap) => {
        if (snap.empty) {
          setState({ ...LOADING_STATE, loading: false });
          return;
        }
        const assignment = fromFirestore<ProgramAssignment>(snap.docs[0]);

        // Fetch the program template
        const programSnap = await getDoc(doc(db, 'programs', assignment.programId));
        if (!programSnap.exists()) {
          setState({ ...LOADING_STATE, loading: false });
          return;
        }
        const program = fromFirestore<Program>(programSnap);

        const startDate = assignment.startDate instanceof Date
          ? assignment.startDate
          : new Date(assignment.startDate as unknown as string);

        const today = new Date();
        const result = computeTodayDayKey(startDate, program, today);

        // Check if program has ended
        const elapsedDays = Math.floor(
          (today.setHours(0,0,0,0), today.getTime() - new Date(startDate).setHours(0,0,0,0)) / 86400000
        );
        const programEnded = elapsedDays >= program.durationWeeks * 7;

        if (programEnded) {
          // Mark assignment complete if not already
          setState({ ...LOADING_STATE, loading: false });
          return;
        }

        const todayDay = result ? computeTodayDay(startDate, program, new Date()) : null;
        const weekNumber = result?.weekNumber ?? 1;
        const todayDayKey = result ? makeDayKey(result.weekNumber, result.dayNumber) : null;
        const isRestDay = !result && !programEnded;

        setState({
          assignment,
          program,
          todayDayKey,
          todayDay,
          isRestDay,
          weekNumber,
          loading: false,
        });
      },
      (err) => {
        console.error('useTodayWorkout error:', err);
        setState({ ...LOADING_STATE, loading: false });
      }
    );

    return unsubscribe;
  }, [athleteId]);

  return state;
}
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 3: Run full test suite to make sure nothing broke**

```bash
npx jest --passWithNoTests 2>&1 | tail -5
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useTodayWorkout.ts
git commit -m "feat(programs): add useTodayWorkout hook"
```

---

### Task 6: Clients layout + program library screen

**Files:**
- Modify: `app/(tabs)/clients/_layout.tsx`
- Create: `app/(tabs)/clients/programs/index.tsx`

- [ ] **Step 1: Update `app/(tabs)/clients/_layout.tsx`**

Add four new `Stack.Screen` entries after the `[id]/new-session` screen:

```typescript
<Stack.Screen name="programs/index" options={{ title: 'Programs', headerBackTitle: 'Clients' }} />
<Stack.Screen name="programs/new" options={{ title: 'New Program', headerBackTitle: 'Programs' }} />
<Stack.Screen name="programs/[id]" options={{ title: 'Program', headerBackTitle: 'Programs' }} />
<Stack.Screen name="programs/[id]/day" options={{ title: 'Edit Day', headerBackTitle: 'Program' }} />
```

- [ ] **Step 2: Create `app/(tabs)/clients/programs/index.tsx`**

```typescript
import React from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Program } from '@/src/models';

export default function ProgramsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { programs, loading, assignmentCountForProgram } = usePrograms(user?.id ?? '');

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  function renderProgram({ item }: { item: Program }) {
    const count = assignmentCountForProgram(item.id);
    return (
      <TouchableOpacity
        style={[styles.card, SHADOWS.sm]}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onPress={() => router.push(`/(tabs)/clients/programs/${item.id}` as any)}
        activeOpacity={0.8}
      >
        <View style={styles.cardIcon}>
          <Ionicons name="calendar" size={22} color={COLORS.primary} />
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <Text style={styles.cardSub}>
            {item.durationWeeks} week{item.durationWeeks !== 1 ? 's' : ''}
            {count > 0 ? ` · ${count} active client${count !== 1 ? 's' : ''}` : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <View style={styles.header}>
        <Text style={styles.heading}>Programs</Text>
        <TouchableOpacity
          style={styles.addButton}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/clients/programs/new' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={programs}
        keyExtractor={(item) => item.id}
        renderItem={renderProgram}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={48} color={COLORS.textLight} />
            <Text style={styles.emptyTitle}>No programs yet</Text>
            <Text style={styles.emptySub}>Tap + to build your first training program.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, marginBottom: 16,
  },
  heading: { fontSize: 26, fontWeight: '800', color: COLORS.text },
  addButton: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center',
  },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  cardIcon: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: COLORS.primary + '18', alignItems: 'center', justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  cardSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', paddingHorizontal: 32 },
});
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add "app/(tabs)/clients/_layout.tsx" "app/(tabs)/clients/programs/index.tsx"
git commit -m "feat(programs): add programs library screen and register routes"
```

---

### Task 7: Create program form

**Files:**
- Create: `app/(tabs)/clients/programs/new.tsx`

- [ ] **Step 1: Create `app/(tabs)/clients/programs/new.tsx`**

```typescript
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const WEEK_OPTIONS = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24];

export default function NewProgramScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { createProgram } = usePrograms(user?.id ?? '');
  const [name, setName] = useState('');
  const [durationWeeks, setDurationWeeks] = useState(8);
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter a program name.');
      return;
    }
    setSaving(true);
    try {
      const programId = await createProgram(name.trim(), durationWeeks);
      // Navigate to the program editor
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      router.replace(`/(tabs)/clients/programs/${programId}` as any);
    } catch {
      Alert.alert('Error', 'Failed to create program. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.heading}>New Program</Text>
      <Text style={styles.sub}>Give it a name and set the duration.</Text>

      <Text style={styles.label}>Program Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. 8-Week Beginner Strength"
        placeholderTextColor={COLORS.textLight}
        returnKeyType="done"
      />

      <Text style={styles.label}>Duration</Text>
      <View style={styles.weekGrid}>
        {WEEK_OPTIONS.map((w) => (
          <TouchableOpacity
            key={w}
            style={[styles.weekChip, durationWeeks === w && styles.weekChipSelected]}
            onPress={() => setDurationWeeks(w)}
          >
            <Text style={[styles.weekChipText, durationWeeks === w && styles.weekChipTextSelected]}>
              {w}w
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.createButton, SHADOWS.md, (!name.trim() || saving) && styles.disabled]}
        onPress={handleCreate}
        disabled={!name.trim() || saving}
        activeOpacity={0.8}
      >
        {saving
          ? <ActivityIndicator color="#fff" />
          : <>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.createButtonText}>Create Program</Text>
            </>
        }
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: 20 },
  heading: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  sub: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 28 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    fontSize: 16, color: COLORS.text, marginBottom: 24,
  },
  weekGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 40 },
  weekChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border,
  },
  weekChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  weekChipText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  weekChipTextSelected: { color: '#fff' },
  createButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.primary, borderRadius: 14,
    paddingVertical: 16,
  },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/clients/programs/new.tsx"
git commit -m "feat(programs): add create program form"
```

---

### Task 8: Program detail / editor screen

**Files:**
- Create: `app/(tabs)/clients/programs/[id].tsx`

- [ ] **Step 1: Create `app/(tabs)/clients/programs/[id].tsx`**

```typescript
import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { useClients } from '@/src/hooks/useClients';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { ProgramWeek } from '@/src/models';

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { programs, updateProgram, assignProgram } = usePrograms(user?.id ?? '');
  const { clients } = useClients();
  const [showAssign, setShowAssign] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const program = programs.find((p) => p.id === id);

  if (!program) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const activeClients = clients.filter((c) => c.status === 'active' && c.userId);

  async function handleAddWeek() {
    if (program.weeks.length >= program.durationWeeks) {
      Alert.alert('Max weeks reached', `This program is ${program.durationWeeks} weeks long.`);
      return;
    }
    const nextWeekNum = program.weeks.length + 1;
    const newWeeks: ProgramWeek[] = [
      ...program.weeks,
      { weekNumber: nextWeekNum, days: [] },
    ];
    await updateProgram(program.id, { weeks: newWeeks });
  }

  async function handleAddDay(weekNumber: number) {
    const weekIdx = program.weeks.findIndex((w) => w.weekNumber === weekNumber);
    if (weekIdx === -1) return;
    const week = program.weeks[weekIdx];
    const existingDayNumbers = week.days.map((d) => d.dayNumber);
    // Find next available slot (1–7)
    const nextDay = [1,2,3,4,5,6,7].find((n) => !existingDayNumbers.includes(n));
    if (!nextDay) { Alert.alert('Week full', 'All 7 days are already scheduled.'); return; }
    const newWeeks = program.weeks.map((w) =>
      w.weekNumber === weekNumber
        ? { ...w, days: [...w.days, { dayNumber: nextDay, label: `Day ${nextDay}`, exercises: [] }] }
        : w
    );
    await updateProgram(program.id, { weeks: newWeeks });
  }

  const handleAssign = useCallback(async (clientId: string) => {
    setAssigning(true);
    try {
      await assignProgram(program.id, clientId, new Date());
      setShowAssign(false);
      Alert.alert('Assigned!', 'Program starts today for this client.');
    } catch {
      Alert.alert('Error', 'Failed to assign program.');
    } finally {
      setAssigning(false);
    }
  }, [program.id, assignProgram]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerText}>
          <Text style={styles.heading} numberOfLines={1}>{program.name}</Text>
          <Text style={styles.headingSub}>{program.durationWeeks} weeks · {program.weeks.length} built</Text>
        </View>
        <TouchableOpacity
          style={[styles.assignBtn, SHADOWS.sm]}
          onPress={() => setShowAssign(true)}
        >
          <Ionicons name="person-add" size={16} color={COLORS.primary} />
          <Text style={styles.assignBtnText}>Assign</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {program.weeks.map((week) => (
          <View key={week.weekNumber} style={styles.weekBlock}>
            <Text style={styles.weekLabel}>Week {week.weekNumber}</Text>
            {week.days
              .slice()
              .sort((a, b) => a.dayNumber - b.dayNumber)
              .map((day) => (
                <TouchableOpacity
                  key={day.dayNumber}
                  style={[styles.dayRow, SHADOWS.sm]}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  onPress={() => router.push({ pathname: `/(tabs)/clients/programs/${id}/day` as any, params: { weekNum: String(week.weekNumber), dayNum: String(day.dayNumber) } })}
                  activeOpacity={0.8}
                >
                  <View style={styles.dayNum}>
                    <Text style={styles.dayNumText}>D{day.dayNumber}</Text>
                  </View>
                  <View style={styles.dayInfo}>
                    <Text style={styles.dayLabel}>{day.label}</Text>
                    <Text style={styles.dayExCount}>{day.exercises.length} exercise{day.exercises.length !== 1 ? 's' : ''}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
                </TouchableOpacity>
              ))
            }
            <TouchableOpacity style={styles.addDayBtn} onPress={() => handleAddDay(week.weekNumber)}>
              <Ionicons name="add-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.addDayText}>Add Day</Text>
            </TouchableOpacity>
          </View>
        ))}

        {program.weeks.length < program.durationWeeks && (
          <TouchableOpacity style={[styles.addWeekBtn, SHADOWS.sm]} onPress={handleAddWeek}>
            <Ionicons name="add" size={20} color={COLORS.primary} />
            <Text style={styles.addWeekText}>Add Week {program.weeks.length + 1}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Assign modal */}
      <Modal visible={showAssign} transparent animationType="slide" onRequestClose={() => setShowAssign(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Assign to Client</Text>
            <Text style={styles.modalSub}>Program starts today.</Text>
            {assigning
              ? <ActivityIndicator style={{ marginTop: 24 }} color={COLORS.primary} />
              : (
                <FlatList
                  data={activeClients}
                  keyExtractor={(c) => c.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.clientRow}
                      onPress={() => item.userId && handleAssign(item.userId)}
                    >
                      <Text style={styles.clientName}>{item.name}</Text>
                      <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={<Text style={styles.modalSub}>No active connected clients.</Text>}
                />
              )
            }
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowAssign(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 12, backgroundColor: COLORS.surface,
  },
  headerText: { flex: 1, marginRight: 12 },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  headingSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  assignBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.primary + '15', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  assignBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  scroll: { padding: 16, gap: 16, paddingBottom: 60 },
  weekBlock: { gap: 8 },
  weekLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  dayRow: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  dayNum: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.primary + '18', alignItems: 'center', justifyContent: 'center',
  },
  dayNumText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  dayInfo: { flex: 1 },
  dayLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  dayExCount: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  addDayBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, alignSelf: 'flex-start' },
  addDayText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  addWeekBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.surface, borderRadius: 12,
    padding: 16, borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed',
  },
  addWeekText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '60%' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 16 },
  clientRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  clientName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  modalClose: { marginTop: 16, alignItems: 'center', paddingVertical: 12 },
  modalCloseText: { fontSize: 15, color: COLORS.textSecondary },
});
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/clients/programs/[id].tsx"
git commit -m "feat(programs): add program detail/editor screen"
```

---

### Task 9: Day editor screen

**Files:**
- Create: `app/(tabs)/clients/programs/[id]/day.tsx`

- [ ] **Step 1: Create `app/(tabs)/clients/programs/[id]/day.tsx`**

```typescript
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { ProgramExercise } from '@/src/models';

type EditableExercise = {
  name: string;
  sets: string;
  reps: string;
  weightKg: string;
};

function toEditable(ex: ProgramExercise): EditableExercise {
  return { name: ex.name, sets: String(ex.sets), reps: String(ex.reps), weightKg: String(ex.weightKg) };
}

const EMPTY_EX: EditableExercise = { name: '', sets: '3', reps: '10', weightKg: '0' };

export default function DayEditorScreen() {
  const { id, weekNum, dayNum } = useLocalSearchParams<{ id: string; weekNum: string; dayNum: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { programs, updateProgram } = usePrograms(user?.id ?? '');
  const [exercises, setExercises] = useState<EditableExercise[]>([{ ...EMPTY_EX }]);
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const program = programs.find((p) => p.id === id);
  const wNum = Number(weekNum);
  const dNum = Number(dayNum);

  // Initialize from existing program data
  useEffect(() => {
    if (program && !initialized) {
      const week = program.weeks.find((w) => w.weekNumber === wNum);
      const day = week?.days.find((d) => d.dayNumber === dNum);
      if (day) {
        setLabel(day.label);
        setExercises(day.exercises.length > 0 ? day.exercises.map(toEditable) : [{ ...EMPTY_EX }]);
      }
      setInitialized(true);
    }
  }, [program, initialized, wNum, dNum]);

  async function handleSave() {
    if (!program) return;
    const parsed: ProgramExercise[] = exercises
      .filter((e) => e.name.trim())
      .map((e) => ({
        name: e.name.trim(),
        sets: Math.max(1, parseInt(e.sets) || 1),
        reps: Math.max(1, parseInt(e.reps) || 1),
        weightKg: parseFloat(e.weightKg) || 0,
      }));

    setSaving(true);
    try {
      const newWeeks = program.weeks.map((w) =>
        w.weekNumber === wNum
          ? {
              ...w,
              days: w.days.map((d) =>
                d.dayNumber === dNum
                  ? { ...d, label: label.trim() || `Day ${dNum}`, exercises: parsed }
                  : d
              ),
            }
          : w
      );
      await updateProgram(program.id, { weeks: newWeeks });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function updateExercise(idx: number, field: keyof EditableExercise, value: string) {
    setExercises((prev) => prev.map((e, i) => i === idx ? { ...e, [field]: value } : e));
  }

  function addExercise() {
    setExercises((prev) => [...prev, { ...EMPTY_EX }]);
  }

  function removeExercise(idx: number) {
    if (exercises.length === 1) return;
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  }

  if (!program) {
    return <View style={styles.centered}><ActivityIndicator color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.sectionLabel}>Day Label</Text>
        <TextInput
          style={styles.labelInput}
          value={label}
          onChangeText={setLabel}
          placeholder={`Day ${dNum}`}
          placeholderTextColor={COLORS.textLight}
        />

        <Text style={styles.sectionLabel}>Exercises</Text>
        {exercises.map((ex, idx) => (
          <View key={idx} style={[styles.exCard, SHADOWS.sm]}>
            <View style={styles.exHeader}>
              <Text style={styles.exNum}>#{idx + 1}</Text>
              {exercises.length > 1 && (
                <TouchableOpacity onPress={() => removeExercise(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.error ?? '#EF4444'} />
                </TouchableOpacity>
              )}
            </View>
            <TextInput
              style={styles.nameInput}
              value={ex.name}
              onChangeText={(v) => updateExercise(idx, 'name', v)}
              placeholder="Exercise name (e.g. Bench Press)"
              placeholderTextColor={COLORS.textLight}
            />
            <View style={styles.metaRow}>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Sets</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.sets}
                  onChangeText={(v) => updateExercise(idx, 'sets', v)}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Reps</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.reps}
                  onChangeText={(v) => updateExercise(idx, 'reps', v)}
                  keyboardType="number-pad"
                  maxLength={3}
                />
              </View>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Weight (kg)</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.weightKg}
                  onChangeText={(v) => updateExercise(idx, 'weightKg', v)}
                  keyboardType="decimal-pad"
                  maxLength={6}
                />
              </View>
            </View>
          </View>
        ))}

        <TouchableOpacity style={styles.addExBtn} onPress={addExercise}>
          <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
          <Text style={styles.addExText}>Add Exercise</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, SHADOWS.md, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>Save Day</Text>
          }
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 120, gap: 12 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  labelInput: { backgroundColor: COLORS.surface, borderRadius: 10, padding: 12, fontSize: 15, color: COLORS.text, marginBottom: 8 },
  exCard: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, gap: 10 },
  exHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exNum: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  nameInput: { backgroundColor: COLORS.background, borderRadius: 8, padding: 10, fontSize: 14, color: COLORS.text },
  metaRow: { flexDirection: 'row', gap: 10 },
  metaField: { flex: 1 },
  metaLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  metaInput: { backgroundColor: COLORS.background, borderRadius: 8, padding: 8, fontSize: 14, color: COLORS.text, textAlign: 'center' },
  addExBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', padding: 8 },
  addExText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  footer: { padding: 16, paddingBottom: 32, backgroundColor: COLORS.background },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 14, padding: 16, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 3: Commit**

```bash
git add "app/(tabs)/clients/programs/[id]/day.tsx"
git commit -m "feat(programs): add day editor screen"
```

---

### Task 10: Client profile — Active Program section

**Files:**
- Modify: `app/(tabs)/clients/[id].tsx`

- [ ] **Step 1: Add imports to `app/(tabs)/clients/[id].tsx`**

After the existing imports, add:

```typescript
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
```

- [ ] **Step 2: Add hook calls in the component body**

After the existing `const { sessions, loading: sessionsLoading } = useSessions(id);` line, add:

```typescript
const { user } = useAuth();
const { programs, getAssignment, assignProgram } = usePrograms(user?.id ?? '');
const activeAssignment = getAssignment(id ?? '');
const activeProgram = activeAssignment
  ? programs.find((p) => p.id === activeAssignment.programId)
  : null;

const totalProgramDays = activeProgram?.weeks.reduce(
  (acc, w) => acc + w.days.length, 0
) ?? 0;
const completedPercent = totalProgramDays > 0
  ? Math.round((activeAssignment?.completedDays.length ?? 0) / totalProgramDays * 100)
  : 0;

// Current week in the program
const elapsedWeeks = activeAssignment
  ? Math.floor((Date.now() - new Date(activeAssignment.startDate).getTime()) / (7 * 86400000)) + 1
  : 0;
```

- [ ] **Step 3: Add "Active Program" section JSX**

Inside the `<ScrollView>`, after the stats row and before the action buttons section, add:

```typescript
{/* Active Program */}
<View style={styles.section}>
  <Text style={styles.sectionTitle}>Active Program</Text>
  {activeProgram && activeAssignment ? (
    <View style={[styles.programCard, SHADOWS.sm]}>
      <View style={styles.programCardHeader}>
        <Ionicons name="calendar" size={20} color={COLORS.primary} />
        <View style={styles.programCardInfo}>
          <Text style={styles.programName}>{activeProgram.name}</Text>
          <Text style={styles.programMeta}>
            Week {Math.min(elapsedWeeks, activeProgram.durationWeeks)} of {activeProgram.durationWeeks}
          </Text>
        </View>
        <TouchableOpacity
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push(`/(tabs)/clients/programs/${activeProgram.id}` as any)}
        >
          <Text style={styles.viewLink}>View</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${completedPercent}%` }]} />
      </View>
      <Text style={styles.progressLabel}>{completedPercent}% complete · {activeAssignment.completedDays.length}/{totalProgramDays} days</Text>
    </View>
  ) : (
    <TouchableOpacity
      style={[styles.assignProgramBtn, SHADOWS.sm]}
      onPress={() => router.push('/(tabs)/clients/programs/index' as any)}
    >
      <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
      <Text style={styles.assignProgramText}>Assign a Program</Text>
    </TouchableOpacity>
  )}
</View>
```

- [ ] **Step 4: Add the new styles**

In `StyleSheet.create`, after the last existing style, add:

```typescript
section: { paddingHorizontal: 16, marginBottom: 20 },
sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
programCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, gap: 10 },
programCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
programCardInfo: { flex: 1 },
programName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
programMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
viewLink: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
progressBarBg: { height: 6, backgroundColor: COLORS.border, borderRadius: 3 },
progressBarFill: { height: 6, backgroundColor: COLORS.primary, borderRadius: 3 },
progressLabel: { fontSize: 11, color: COLORS.textSecondary },
assignProgramBtn: {
  flexDirection: 'row', alignItems: 'center', gap: 8,
  backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
  borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed',
},
assignProgramText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
```

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add "app/(tabs)/clients/[id].tsx"
git commit -m "feat(programs): add Active Program section to client profile"
```

---

### Task 11: Athlete home screen — TodayWorkoutCard

**Files:**
- Modify: `app/(tabs)/athlete-home.tsx`

- [ ] **Step 1: Add import for `useTodayWorkout`**

After the existing imports in `athlete-home.tsx`, add:

```typescript
import { useTodayWorkout } from '@/src/hooks/useTodayWorkout';
```

- [ ] **Step 2: Add hook call in the component body**

After the existing `const { logs: nutritionLogs } = useNutrition(...)` line, add:

```typescript
const { todayDay, isRestDay, weekNumber, assignment, program, loading: programLoading } = useTodayWorkout(user?.id ?? '');
const showProgramCard = !programLoading && (!!todayDay || isRestDay);
```

- [ ] **Step 3: Add `TodayWorkoutCard` JSX**

Inside the `<ScrollView>`, immediately after the `{/* CTA banner */}` block and before `{/* Today's Summary */}`, add:

```typescript
{/* Today's Workout Program Card */}
{showProgramCard && (
  <View style={styles.programCard}>
    {isRestDay ? (
      <View style={styles.programCardInner}>
        <Text style={styles.programCardTitle}>🛌 Rest Day</Text>
        <Text style={styles.programCardSub}>
          Week {weekNumber} of {program?.durationWeeks} · Recovery day
        </Text>
      </View>
    ) : todayDay ? (
      <View style={styles.programCardInner}>
        <Text style={styles.programCardTitle}>💪 Today · Week {weekNumber} · {todayDay.label}</Text>
        <Text style={styles.programCardSub} numberOfLines={1}>
          {todayDay.exercises.slice(0, 3).map((e) => e.name).join(' · ')}
          {todayDay.exercises.length > 3 ? ` +${todayDay.exercises.length - 3} more` : ''}
        </Text>
        <TouchableOpacity
          style={styles.startWorkoutBtn}
          onPress={() => {
            if (!assignment || !program) return;
            const weekIdx = program.weeks.findIndex((w) =>
              w.days.some((d) => d.dayNumber === todayDay.dayNumber && w.weekNumber === weekNumber)
            );
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            router.push({
              pathname: '/(tabs)/workout/log' as any,
              params: {
                prefill: 'true',
                programId: assignment.programId,
                assignmentId: assignment.id,
                weekNum: String(weekNumber),
                dayNum: String(todayDay.dayNumber),
              },
            });
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="play-circle" size={18} color="#fff" />
          <Text style={styles.startWorkoutText}>Start Workout</Text>
        </TouchableOpacity>
      </View>
    ) : null}
  </View>
)}
```

- [ ] **Step 4: Add new styles**

In `StyleSheet.create`, after the last existing style, add:

```typescript
programCard: {
  backgroundColor: COLORS.primary,
  marginHorizontal: 16,
  marginBottom: 16,
  borderRadius: 16,
  overflow: 'hidden',
},
programCardInner: { padding: 16, gap: 6 },
programCardTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
programCardSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)' },
startWorkoutBtn: {
  flexDirection: 'row', alignItems: 'center', gap: 6,
  backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20,
  paddingHorizontal: 16, paddingVertical: 8, alignSelf: 'flex-start', marginTop: 4,
},
startWorkoutText: { color: '#fff', fontSize: 13, fontWeight: '700' },
```

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add "app/(tabs)/athlete-home.tsx"
git commit -m "feat(programs): add TodayWorkoutCard to athlete home screen"
```

---

### Task 12: Workout index — program progress banner

**Files:**
- Modify: `app/(tabs)/workout/index.tsx`

- [ ] **Step 1: Add import for `useTodayWorkout`**

After the existing `import { useHealthData }` line, add:

```typescript
import { useTodayWorkout } from '@/src/hooks/useTodayWorkout';
```

- [ ] **Step 2: Add hook call in the component body**

After the existing `const showHealthBanner = ...` line, add:

```typescript
const { assignment: programAssignment, program: activeProgram, loading: programLoading } = useTodayWorkout(user?.id ?? '');
const showProgramBanner = !programLoading && programAssignment?.status === 'active' && !!activeProgram;

const totalDays = activeProgram?.weeks.reduce((acc, w) => acc + w.days.length, 0) ?? 0;
const completedDays = programAssignment?.completedDays.length ?? 0;
const progressPercent = totalDays > 0 ? Math.round(completedDays / totalDays * 100) : 0;
const currentWeek = programAssignment
  ? Math.min(
      Math.floor((Date.now() - new Date(programAssignment.startDate).getTime()) / (7 * 86400000)) + 1,
      activeProgram?.durationWeeks ?? 1
    )
  : 1;
```

- [ ] **Step 3: Add program progress banner JSX**

After the existing `{showHealthBanner && (...)}` block, add:

```typescript
{showProgramBanner && activeProgram && (
  <View style={styles.programBanner}>
    <Text style={styles.programBannerText}>
      {activeProgram.name} · Week {currentWeek} of {activeProgram.durationWeeks}
    </Text>
    <View style={styles.programProgressRow}>
      <View style={styles.programProgressBg}>
        <View style={[styles.programProgressFill, { width: `${progressPercent}%` }]} />
      </View>
      <Text style={styles.programProgressPct}>{progressPercent}%</Text>
    </View>
  </View>
)}
```

- [ ] **Step 4: Add new styles**

In `StyleSheet.create`, after the `healthStatLabel` style, add:

```typescript
programBanner: {
  backgroundColor: COLORS.surface,
  marginHorizontal: 16,
  marginTop: 8,
  borderRadius: 12,
  paddingVertical: 10,
  paddingHorizontal: 14,
  ...SHADOWS.sm,
},
programBannerText: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
programProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
programProgressBg: { flex: 1, height: 5, backgroundColor: COLORS.border, borderRadius: 3 },
programProgressFill: { height: 5, backgroundColor: COLORS.primary, borderRadius: 3 },
programProgressPct: { fontSize: 11, fontWeight: '700', color: COLORS.primary, width: 30, textAlign: 'right' },
```

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add "app/(tabs)/workout/index.tsx"
git commit -m "feat(programs): add program progress banner to workout index"
```

---

### Task 13: Workout log — prefill from program + mark complete

**Files:**
- Modify: `app/(tabs)/workout/log.tsx`

- [ ] **Step 1: Add imports to `log.tsx`**

After the existing imports, add:

```typescript
import { useLocalSearchParams } from 'expo-router';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { makeDayKey } from '@/src/utils/programDay';
```

- [ ] **Step 2: Add param reading + prefill initialization**

At the top of the `WorkoutLogScreen` component function, before the existing `const { logWorkout } = useWorkouts(...)` line, add:

```typescript
const {
  prefill,
  programId,
  assignmentId,
  weekNum,
  dayNum,
} = useLocalSearchParams<{
  prefill?: string;
  programId?: string;
  assignmentId?: string;
  weekNum?: string;
  dayNum?: string;
}>();
const isPrefill = prefill === 'true';
```

- [ ] **Step 3: Replace the initial `exercises` state with a prefill-aware version**

Replace:

```typescript
const [exercises, setExercises] = useState<EditableExercise[]>([
  { name: '', sets: [{ ...DEFAULT_SET }] },
]);
```

With:

```typescript
function buildPrefillExercises(programExercises: { name: string; sets: number; reps: number; weightKg: number }[]): EditableExercise[] {
  return programExercises.map((ex) => ({
    name: ex.name,
    sets: Array.from({ length: ex.sets }, () => ({
      reps: String(ex.reps),
      weight: String(ex.weightKg),
      duration: '',
      completed: false,
    })),
  }));
}

// Fetch program day exercises for prefill
const [prefillLoaded, setPrefillLoaded] = useState(false);
const [exercises, setExercises] = useState<EditableExercise[]>([
  { name: '', sets: [{ ...DEFAULT_SET }] },
]);

// Load prefill data on mount
useEffect(() => {
  if (!isPrefill || prefillLoaded || !programId || !weekNum || !dayNum) return;
  const db = getDb();
  import('firebase/firestore').then(({ getDoc, doc: firestoreDoc }) => {
    getDoc(firestoreDoc(db, 'programs', programId)).then((snap) => {
      if (!snap.exists()) return;
      const program = snap.data();
      const wNum = Number(weekNum);
      const dNum = Number(dayNum);
      const week = program.weeks?.find((w: { weekNumber: number }) => w.weekNumber === wNum);
      const day = week?.days?.find((d: { dayNumber: number }) => d.dayNumber === dNum);
      if (day?.exercises?.length) {
        setExercises(buildPrefillExercises(day.exercises));
        setTitle(day.label ?? title);
      }
      setPrefillLoaded(true);
    }).catch(console.error);
  });
}, [isPrefill, prefillLoaded, programId, weekNum, dayNum]);
```

Note: `useEffect` and the dynamic import require adding `useEffect` to the React import at the top of `log.tsx`:

```typescript
import React, { useState, useEffect } from 'react';
```

- [ ] **Step 4: Add `handleMarkComplete` function**

After the existing `handleSave` function, add:

```typescript
async function handleMarkComplete() {
  if (!assignmentId || !weekNum || !dayNum) return;
  setSaving(true);
  try {
    // First save the workout log
    const parsedExercises: Exercise[] = exercises
      .filter((ex) => ex.name.trim())
      .map((ex) => ({
        name: ex.name.trim(),
        sets: ex.sets
          .filter((s) => s.reps || s.weight || s.duration)
          .map((s) => ({
            reps: s.reps ? parseInt(s.reps) : undefined,
            weight: s.weight ? parseFloat(s.weight) : undefined,
            duration: s.duration ? parseInt(s.duration) : undefined,
            completed: s.completed,
          })),
      }));

    const db = getDb();

    await logWorkout({
      athleteId: user?.id ?? '',
      title: title.trim() || 'Workout',
      exercises: parsedExercises,
      notes,
      durationMinutes: parseInt(duration) || 0,
      date: new Date(),
      programDayRef: makeDayKey(Number(weekNum), Number(dayNum)),
    });

    // Mark the day complete on the assignment
    await updateDoc(doc(db, 'programAssignments', assignmentId), {
      completedDays: arrayUnion(makeDayKey(Number(weekNum), Number(dayNum))),
    });

    router.back();
  } catch (err) {
    console.error('handleMarkComplete error:', err);
    Alert.alert('Error', 'Failed to save. Please try again.');
  } finally {
    setSaving(false);
  }
}
```

- [ ] **Step 5: Add "Mark Program Day Complete" button in the JSX**

Find the existing save button (a `TouchableOpacity` with `onPress={handleSave}`). Replace the surrounding button section with:

```typescript
{isPrefill && assignmentId ? (
  <View style={styles.dualButtonRow}>
    <TouchableOpacity
      style={[styles.saveButtonSecondary, saving && styles.disabled]}
      onPress={handleSave}
      disabled={saving}
      activeOpacity={0.8}
    >
      <Text style={styles.saveButtonSecondaryText}>Save Only</Text>
    </TouchableOpacity>
    <TouchableOpacity
      style={[styles.saveButton, { flex: 1 }, saving && styles.disabled]}
      onPress={handleMarkComplete}
      disabled={saving}
      activeOpacity={0.8}
    >
      {saving
        ? <ActivityIndicator color="#fff" size="small" />
        : <Text style={styles.saveButtonText}>✓ Mark Complete</Text>
      }
    </TouchableOpacity>
  </View>
) : (
  <TouchableOpacity
    style={[styles.saveButton, saving && styles.disabled]}
    onPress={handleSave}
    disabled={saving}
    activeOpacity={0.8}
  >
    {saving
      ? <ActivityIndicator color="#fff" size="small" />
      : <Text style={styles.saveButtonText}>Save Workout</Text>
    }
  </TouchableOpacity>
)}
```

- [ ] **Step 6: Add new styles**

In `StyleSheet.create`, after the last existing style, add:

```typescript
dualButtonRow: { flexDirection: 'row', gap: 10 },
saveButtonSecondary: {
  paddingVertical: 16, paddingHorizontal: 20, borderRadius: 14,
  borderWidth: 1.5, borderColor: COLORS.primary, alignItems: 'center',
},
saveButtonSecondaryText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
disabled: { opacity: 0.5 },
```

- [ ] **Step 7: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "^functions/"
```

Expected: no output. Fix any type errors (e.g. ensure the `title` state variable is in scope for the useEffect — it should be since it's in the same component).

- [ ] **Step 8: Run full test suite**

```bash
npx jest --passWithNoTests 2>&1 | tail -8
```

Expected: all tests pass.

- [ ] **Step 9: Commit**

```bash
git add "app/(tabs)/workout/log.tsx"
git commit -m "feat(programs): add prefill from program and Mark Program Day Complete to log screen"
```

---

## Verification Checklist

- [ ] Coach navigates to Clients tab → sees "Programs" entry → taps → sees library
- [ ] Coach taps + → creates "8-Week Test" program with 8 weeks
- [ ] Coach opens the program → adds Week 1 → adds Day 1 → opens day editor → adds "Bench Press 3×8 @80kg" → saves
- [ ] Coach taps "Assign" → selects a connected client → program assigned
- [ ] Client's profile shows "Active Program" section with program name, week, and progress bar
- [ ] Athlete app: home screen shows "💪 Today · Week 1 · [day label]" card with exercises preview
- [ ] Athlete taps "Start Workout" → log screen opens pre-filled with Bench Press 3 sets
- [ ] Athlete taps "✓ Mark Complete" → workout saved, `completedDays` updated in Firestore
- [ ] Athlete taps "Save Only" → workout saved, `completedDays` NOT updated
- [ ] Workout tab shows program progress banner with correct week and percentage
- [ ] On a rest day: home card shows "🛌 Rest Day" instead of exercises
- [ ] `npx tsc --noEmit` clean
- [ ] `npx jest` all tests pass
