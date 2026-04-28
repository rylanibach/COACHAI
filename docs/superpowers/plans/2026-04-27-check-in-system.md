# Check-in System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Weekly athlete check-in form with coach dashboard and reply — athletes submit weight/sleep/energy/stress/notes, coaches see a rolling feed, receive push notifications, and can reply.

**Architecture:** A new top-level Firestore collection `checkIns/{checkInId}` stores one doc per athlete per week. Two new hooks (`useAthleteCheckIn`, `useCoachCheckIns`) subscribe to that collection. The athlete form lives in the existing workout stack; the coach detail screen lives in the clients stack. A Monday `onSchedule` Cloud Function sends weekly reminders and a `onDocumentCreated` trigger notifies coaches on submission.

**Tech Stack:** React Native (Expo Router v3), Firestore `onSnapshot`, Firebase Cloud Functions v2 (`onDocumentCreated`, `onSchedule`), Expo Push Notifications, TypeScript.

---

## File Map

| Action | File |
|--------|------|
| Modify | `src/models/index.ts` |
| Modify | `firestore.rules` |
| Create | `src/utils/weekStart.ts` |
| Create | `__tests__/utils/weekStart.test.ts` |
| Create | `src/hooks/useAthleteCheckIn.ts` |
| Create | `src/hooks/useCoachCheckIns.ts` |
| Modify | `app/(tabs)/workout/_layout.tsx` |
| Create | `app/(tabs)/workout/check-in.tsx` |
| Modify | `app/(tabs)/clients/_layout.tsx` |
| Create | `app/(tabs)/clients/check-in-detail.tsx` |
| Modify | `app/(tabs)/athlete-home.tsx` |
| Modify | `app/(tabs)/clients/index.tsx` |
| Modify | `app/(tabs)/clients/[id].tsx` |
| Modify | `src/hooks/usePushNotifications.ts` |
| Modify | `functions/src/index.ts` |

---

## Task 1: Data model — add CheckIn type and check_in notificationPref

**Files:**
- Modify: `src/models/index.ts`

- [ ] **Step 1: Add CheckIn types**

  Open `src/models/index.ts`. Add before the `WeightLog` interface (after the `User` interface closing brace at line ~54):

  ```typescript
  export type CheckInStatus = 'submitted' | 'reviewed';

  export interface CheckIn {
    id: string;
    athleteId: string;
    coachId: string;
    weekStart: Date;        // Monday midnight UTC
    submittedAt: Date;
    status: CheckInStatus;
    weightKg: number | null;
    sleepHours: number | null;
    energyLevel: number | null;  // 1–10
    stressLevel: number | null;  // 1–10
    notes: string;
    coachReply: string | null;
    coachRepliedAt: Date | null;
    createdAt: Date;
  }
  ```

- [ ] **Step 2: Add check_in to notificationPrefs**

  In `src/models/index.ts`, find the `notificationPrefs` block (lines ~29-37):

  ```typescript
  notificationPrefs?: {
    new_message?: boolean;
    appointment?: boolean;
    request?: boolean;
    workout_remind?: boolean;
    nutrition?: boolean;
    weekly_summary?: boolean;
    marketing?: boolean;
  };
  ```

  Add `check_in` before `marketing`:

  ```typescript
  notificationPrefs?: {
    new_message?: boolean;
    appointment?: boolean;
    request?: boolean;
    workout_remind?: boolean;
    nutrition?: boolean;
    weekly_summary?: boolean;
    check_in?: boolean;
    marketing?: boolean;
  };
  ```

- [ ] **Step 3: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 4: Commit**

  ```bash
  git add src/models/index.ts
  git commit -m "feat(check-in): add CheckIn model and check_in notificationPref"
  ```

---

## Task 2: Firestore rules for checkIns

**Files:**
- Modify: `firestore.rules`

- [ ] **Step 1: Add checkIns rules**

  Open `firestore.rules`. Before the final closing `}` of the `match /databases/{database}/documents` block, add:

  ```
    // ─── Check-ins ────────────────────────────────────────────────────────────
    match /checkIns/{checkInId} {
      allow read: if request.auth != null
        && (resource.data.athleteId == request.auth.uid
            || resource.data.coachId == request.auth.uid);
      allow create: if request.auth != null
        && request.auth.uid == request.resource.data.athleteId;
      allow update: if request.auth != null
        && (resource.data.athleteId == request.auth.uid
            || resource.data.coachId == request.auth.uid);
    }
  ```

- [ ] **Step 2: Commit**

  ```bash
  git add firestore.rules
  git commit -m "feat(check-in): add Firestore security rules for checkIns collection"
  ```

---

## Task 3: weekStart utility + tests

**Files:**
- Create: `src/utils/weekStart.ts`
- Create: `__tests__/utils/weekStart.test.ts`

- [ ] **Step 1: Write the failing tests**

  Create `__tests__/utils/weekStart.test.ts`:

  ```typescript
  import { getWeekStart } from '@/src/utils/weekStart';

  describe('getWeekStart', () => {
    it('returns Monday midnight UTC for a Monday input', () => {
      const monday = new Date('2026-04-27T12:00:00Z');
      expect(getWeekStart(monday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
    });

    it('returns the previous Monday for a Wednesday input', () => {
      const wednesday = new Date('2026-04-29T08:00:00Z');
      expect(getWeekStart(wednesday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
    });

    it('returns the previous Monday for a Sunday input', () => {
      const sunday = new Date('2026-05-03T18:00:00Z');
      expect(getWeekStart(sunday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
    });

    it('returns midnight UTC regardless of input time', () => {
      const saturday = new Date('2026-05-02T23:59:59Z');
      const result = getWeekStart(saturday);
      expect(result.getUTCHours()).toBe(0);
      expect(result.getUTCMinutes()).toBe(0);
      expect(result.getUTCSeconds()).toBe(0);
      expect(result.toISOString()).toBe('2026-04-27T00:00:00.000Z');
    });

    it('returns the same Monday for every day in a given week', () => {
      const expected = '2026-04-27T00:00:00.000Z';
      const days = [
        '2026-04-27T00:00:00Z', // Mon
        '2026-04-28T10:00:00Z', // Tue
        '2026-04-29T10:00:00Z', // Wed
        '2026-04-30T10:00:00Z', // Thu
        '2026-05-01T10:00:00Z', // Fri
        '2026-05-02T10:00:00Z', // Sat
        '2026-05-03T10:00:00Z', // Sun
      ];
      for (const d of days) {
        expect(getWeekStart(new Date(d)).toISOString()).toBe(expected);
      }
    });
  });
  ```

- [ ] **Step 2: Run tests to confirm they fail**

  Run: `npx jest __tests__/utils/weekStart.test.ts --no-coverage`
  Expected: FAIL — "Cannot find module '@/src/utils/weekStart'"

- [ ] **Step 3: Implement the utility**

  Create `src/utils/weekStart.ts`:

  ```typescript
  export function getWeekStart(date: Date = new Date()): Date {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day = d.getUTCDay(); // 0 = Sunday
    const diff = day === 0 ? -6 : 1 - day;
    d.setUTCDate(d.getUTCDate() + diff);
    return d;
  }
  ```

- [ ] **Step 4: Run tests to confirm they pass**

  Run: `npx jest __tests__/utils/weekStart.test.ts --no-coverage`
  Expected: PASS — 5 tests passing.

- [ ] **Step 5: Commit**

  ```bash
  git add src/utils/weekStart.ts __tests__/utils/weekStart.test.ts
  git commit -m "feat(check-in): add getWeekStart utility + tests"
  ```

---

## Task 4: useAthleteCheckIn hook

**Files:**
- Create: `src/hooks/useAthleteCheckIn.ts`

- [ ] **Step 1: Create the hook**

  Create `src/hooks/useAthleteCheckIn.ts`:

  ```typescript
  import { useState, useEffect, useCallback } from 'react';
  import {
    collection,
    query,
    where,
    orderBy,
    onSnapshot,
    addDoc,
    Timestamp,
    serverTimestamp,
  } from 'firebase/firestore';
  import { getDb } from '@/src/services/firebase';
  import { getWeekStart } from '@/src/utils/weekStart';
  import type { CheckIn } from '@/src/models';

  function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
    const data = snap.data();
    const converted: Record<string, unknown> = { id: snap.id };
    for (const [key, val] of Object.entries(data)) {
      converted[key] = val instanceof Timestamp ? val.toDate() : val;
    }
    return converted as T;
  }

  export interface SubmitCheckInFields {
    weightKg?: number;
    sleepHours?: number;
    energyLevel?: number;
    stressLevel?: number;
    notes?: string;
  }

  export interface AthleteCheckInState {
    checkIns: CheckIn[];
    thisWeekCheckIn: CheckIn | null;
    loading: boolean;
    submitCheckIn: (fields: SubmitCheckInFields, coachId: string) => Promise<void>;
  }

  export function useAthleteCheckIn(athleteId: string): AthleteCheckInState {
    const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      if (!athleteId) {
        setLoading(false);
        return;
      }
      const db = getDb();
      const q = query(
        collection(db, 'checkIns'),
        where('athleteId', '==', athleteId),
        orderBy('weekStart', 'desc')
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setCheckIns(snap.docs.map((d) => fromFirestore<CheckIn>(d)));
          setLoading(false);
        },
        (err) => {
          console.error('useAthleteCheckIn error:', err);
          setLoading(false);
        }
      );
      return unsub;
    }, [athleteId]);

    const thisWeekStart = getWeekStart().getTime();
    const thisWeekCheckIn =
      checkIns.find((c) => c.weekStart instanceof Date && c.weekStart.getTime() === thisWeekStart) ??
      null;

    const submitCheckIn = useCallback(
      async (fields: SubmitCheckInFields, coachId: string): Promise<void> => {
        if (!athleteId) throw new Error('No athlete ID');
        if (!coachId) throw new Error('No coach connected');
        const db = getDb();
        const weekStart = getWeekStart();
        await addDoc(collection(db, 'checkIns'), {
          athleteId,
          coachId,
          weekStart: Timestamp.fromDate(weekStart),
          submittedAt: serverTimestamp(),
          status: 'submitted',
          weightKg: fields.weightKg ?? null,
          sleepHours: fields.sleepHours ?? null,
          energyLevel: fields.energyLevel ?? null,
          stressLevel: fields.stressLevel ?? null,
          notes: fields.notes ?? '',
          coachReply: null,
          coachRepliedAt: null,
          createdAt: serverTimestamp(),
        });
      },
      [athleteId]
    );

    return { checkIns, thisWeekCheckIn, loading, submitCheckIn };
  }
  ```

  **Note:** Firestore requires a composite index for `where('athleteId', ...) + orderBy('weekStart', 'desc')`. The first query run in development will log a console error with an index-creation link — click it to create the index automatically.

- [ ] **Step 2: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 3: Commit**

  ```bash
  git add src/hooks/useAthleteCheckIn.ts
  git commit -m "feat(check-in): add useAthleteCheckIn hook"
  ```

---

## Task 5: useCoachCheckIns hook

**Files:**
- Create: `src/hooks/useCoachCheckIns.ts`

- [ ] **Step 1: Create the hook**

  Create `src/hooks/useCoachCheckIns.ts`:

  ```typescript
  import { useState, useEffect, useCallback } from 'react';
  import {
    collection,
    query,
    where,
    orderBy,
    onSnapshot,
    doc,
    updateDoc,
    serverTimestamp,
    Timestamp,
  } from 'firebase/firestore';
  import { getDb } from '@/src/services/firebase';
  import type { CheckIn } from '@/src/models';

  function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
    const data = snap.data();
    const converted: Record<string, unknown> = { id: snap.id };
    for (const [key, val] of Object.entries(data)) {
      converted[key] = val instanceof Timestamp ? val.toDate() : val;
    }
    return converted as T;
  }

  export interface CoachCheckInsState {
    checkIns: CheckIn[];
    loading: boolean;
    getClientCheckIns: (athleteId: string) => CheckIn[];
    unreviewedCountForClient: (athleteId: string) => number;
    replyToCheckIn: (checkInId: string, reply: string) => Promise<void>;
  }

  export function useCoachCheckIns(coachId: string): CoachCheckInsState {
    const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      if (!coachId) {
        setLoading(false);
        return;
      }
      const db = getDb();
      const q = query(
        collection(db, 'checkIns'),
        where('coachId', '==', coachId),
        orderBy('weekStart', 'desc')
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setCheckIns(snap.docs.map((d) => fromFirestore<CheckIn>(d)));
          setLoading(false);
        },
        (err) => {
          console.error('useCoachCheckIns error:', err);
          setLoading(false);
        }
      );
      return unsub;
    }, [coachId]);

    const getClientCheckIns = useCallback(
      (athleteId: string): CheckIn[] => checkIns.filter((c) => c.athleteId === athleteId),
      [checkIns]
    );

    const unreviewedCountForClient = useCallback(
      (athleteId: string): number =>
        checkIns.filter((c) => c.athleteId === athleteId && c.status === 'submitted').length,
      [checkIns]
    );

    const replyToCheckIn = useCallback(
      async (checkInId: string, reply: string): Promise<void> => {
        const db = getDb();
        await updateDoc(doc(db, 'checkIns', checkInId), {
          coachReply: reply,
          coachRepliedAt: serverTimestamp(),
          status: 'reviewed',
        });
      },
      []
    );

    return { checkIns, loading, getClientCheckIns, unreviewedCountForClient, replyToCheckIn };
  }
  ```

  **Note:** Same composite index requirement: `where('coachId', ...) + orderBy('weekStart', 'desc')`.

- [ ] **Step 2: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 3: Commit**

  ```bash
  git add src/hooks/useCoachCheckIns.ts
  git commit -m "feat(check-in): add useCoachCheckIns hook"
  ```

---

## Task 6: Athlete check-in form (workout stack)

**Files:**
- Modify: `app/(tabs)/workout/_layout.tsx`
- Create: `app/(tabs)/workout/check-in.tsx`

- [ ] **Step 1: Register the screen in the layout**

  In `app/(tabs)/workout/_layout.tsx`, add after the `health-import` Stack.Screen:

  ```typescript
  <Stack.Screen name="check-in" options={{ title: 'Weekly Check-in', headerBackTitle: 'Home' }} />
  ```

  Full file after edit:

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
        <Stack.Screen name="check-in" options={{ title: 'Weekly Check-in', headerBackTitle: 'Home' }} />
      </Stack>
    );
  }
  ```

- [ ] **Step 2: Create the check-in form screen**

  Create `app/(tabs)/workout/check-in.tsx`:

  ```typescript
  import React, { useState, useMemo } from 'react';
  import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
  } from 'react-native';
  import { useRouter } from 'expo-router';
  import { Ionicons } from '@expo/vector-icons';
  import { useSafeAreaInsets } from 'react-native-safe-area-context';
  import { useAuth } from '@/src/hooks/useAuth';
  import { useAthleteCheckIn } from '@/src/hooks/useAthleteCheckIn';
  import { COLORS, SHADOWS } from '@/src/utils/constants';

  function ScaleRow({
    value,
    onChange,
    disabled,
  }: {
    value: number | null;
    onChange: (v: number) => void;
    disabled?: boolean;
  }) {
    return (
      <View style={styles.scaleRow}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <TouchableOpacity
            key={n}
            style={[styles.scaleBtn, value === n && styles.scaleBtnActive]}
            onPress={() => !disabled && onChange(n)}
            disabled={disabled}
          >
            <Text style={[styles.scaleBtnText, value === n && styles.scaleBtnTextActive]}>{n}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  function ReadRow({ label, value }: { label: string; value: string }) {
    return (
      <View style={styles.readRow}>
        <Text style={styles.readLabel}>{label}</Text>
        <Text style={styles.readValue}>{value}</Text>
      </View>
    );
  }

  export default function CheckInScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { thisWeekCheckIn, loading, submitCheckIn } = useAthleteCheckIn(user?.id ?? '');

    const [weightInput, setWeightInput] = useState('');
    const [sleepInput, setSleepInput] = useState('');
    const [energy, setEnergy] = useState<number | null>(null);
    const [stress, setStress] = useState<number | null>(null);
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const hasData = useMemo(
      () =>
        weightInput.trim() !== '' ||
        sleepInput.trim() !== '' ||
        energy !== null ||
        stress !== null ||
        notes.trim() !== '',
      [weightInput, sleepInput, energy, stress, notes]
    );

    async function handleSubmit() {
      if (!hasData || !user?.coachId) return;
      setSubmitting(true);
      try {
        await submitCheckIn(
          {
            weightKg: weightInput ? parseFloat(weightInput) : undefined,
            sleepHours: sleepInput ? parseFloat(sleepInput) : undefined,
            energyLevel: energy ?? undefined,
            stressLevel: stress ?? undefined,
            notes: notes.trim() || undefined,
          },
          user.coachId
        );
        Alert.alert('Submitted! ✅', 'Your check-in has been sent to your coach.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } catch {
        Alert.alert('Error', 'Failed to submit. Please try again.');
      } finally {
        setSubmitting(false);
      }
    }

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      );
    }

    // Read-only view — already submitted this week
    if (thisWeekCheckIn) {
      const w = thisWeekCheckIn;
      const weekLabel = w.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return (
        <ScrollView
          style={styles.container}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        >
          <View style={[styles.submittedBanner, SHADOWS.sm]}>
            <Ionicons name="checkmark-circle" size={28} color={COLORS.success} />
            <Text style={styles.submittedTitle}>Check-in Submitted</Text>
            <Text style={styles.submittedSub}>Week of {weekLabel}</Text>
          </View>

          <View style={[styles.card, SHADOWS.sm]}>
            {w.weightKg !== null && <ReadRow label="Weight" value={`${w.weightKg} kg`} />}
            {w.sleepHours !== null && <ReadRow label="Sleep" value={`${w.sleepHours} hours`} />}
            {w.energyLevel !== null && <ReadRow label="Energy" value={`${w.energyLevel}/10`} />}
            {w.stressLevel !== null && <ReadRow label="Stress" value={`${w.stressLevel}/10`} />}
            {w.notes ? <ReadRow label="Notes" value={w.notes} /> : null}
          </View>

          {w.coachReply ? (
            <View style={styles.replyCard}>
              <Text style={styles.replyLabel}>COACH REPLY</Text>
              <Text style={styles.replyText}>{w.coachReply}</Text>
            </View>
          ) : (
            <Text style={styles.awaitingReply}>Awaiting coach reply…</Text>
          )}
        </ScrollView>
      );
    }

    // Form view
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>All fields are optional — fill in what you can.</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Weight (kg)</Text>
            <TextInput
              style={styles.textInput}
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 82.5"
              placeholderTextColor={COLORS.textLight}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Sleep last night (hours)</Text>
            <TextInput
              style={styles.textInput}
              value={sleepInput}
              onChangeText={setSleepInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 7.5"
              placeholderTextColor={COLORS.textLight}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Energy this week (1–10)</Text>
            <ScaleRow value={energy} onChange={setEnergy} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Stress this week (1–10)</Text>
            <ScaleRow value={stress} onChange={setStress} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Notes</Text>
            <TextInput
              style={[styles.textInput, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="How was your week?"
              placeholderTextColor={COLORS.textLight}
            />
          </View>

          {!hasData && (
            <Text style={styles.validationMsg}>Please fill in at least one field to submit.</Text>
          )}

          <TouchableOpacity
            style={[styles.submitBtn, (!hasData || submitting) && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={!hasData || submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>Submit Check-in</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    content: { padding: 20, gap: 16 },
    intro: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 4 },

    submittedBanner: {
      backgroundColor: COLORS.surface,
      borderRadius: 16,
      padding: 20,
      alignItems: 'center',
      gap: 6,
    },
    submittedTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
    submittedSub: { fontSize: 14, color: COLORS.textSecondary },

    card: {
      backgroundColor: COLORS.surface,
      borderRadius: 16,
      paddingVertical: 4,
      paddingHorizontal: 16,
    },
    readRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.borderLight,
    },
    readLabel: { fontSize: 15, color: COLORS.textSecondary },
    readValue: { fontSize: 15, fontWeight: '600', color: COLORS.text },

    replyCard: {
      backgroundColor: COLORS.successLight,
      borderRadius: 16,
      padding: 16,
      gap: 6,
    },
    replyLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: COLORS.success,
      letterSpacing: 0.5,
    },
    replyText: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
    awaitingReply: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', marginTop: 8 },

    fieldGroup: { gap: 8 },
    fieldLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
    textInput: {
      backgroundColor: COLORS.surface,
      borderRadius: 12,
      padding: 14,
      fontSize: 15,
      color: COLORS.text,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    notesInput: { minHeight: 100, textAlignVertical: 'top' },

    scaleRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    scaleBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    scaleBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    scaleBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
    scaleBtnTextActive: { color: '#fff' },

    validationMsg: { fontSize: 13, color: '#EF4444', textAlign: 'center' },

    submitBtn: {
      backgroundColor: COLORS.primary,
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    submitBtnDisabled: { opacity: 0.4 },
    submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  });
  ```

- [ ] **Step 3: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 4: Commit**

  ```bash
  git add app/(tabs)/workout/_layout.tsx app/(tabs)/workout/check-in.tsx
  git commit -m "feat(check-in): add athlete check-in form screen"
  ```

---

## Task 7: Coach check-in detail screen (clients stack)

**Files:**
- Modify: `app/(tabs)/clients/_layout.tsx`
- Create: `app/(tabs)/clients/check-in-detail.tsx`

- [ ] **Step 1: Register the screen in the layout**

  In `app/(tabs)/clients/_layout.tsx`, add after the `programs/[id]/day` Stack.Screen:

  ```typescript
  <Stack.Screen name="check-in-detail" options={{ title: 'Check-in', headerBackTitle: 'Client' }} />
  ```

  Full file after edit:

  ```typescript
  import { Stack } from 'expo-router';
  import { COLORS } from '@/src/utils/constants';

  export default function ClientsLayout() {
    return (
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.background },
          headerTintColor: COLORS.primary,
          headerTitleStyle: { fontWeight: '600', color: COLORS.text },
          headerBackTitle: 'Back',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="new" options={{ title: 'New Client', headerBackTitle: 'Clients' }} />
        <Stack.Screen name="[id]" options={{ title: 'Client Detail', headerBackTitle: 'Clients' }} />
        <Stack.Screen name="[id]/new-session" options={{ title: 'New Session', headerBackTitle: 'Back' }} />
        <Stack.Screen name="programs/index" options={{ title: 'Programs', headerBackTitle: 'Clients' }} />
        <Stack.Screen name="programs/new" options={{ title: 'New Program', headerBackTitle: 'Programs' }} />
        <Stack.Screen name="programs/[id]" options={{ title: 'Program', headerBackTitle: 'Programs' }} />
        <Stack.Screen name="programs/[id]/day" options={{ title: 'Edit Day', headerBackTitle: 'Program' }} />
        <Stack.Screen name="check-in-detail" options={{ title: 'Check-in', headerBackTitle: 'Client' }} />
      </Stack>
    );
  }
  ```

- [ ] **Step 2: Create the coach check-in detail screen**

  Create `app/(tabs)/clients/check-in-detail.tsx`:

  ```typescript
  import React, { useState, useEffect } from 'react';
  import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
  } from 'react-native';
  import { useLocalSearchParams } from 'expo-router';
  import { Ionicons } from '@expo/vector-icons';
  import { useSafeAreaInsets } from 'react-native-safe-area-context';
  import { useAuth } from '@/src/hooks/useAuth';
  import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
  import { COLORS, SHADOWS } from '@/src/utils/constants';

  function DetailRow({ label, value }: { label: string; value: string }) {
    return (
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    );
  }

  export default function CheckInDetailScreen() {
    const { checkInId } = useLocalSearchParams<{ checkInId: string }>();
    const { user } = useAuth();
    const insets = useSafeAreaInsets();
    const { checkIns, loading, replyToCheckIn } = useCoachCheckIns(user?.id ?? '');
    const [reply, setReply] = useState('');
    const [sending, setSending] = useState(false);

    const checkIn = checkIns.find((c) => c.id === checkInId) ?? null;

    useEffect(() => {
      if (checkIn?.coachReply && reply === '') {
        setReply(checkIn.coachReply);
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [checkIn?.coachReply]);

    async function handleSendReply() {
      if (!reply.trim() || !checkInId) return;
      setSending(true);
      try {
        await replyToCheckIn(checkInId, reply.trim());
        Alert.alert('Reply Sent', 'Your reply has been saved.');
      } catch {
        Alert.alert('Error', 'Failed to send reply. Please try again.');
      } finally {
        setSending(false);
      }
    }

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      );
    }

    if (!checkIn) {
      return (
        <View style={styles.centered}>
          <Text style={styles.notFound}>Check-in not found.</Text>
        </View>
      );
    }

    const weekLabel = checkIn.weekStart.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.weekLabel}>Week of {weekLabel}</Text>

          <View style={[styles.card, SHADOWS.sm]}>
            {checkIn.weightKg !== null && <DetailRow label="Weight" value={`${checkIn.weightKg} kg`} />}
            {checkIn.sleepHours !== null && <DetailRow label="Sleep" value={`${checkIn.sleepHours} hours`} />}
            {checkIn.energyLevel !== null && <DetailRow label="Energy" value={`${checkIn.energyLevel}/10`} />}
            {checkIn.stressLevel !== null && <DetailRow label="Stress" value={`${checkIn.stressLevel}/10`} />}
            {checkIn.notes ? <DetailRow label="Notes" value={checkIn.notes} /> : null}
          </View>

          <Text style={styles.replyHeader}>Coach Reply</Text>
          <TextInput
            style={styles.replyInput}
            value={reply}
            onChangeText={setReply}
            multiline
            placeholder="Type your reply…"
            placeholderTextColor={COLORS.textLight}
          />

          <TouchableOpacity
            style={[styles.sendBtn, (!reply.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSendReply}
            disabled={!reply.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={16} color="#fff" />
                <Text style={styles.sendBtnText}>Send Reply</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    content: { padding: 20, gap: 16 },
    notFound: { fontSize: 16, color: COLORS.textSecondary },
    weekLabel: { fontSize: 20, fontWeight: '700', color: COLORS.text },
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: 16,
      paddingVertical: 4,
      paddingHorizontal: 16,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.borderLight,
    },
    detailLabel: { fontSize: 15, color: COLORS.textSecondary },
    detailValue: { fontSize: 15, fontWeight: '600', color: COLORS.text, flex: 1, textAlign: 'right' },
    replyHeader: { fontSize: 16, fontWeight: '700', color: COLORS.text },
    replyInput: {
      backgroundColor: COLORS.surface,
      borderRadius: 12,
      padding: 14,
      fontSize: 15,
      color: COLORS.text,
      borderWidth: 1,
      borderColor: COLORS.border,
      minHeight: 100,
      textAlignVertical: 'top',
    },
    sendBtn: {
      backgroundColor: COLORS.primary,
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 8,
    },
    sendBtnDisabled: { opacity: 0.4 },
    sendBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  });
  ```

- [ ] **Step 3: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 4: Commit**

  ```bash
  git add "app/(tabs)/clients/_layout.tsx" "app/(tabs)/clients/check-in-detail.tsx"
  git commit -m "feat(check-in): add coach check-in detail and reply screen"
  ```

---

## Task 8: Athlete home — CheckInCard

**Files:**
- Modify: `app/(tabs)/athlete-home.tsx`

- [ ] **Step 1: Add useAthleteCheckIn import and hook call**

  In `app/(tabs)/athlete-home.tsx`, add the import near the top (after existing imports):

  ```typescript
  import { useAthleteCheckIn } from '@/src/hooks/useAthleteCheckIn';
  ```

  Inside `AthleteHomeScreen()`, add the hook call after the existing `useTodayWorkout` call:

  ```typescript
  const { thisWeekCheckIn, loading: checkInLoading } = useAthleteCheckIn(user?.id ?? '');
  const showCheckInCard = hasCoach && !checkInLoading;
  ```

- [ ] **Step 2: Insert CheckInCard in the ScrollView**

  In `app/(tabs)/athlete-home.tsx`, inside the `ScrollView`, add the `CheckInCard` block **before** the existing program card block (`{showProgramCard && ...}`):

  ```typescript
  {/* Weekly Check-in Card */}
  {showCheckInCard && (
    <TouchableOpacity
      style={[
        styles.checkInCard,
        thisWeekCheckIn ? styles.checkInCardSubmitted : styles.checkInCardDue,
      ]}
      onPress={() => router.push('/(tabs)/workout/check-in' as any)}
      activeOpacity={0.85}
    >
      <View style={styles.checkInCardRow}>
        <Text style={styles.checkInCardTitle}>
          {thisWeekCheckIn ? '✓ Check-in Submitted' : '📋 Weekly Check-in Due'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
      </View>
      <Text style={styles.checkInCardSub}>
        {thisWeekCheckIn
          ? `Week of ${thisWeekCheckIn.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${thisWeekCheckIn.coachReply ? ' · Coach replied' : ''}`
          : 'Help your coach track your progress'}
      </Text>
    </TouchableOpacity>
  )}
  ```

- [ ] **Step 3: Add styles**

  In `app/(tabs)/athlete-home.tsx`, add to the `StyleSheet.create` block (after existing styles):

  ```typescript
  checkInCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    gap: 4,
  },
  checkInCardDue: {
    backgroundColor: '#7C3AED',
  },
  checkInCardSubmitted: {
    backgroundColor: COLORS.primary,
  },
  checkInCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkInCardTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  checkInCardSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  ```

- [ ] **Step 4: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 5: Commit**

  ```bash
  git add "app/(tabs)/athlete-home.tsx"
  git commit -m "feat(check-in): add CheckInCard to athlete home screen"
  ```

---

## Task 9: Client list — unreviewed check-in badge

**Files:**
- Modify: `app/(tabs)/clients/index.tsx`

- [ ] **Step 1: Add useCoachCheckIns import and hook call**

  In `app/(tabs)/clients/index.tsx`, add the import:

  ```typescript
  import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
  ```

  Inside `ClientsScreen()`, add the hook call after the existing hook calls:

  ```typescript
  const { unreviewedCountForClient } = useCoachCheckIns(user?.id ?? '');
  ```

- [ ] **Step 2: Add the badge to each athlete card**

  In `app/(tabs)/clients/index.tsx`, find the `athleteNameRow` view inside the athlete map:

  ```typescript
  <View style={styles.athleteNameRow}>
    <Text style={styles.athleteName}>{athlete.displayName}</Text>
    <View style={styles.appBadge}>
      <Ionicons name="checkmark-circle" size={11} color={COLORS.primary} />
      <Text style={styles.appBadgeText}>App</Text>
    </View>
  </View>
  ```

  Replace with (adding the check-in badge after the appBadge):

  ```typescript
  <View style={styles.athleteNameRow}>
    <Text style={styles.athleteName}>{athlete.displayName}</Text>
    <View style={styles.appBadge}>
      <Ionicons name="checkmark-circle" size={11} color={COLORS.primary} />
      <Text style={styles.appBadgeText}>App</Text>
    </View>
    {unreviewedCountForClient(athlete.id) > 0 && (
      <View style={styles.checkInBadge}>
        <Text style={styles.checkInBadgeText}>
          {unreviewedCountForClient(athlete.id)} new
        </Text>
      </View>
    )}
  </View>
  ```

- [ ] **Step 3: Add badge styles**

  In `app/(tabs)/clients/index.tsx`, add to the `StyleSheet.create` block:

  ```typescript
  checkInBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  checkInBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  ```

- [ ] **Step 4: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 5: Commit**

  ```bash
  git add "app/(tabs)/clients/index.tsx"
  git commit -m "feat(check-in): add unreviewed check-in badge to client list"
  ```

---

## Task 10: Client profile — Check-ins section

**Files:**
- Modify: `app/(tabs)/clients/[id].tsx`

- [ ] **Step 1: Add useCoachCheckIns import and hook call**

  In `app/(tabs)/clients/[id].tsx`, add the import:

  ```typescript
  import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
  ```

  Inside `ClientDetailScreen()`, add after the existing `usePrograms` hook call:

  ```typescript
  const { getClientCheckIns } = useCoachCheckIns(user?.id ?? '');
  const clientCheckIns = getClientCheckIns(client?.userId ?? '');
  const [showAllCheckIns, setShowAllCheckIns] = useState(false);
  const visibleCheckIns = showAllCheckIns ? clientCheckIns : clientCheckIns.slice(0, 2);
  ```

  Also add `useState` to the existing React import if not already present.

- [ ] **Step 2: Add the Check-ins section**

  In `app/(tabs)/clients/[id].tsx`, find the "Action buttons" section and add the Check-ins section **after** the Active Program section (`</View>` closing `programSection`) and **before** the "Action buttons" `<View style={styles.actionsRow}>`:

  ```typescript
  {/* Check-ins Section */}
  {clientCheckIns.length > 0 && (
    <View style={styles.checkInsSection}>
      <Text style={styles.sectionTitle}>Check-ins</Text>
      <View style={[styles.card, SHADOWS.sm]}>
        {visibleCheckIns.map((ci) => (
          <TouchableOpacity
            key={ci.id}
            style={styles.checkInRow}
            onPress={() =>
              router.push(
                `/(tabs)/clients/check-in-detail?checkInId=${ci.id}` as any
              )
            }
          >
            <View style={styles.checkInRowLeft}>
              <Text style={styles.checkInRowDate}>
                {ci.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </Text>
              <Text style={styles.checkInRowMeta}>
                {[
                  ci.energyLevel !== null ? `Energy ${ci.energyLevel}` : null,
                  ci.stressLevel !== null ? `Stress ${ci.stressLevel}` : null,
                  ci.weightKg !== null ? `${ci.weightKg}kg` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Notes only'}
              </Text>
            </View>
            <View style={styles.checkInRowRight}>
              {ci.status === 'submitted' && (
                <View style={styles.checkInNewBadge}>
                  <Text style={styles.checkInNewBadgeText}>New</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
            </View>
          </TouchableOpacity>
        ))}
        {clientCheckIns.length > 2 && (
          <TouchableOpacity
            style={styles.viewAllRow}
            onPress={() => setShowAllCheckIns((v) => !v)}
          >
            <Text style={styles.viewAllText}>
              {showAllCheckIns ? 'Show less' : `View all ${clientCheckIns.length}`}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  )}
  ```

- [ ] **Step 3: Add styles**

  In `app/(tabs)/clients/[id].tsx`, add to the `StyleSheet.create` block:

  ```typescript
  checkInsSection: { paddingHorizontal: 16, marginBottom: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  checkInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 12,
  },
  checkInRowLeft: { flex: 1 },
  checkInRowDate: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  checkInRowMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  checkInRowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkInNewBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  checkInNewBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  viewAllRow: { paddingVertical: 14, alignItems: 'center' },
  viewAllText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  ```

  **Note:** The existing file may already have a `card` style — if it does, skip adding `card` and use the existing one for `checkInsSection` rows instead of wrapping in a `card` view. Check the existing styles before adding.

- [ ] **Step 4: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 5: Commit**

  ```bash
  git add "app/(tabs)/clients/[id].tsx"
  git commit -m "feat(check-in): add Check-ins section to client profile"
  ```

---

## Task 11: Push notification tap — check_in handler

**Files:**
- Modify: `src/hooks/usePushNotifications.ts`

- [ ] **Step 1: Add check_in case**

  In `src/hooks/usePushNotifications.ts`, find the notification response listener block (around lines 154-169):

  ```typescript
  } else if (type === 'invoice' && data.invoiceId) {
    router.push(
      `/(tabs)/payments/invoice/${data.invoiceId}` as never,
    );
  }
  ```

  Add after the `invoice` else-if, before the closing `}` of the try block:

  ```typescript
  } else if (type === 'check_in') {
    router.push('/(tabs)/workout/check-in' as never);
  }
  ```

- [ ] **Step 2: Verify TypeScript**

  Run: `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 3: Commit**

  ```bash
  git add src/hooks/usePushNotifications.ts
  git commit -m "feat(check-in): handle check_in push notification tap"
  ```

---

## Task 12: Cloud Functions — onNewCheckIn + onWeeklyCheckInReminder

**Files:**
- Modify: `functions/src/index.ts`

- [ ] **Step 1: Add onSchedule import**

  In `functions/src/index.ts`, the first import line is:

  ```typescript
  import { onDocumentCreated } from 'firebase-functions/v2/firestore';
  ```

  Add the scheduler import on the next line:

  ```typescript
  import { onSchedule } from 'firebase-functions/v2/scheduler';
  ```

- [ ] **Step 2: Add onNewCheckIn trigger**

  In `functions/src/index.ts`, add after the last existing `onDocumentCreated` export (e.g., after `onNewAppointment` or `onNewInvoice`):

  ```typescript
  // ─── onNewCheckIn ─────────────────────────────────────────────────────────────

  export const onNewCheckIn = onDocumentCreated('checkIns/{checkInId}', async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const coachId = data.coachId as string;
    const athleteId = data.athleteId as string;

    const [coachSnap, athleteSnap] = await Promise.all([
      db.collection('users').doc(coachId).get(),
      db.collection('users').doc(athleteId).get(),
    ]);

    const coach = coachSnap.data();
    if (!coach?.pushToken || coach.notificationPrefs?.check_in === false) return;

    const athleteName = (athleteSnap.data()?.displayName as string | undefined) ?? 'Your athlete';
    const checkInId = event.params.checkInId;

    await sendExpoPush(
      coach.pushToken as string,
      '📋 New Check-in',
      `${athleteName} submitted their weekly check-in`,
      { type: 'check_in', checkInId },
    );
  });
  ```

- [ ] **Step 3: Add onWeeklyCheckInReminder trigger**

  In `functions/src/index.ts`, add after `onNewCheckIn`:

  ```typescript
  // ─── onWeeklyCheckInReminder ──────────────────────────────────────────────────

  export const onWeeklyCheckInReminder = onSchedule('every monday 09:00', async () => {
    // Compute this Monday midnight UTC
    const now = new Date();
    const dayOfWeek = now.getUTCDay(); // 0 = Sunday
    const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToMonday));

    // All athletes with a connected coach
    const athletesSnap = await db
      .collection('users')
      .where('coachId', '!=', null)
      .get();

    const tasks = athletesSnap.docs.map(async (athleteDoc) => {
      const athlete = athleteDoc.data();
      if (!athlete.pushToken) return;
      if (athlete.notificationPrefs?.check_in === false) return;

      // Check if they already submitted this week
      const existing = await db
        .collection('checkIns')
        .where('athleteId', '==', athleteDoc.id)
        .where('weekStart', '==', monday)
        .limit(1)
        .get();

      if (!existing.empty) return;

      await sendExpoPush(
        athlete.pushToken as string,
        '📋 Weekly Check-in',
        'Tap to fill out your check-in for this week',
        { type: 'check_in' },
      );
    });

    await Promise.allSettled(tasks);
  });
  ```

- [ ] **Step 4: Build the functions**

  Run: `cd functions && npm run build`
  Expected: Compiles to `functions/lib/` with no errors.

- [ ] **Step 5: Run client TypeScript check**

  Run (from project root): `npx tsc --noEmit`
  Expected: No errors.

- [ ] **Step 6: Commit**

  ```bash
  git add functions/src/index.ts
  git commit -m "feat(check-in): add onNewCheckIn and onWeeklyCheckInReminder Cloud Functions"
  ```

---

## Final Verification

- [ ] Run all tests: `npx jest --no-coverage`
  Expected: All existing tests pass + new `weekStart` tests pass.

- [ ] Run TypeScript check: `npx tsc --noEmit`
  Expected: No errors.

- [ ] Run functions build: `cd functions && npm run build`
  Expected: Compiles without errors.

- [ ] Manual checklist (physical device with coach+athlete accounts):
  - Athlete with connected coach sees CheckInCard on home screen
  - Tapping card opens the form
  - Submitting with at least one field creates a `checkIns` doc in Firestore
  - Card changes to "✓ Check-in Submitted" after submission
  - Submitting again this week shows read-only view (not the form)
  - Coach receives push notification
  - Athlete's row in coach's client list shows red "N new" badge
  - Coach's client profile shows Check-ins section
  - Coach taps check-in row → opens check-in-detail screen
  - Coach sends reply → status flips to `reviewed`, badge clears
  - Athlete sees coach reply on their submitted check-in screen
  - Push notification tap deep-links to `/(tabs)/workout/check-in`
  - Athlete with no coach sees no CheckInCard
