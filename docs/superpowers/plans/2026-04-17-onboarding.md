# Onboarding Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Force every new user through a role-appropriate onboarding flow (6 screens for athletes, 3 screens for coaches) before accessing the main app, capturing body stats and goals, and setting `onboardingComplete: true` in Firestore when done.

**Architecture:** A new `app/(onboarding)/` route group sits alongside `(auth)` and `(tabs)` with no tab bar. The root layout gets a three-branch gate (no user → auth, user + !onboardingComplete → onboarding, user + onboardingComplete → tabs). State flows between screens via `OnboardingContext` defined in the layout, avoiding URL params for sensitive data.

**Tech Stack:** Expo Router (file-system routing), `expo-linear-gradient` (full-screen gradient backgrounds), Firebase Firestore (`updateDoc` / `getDoc`), `src/utils/tdee.ts` (`buildGoalProfile`), `src/utils/coachData.ts` (new shared utility file).

---

## File Map

**Create (new):**
- `src/utils/coachData.ts` — `COACH_SPECIALTIES` array + `generateInviteCode(uid)` function (shared by Settings and Onboarding)
- `app/(onboarding)/_layout.tsx` — Stack layout, `OnboardingContext`, `useOnboarding` hook, exported `ProgressDots` component
- `app/(onboarding)/welcome.tsx` — Role-aware welcome screen (Screen 1, shared)
- `app/(onboarding)/athlete-stats.tsx` — Body stats: sex, age, height, weight (Screen 2)
- `app/(onboarding)/athlete-activity.tsx` — Activity level card selection (Screen 3)
- `app/(onboarding)/athlete-goal.tsx` — Goal type, pace, optional target weight (Screen 4)
- `app/(onboarding)/athlete-results.tsx` — Calculated plan reveal + bulk Firestore save (Screen 5)
- `app/(onboarding)/athlete-coach.tsx` — Invite code + skip, sets `onboardingComplete` (Screen 6)
- `app/(onboarding)/coach-profile.tsx` — Bio, specialties, hourly rate (Coach Screen 2)
- `app/(onboarding)/coach-discover.tsx` — Discoverability toggle + final save (Coach Screen 3)

**Modify (existing):**
- `src/models/index.ts` — Add `onboardingComplete?: boolean` to `User`
- `src/hooks/useAuth.ts` — Read all missing Firestore fields (including `onboardingComplete`, goal fields)
- `app/_layout.tsx` — Three-branch routing gate
- `app/(tabs)/settings/index.tsx` — Import `generateInviteCode` from `coachData.ts`
- `app/(tabs)/settings/edit-profile.tsx` — Import `COACH_SPECIALTIES` from `coachData.ts`

---

## Task 1: Shared Utilities + Model + useAuth

**Files:**
- Create: `src/utils/coachData.ts`
- Modify: `src/models/index.ts`
- Modify: `src/hooks/useAuth.ts`
- Modify: `app/(tabs)/settings/index.tsx`
- Modify: `app/(tabs)/settings/edit-profile.tsx`

- [ ] **Step 1: Install expo-linear-gradient**

```bash
npx expo install expo-linear-gradient
```

Expected: package installs without error, `expo-linear-gradient` appears in `package.json`.

- [ ] **Step 2: Create `src/utils/coachData.ts`**

```typescript
// src/utils/coachData.ts
// Shared coach constants and utilities used by both Settings and Onboarding screens.

export const COACH_SPECIALTIES = [
  'Strength Training', 'Weight Loss', 'Cardio & Endurance', 'HIIT',
  'Yoga & Flexibility', 'Nutrition Coaching', 'Sports Performance',
  'Bodybuilding', 'Rehabilitation', 'Senior Fitness',
  'Youth & Teen Fitness', 'Online Coaching', 'Pilates', 'CrossFit',
  'Marathon Training', 'Powerlifting',
];

/**
 * Deterministically derives an 8-character invite code from a Firebase UID.
 * Format: "FC" + 6 alphanumeric chars (no ambiguous chars 0/O/1/I).
 */
export function generateInviteCode(uid: string): string {
  if (!uid) return '';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const positions = [0, 4, 8, 12, 16, 20];
  let code = 'FC';
  for (const pos of positions) {
    code += chars[uid.charCodeAt(pos % uid.length) % chars.length];
  }
  return code;
}
```

- [ ] **Step 3: Add `onboardingComplete` to the User model**

Open `src/models/index.ts`. After the `fatGoal?: number;` line (currently line 49), add the new field:

```typescript
  fatGoal?: number;        // grams/day
  onboardingComplete?: boolean; // undefined/false = not yet complete
  createdAt: Date;
```

- [ ] **Step 4: Update `useAuth.ts` to read all Firestore fields**

The current hook only reads a subset of Firestore fields. Replace the `setUser({...})` call inside the `if (snap.exists())` branch with the full field set. Open `src/hooks/useAuth.ts` and replace lines 28–44:

```typescript
            setUser({
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || data.displayName || '',
              photoURL: firebaseUser.photoURL,
              role: data.role || 'coach',
              subscriptionTier: data.subscriptionTier || 'free',
              // Coach fields
              bio: data.bio,
              specialties: data.specialties,
              hourlyRate: data.hourlyRate,
              location: data.location,
              locationCoords: data.locationCoords,
              isDiscoverable: data.isDiscoverable,
              // Athlete fields
              coachId: data.coachId,
              inviteCode: data.inviteCode,
              height: data.height,
              weight: data.weight,
              fitnessGoals: data.fitnessGoals,
              // Push notifications
              pushToken: data.pushToken,
              notificationPrefs: data.notificationPrefs,
              // Goal program fields
              sex: data.sex,
              age: data.age,
              activityLevel: data.activityLevel,
              goalType: data.goalType,
              weeklyGoalKg: data.weeklyGoalKg,
              targetWeight: data.targetWeight,
              calorieGoal: data.calorieGoal,
              proteinGoal: data.proteinGoal,
              carbsGoal: data.carbsGoal,
              fatGoal: data.fatGoal,
              onboardingComplete: data.onboardingComplete,
              createdAt: data.createdAt?.toDate?.() || new Date(),
            });
```

- [ ] **Step 5: Update `settings/index.tsx` to import `generateInviteCode` from `coachData.ts`**

Remove the inline `generateInviteCode` function (lines 22–31) and replace the removed function with an import. At the top of the file, add:

```typescript
import { generateInviteCode } from '@/src/utils/coachData';
```

Then delete the inline function definition from the file (the `function generateInviteCode(uid: string): string { ... }` block).

- [ ] **Step 6: Update `settings/edit-profile.tsx` to import `COACH_SPECIALTIES` from `coachData.ts`**

Remove the inline `COACH_SPECIALTIES` constant (lines 27–33) and add an import at the top of the file:

```typescript
import { COACH_SPECIALTIES } from '@/src/utils/coachData';
```

Then delete the `const COACH_SPECIALTIES = [...]` block from the file.

- [ ] **Step 7: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 8: Commit**

```bash
git add src/utils/coachData.ts src/models/index.ts src/hooks/useAuth.ts \
        app/(tabs)/settings/index.tsx app/(tabs)/settings/edit-profile.tsx
git commit -m "feat: add coachData shared utils, onboardingComplete field, fix useAuth field coverage"
```

---

## Task 2: Onboarding Layout + Gate

**Files:**
- Create: `app/(onboarding)/_layout.tsx`
- Modify: `app/_layout.tsx`

- [ ] **Step 1: Create `app/(onboarding)/_layout.tsx`**

This file exports three things: the default Stack layout, `OnboardingContext` (with `useOnboarding` hook), and the `ProgressDots` display component used by every onboarding screen.

```tsx
// app/(onboarding)/_layout.tsx
import React, { createContext, useContext, useState } from 'react';
import { View, ViewStyle } from 'react-native';
import { Stack } from 'expo-router';
import type { ActivityLevel, GoalType } from '@/src/utils/tdee';

// ─── Onboarding Data Context ──────────────────────────────────────────────────

export interface OnboardingData {
  // Athlete fields (collected across screens 2–4, saved in bulk on screen 5)
  sex?: 'male' | 'female';
  age?: number;
  height_cm?: number;
  weight_kg?: number;
  activityLevel?: ActivityLevel;
  goalType?: GoalType;
  weeklyGoalKg?: number;
  targetWeight_kg?: number;
  // Coach fields (collected on coach-profile, saved on coach-discover)
  bio?: string;
  specialties?: string[];
  hourlyRate?: number;
}

interface OnboardingCtx {
  data: OnboardingData;
  setData: (patch: Partial<OnboardingData>) => void;
}

const OnboardingContext = createContext<OnboardingCtx>({
  data: {},
  setData: () => {},
});

export function useOnboarding() {
  return useContext(OnboardingContext);
}

// ─── Progress Dots ────────────────────────────────────────────────────────────
// current: 0-indexed. Dots before current = done (filled). Current = wide pill.
// Dots after current = dim.

interface ProgressDotsProps {
  total: number;
  current: number;
  style?: ViewStyle;
}

export function ProgressDots({ total, current, style }: ProgressDotsProps) {
  return (
    <View style={[{ flexDirection: 'row', gap: 6, justifyContent: 'center' }, style]}>
      {Array.from({ length: total }).map((_, i) => {
        const isDone = i < current;
        const isActive = i === current;
        return (
          <View
            key={i}
            style={{
              height: 6,
              width: isActive ? 18 : 6,
              borderRadius: 3,
              backgroundColor: isActive
                ? '#fff'
                : isDone
                ? 'rgba(255,255,255,0.70)'
                : 'rgba(255,255,255,0.30)',
            }}
          />
        );
      })}
    </View>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function OnboardingLayout() {
  const [data, setDataRaw] = useState<OnboardingData>({});

  function setData(patch: Partial<OnboardingData>) {
    setDataRaw((prev) => ({ ...prev, ...patch }));
  }

  return (
    <OnboardingContext.Provider value={{ data, setData }}>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />
    </OnboardingContext.Provider>
  );
}
```

- [ ] **Step 2: Update `app/_layout.tsx` with three-branch gate**

Replace the entire file:

```tsx
// app/_layout.tsx
import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { useAuth } from '@/src/hooks/useAuth';
import { usePushNotifications } from '@/src/hooks/usePushNotifications';
import { COLORS } from '@/src/utils/constants';

export default function RootLayout() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // Register for push notifications and set up tap-to-navigate listener.
  // No-ops when userId is undefined (not yet logged in).
  usePushNotifications(user?.id);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboardingGroup = segments[0] === '(onboarding)';

    if (!user) {
      // Not signed in — send to auth
      if (!inAuthGroup) router.replace('/(auth)/sign-in');
    } else if (!user.onboardingComplete) {
      // Signed in but hasn't finished onboarding
      if (!inOnboardingGroup) router.replace('/(onboarding)/welcome');
    } else {
      // Fully onboarded — go to main app
      if (inAuthGroup || inOnboardingGroup) router.replace('/(tabs)');
    }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashLogo}>FitCoach</Text>
        <ActivityIndicator size="large" color="#fff" style={{ marginTop: 32 }} />
      </View>
    );
  }

  return <Slot />;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
  },
  splashLogo: {
    fontSize: 48,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
  },
});
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add app/_layout.tsx "app/(onboarding)/_layout.tsx"
git commit -m "feat: onboarding layout with OnboardingContext + three-branch root gate"
```

---

## Task 3: Welcome Screen

**Files:**
- Create: `app/(onboarding)/welcome.tsx`

- [ ] **Step 1: Create `app/(onboarding)/welcome.tsx`**

```tsx
// app/(onboarding)/welcome.tsx
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/src/hooks/useAuth';
import { ProgressDots } from './_layout';

export default function WelcomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  // Use first name only for the greeting
  const firstName = user?.displayName?.split(' ')[0] ?? 'there';

  const totalDots = isCoach ? 3 : 6;

  return (
    <LinearGradient colors={['#059669', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <Text style={styles.emoji}>👋</Text>
          <Text style={styles.title}>Hey, {firstName}!</Text>
          <Text style={styles.subtitle}>
            {isCoach
              ? "Let's set up your coaching profile so athletes can find and connect with you."
              : "Let's build your personalized fitness plan. It only takes 2 minutes."}
          </Text>
        </View>

        <View style={styles.footer}>
          <ProgressDots total={totalDots} current={0} style={styles.dots} />
          <TouchableOpacity
            style={styles.btn}
            onPress={() =>
              router.push(
                isCoach
                  ? '/(onboarding)/coach-profile'
                  : '/(onboarding)/athlete-stats'
              )
            }
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>
              {isCoach ? "Set Up Profile →" : "Let's go →"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 32 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emoji: { fontSize: 64, marginBottom: 24 },
  title: {
    fontSize: 34, fontWeight: '800', color: '#fff',
    textAlign: 'center', marginBottom: 16, letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 17, color: 'rgba(255,255,255,0.85)',
    textAlign: 'center', lineHeight: 26,
  },
  footer: { paddingBottom: 48 },
  dots: { marginBottom: 24 },
  btn: {
    backgroundColor: '#fff', borderRadius: 16,
    paddingVertical: 18, alignItems: 'center',
  },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/welcome.tsx"
git commit -m "feat: onboarding welcome screen (role-aware)"
```

---

## Task 4: Athlete Stats Screen

**Files:**
- Create: `app/(onboarding)/athlete-stats.tsx`

- [ ] **Step 1: Create `app/(onboarding)/athlete-stats.tsx`**

```tsx
// app/(onboarding)/athlete-stats.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { cmToFtIn, ftInToCm, kgToLbs, lbsToKg } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

export default function AthleteStatsScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();

  const [sex, setSex] = useState<'male' | 'female' | undefined>(undefined);
  const [ageStr, setAgeStr] = useState('');
  const [useMetric, setUseMetric] = useState(false); // default imperial (more common for US users)

  // Height
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [heightCm, setHeightCm] = useState('');

  // Weight
  const [weightLbs, setWeightLbs] = useState('');
  const [weightKg, setWeightKg] = useState('');

  // Continue is enabled only when all four required fields are provided
  const heightFilled = useMetric
    ? !!heightCm && !isNaN(parseFloat(heightCm)) && parseFloat(heightCm) > 0
    : !!heightFt && !isNaN(parseInt(heightFt));
  const weightFilled = useMetric
    ? !!weightKg && !isNaN(parseFloat(weightKg)) && parseFloat(weightKg) > 0
    : !!weightLbs && !isNaN(parseFloat(weightLbs)) && parseFloat(weightLbs) > 0;
  const ageFilled = !!ageStr && !isNaN(parseInt(ageStr)) && parseInt(ageStr) > 0;
  const canContinue = !!sex && ageFilled && heightFilled && weightFilled;

  function handleContinue() {
    const age = parseInt(ageStr);
    const height_cm = useMetric
      ? Math.round(parseFloat(heightCm))
      : ftInToCm(parseInt(heightFt), parseInt(heightIn || '0'));
    const weight_kg = useMetric
      ? parseFloat(weightKg)
      : lbsToKg(parseFloat(weightLbs));

    setData({ sex, age, height_cm, weight_kg });
    router.push('/(onboarding)/athlete-activity');
  }

  // When toggling units, convert current values so the fields stay populated
  function switchToMetric() {
    if (!useMetric) {
      if (heightFt) {
        const cm = ftInToCm(parseInt(heightFt) || 0, parseInt(heightIn) || 0);
        setHeightCm(cm > 0 ? String(cm) : '');
      }
      if (weightLbs) {
        const kg = lbsToKg(parseFloat(weightLbs));
        setWeightKg(String(kg));
      }
      setUseMetric(true);
    }
  }

  function switchToImperial() {
    if (useMetric) {
      if (heightCm) {
        const { ft, inches } = cmToFtIn(parseFloat(heightCm));
        setHeightFt(String(ft));
        setHeightIn(String(inches));
      }
      if (weightKg) {
        setWeightLbs(String(kgToLbs(parseFloat(weightKg))));
      }
      setUseMetric(false);
    }
  }

  return (
    <LinearGradient colors={['#059669', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.emoji}>📏</Text>
            <Text style={styles.title}>About You</Text>
            <Text style={styles.subtitle}>
              Your stats help us calculate the right calorie target.
            </Text>

            {/* Unit toggle */}
            <View style={styles.unitRow}>
              <TouchableOpacity
                style={[styles.unitBtn, !useMetric && styles.unitBtnActive]}
                onPress={switchToImperial}
              >
                <Text style={[styles.unitBtnText, !useMetric && styles.unitBtnTextActive]}>
                  Imperial
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unitBtn, useMetric && styles.unitBtnActive]}
                onPress={switchToMetric}
              >
                <Text style={[styles.unitBtnText, useMetric && styles.unitBtnTextActive]}>
                  Metric
                </Text>
              </TouchableOpacity>
            </View>

            {/* Sex */}
            <Text style={styles.label}>Biological Sex</Text>
            <View style={styles.segmentRow}>
              {(['male', 'female'] as const).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.segBtn, sex === s && styles.segBtnActive]}
                  onPress={() => setSex(s)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={s === 'male' ? 'man-outline' : 'woman-outline'}
                    size={18}
                    color={sex === s ? '#059669' : 'rgba(255,255,255,0.7)'}
                  />
                  <Text style={[styles.segBtnText, sex === s && styles.segBtnTextActive]}>
                    {s === 'male' ? 'Male' : 'Female'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Age */}
            <Text style={styles.label}>Age</Text>
            <TextInput
              style={styles.input}
              value={ageStr}
              onChangeText={setAgeStr}
              placeholder="e.g. 28"
              placeholderTextColor="rgba(255,255,255,0.4)"
              keyboardType="number-pad"
            />

            {/* Height */}
            <Text style={styles.label}>Height</Text>
            {useMetric ? (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={heightCm}
                  onChangeText={setHeightCm}
                  placeholder="178"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>cm</Text>
              </View>
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.smallInput]}
                  value={heightFt}
                  onChangeText={setHeightFt}
                  placeholder="5"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>ft</Text>
                <TextInput
                  style={[styles.input, styles.smallInput]}
                  value={heightIn}
                  onChangeText={setHeightIn}
                  placeholder="10"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>in</Text>
              </View>
            )}

            {/* Weight */}
            <Text style={styles.label}>Weight</Text>
            {useMetric ? (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightKg}
                  onChangeText={setWeightKg}
                  placeholder="75"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>kg</Text>
              </View>
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightLbs}
                  onChangeText={setWeightLbs}
                  placeholder="165"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>lbs</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <ProgressDots total={6} current={1} style={styles.dots} />
            <TouchableOpacity
              style={[styles.btn, !canContinue && styles.btnDisabled]}
              onPress={handleContinue}
              disabled={!canContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.btnText}>Continue →</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.15)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  unitRow: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10, padding: 3, marginBottom: 24,
  },
  unitBtn: { flex: 1, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  unitBtnActive: { backgroundColor: '#fff' },
  unitBtnText: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
  unitBtnTextActive: { color: '#059669' },

  label: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },

  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: '#fff', marginBottom: 20,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  smallInput: { width: 80, marginBottom: 0 },
  unit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)', marginBottom: 20 },

  segmentRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  segBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: INPUT_BG, borderRadius: 12, paddingVertical: 14,
  },
  segBtnActive: { backgroundColor: '#fff' },
  segBtnText: { fontSize: 16, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  segBtnTextActive: { color: '#059669' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/athlete-stats.tsx"
git commit -m "feat: onboarding athlete stats screen (sex, age, height, weight)"
```

---

## Task 5: Athlete Activity Screen

**Files:**
- Create: `app/(onboarding)/athlete-activity.tsx`

- [ ] **Step 1: Create `app/(onboarding)/athlete-activity.tsx`**

```tsx
// app/(onboarding)/athlete-activity.tsx
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ACTIVITY_LABELS } from '@/src/utils/tdee';
import type { ActivityLevel } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

const ACTIVITY_ORDER: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];

const ACTIVITY_EMOJIS: Record<ActivityLevel, string> = {
  sedentary:   '🪑',
  light:       '🚶',
  moderate:    '🏋️',
  active:      '🏃',
  very_active: '⚡',
};

export default function AthleteActivityScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();
  const [selected, setSelected] = useState<ActivityLevel | undefined>(undefined);

  function handleContinue() {
    if (!selected) return;
    setData({ activityLevel: selected });
    router.push('/(onboarding)/athlete-goal');
  }

  return (
    <LinearGradient colors={['#059669', '#0d9488']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🏃</Text>
          <Text style={styles.title}>Activity Level</Text>
          <Text style={styles.subtitle}>How active are you on a typical week?</Text>

          {ACTIVITY_ORDER.map((level) => {
            const { label, description } = ACTIVITY_LABELS[level];
            const isSelected = selected === level;
            return (
              <TouchableOpacity
                key={level}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => setSelected(level)}
                activeOpacity={0.75}
              >
                <Text style={styles.cardEmoji}>{ACTIVITY_EMOJIS[level]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardLabel}>{label}</Text>
                  <Text style={styles.cardDesc}>{description}</Text>
                </View>
                {isSelected && (
                  <View style={styles.checkCircle}>
                    <Text style={{ color: '#059669', fontWeight: '800' }}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={2} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, !selected && styles.btnDisabled]}
            onPress={handleContinue}
            disabled={!selected}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Continue →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14,
    paddingVertical: 16, paddingHorizontal: 16, marginBottom: 10,
  },
  cardSelected: { backgroundColor: 'rgba(255,255,255,0.30)' },
  cardEmoji: { fontSize: 26 },
  cardLabel: { fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 2 },
  cardDesc: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 18 },
  checkCircle: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/athlete-activity.tsx"
git commit -m "feat: onboarding athlete activity level screen"
```

---

## Task 6: Athlete Goal Screen

**Files:**
- Create: `app/(onboarding)/athlete-goal.tsx`

- [ ] **Step 1: Create `app/(onboarding)/athlete-goal.tsx`**

```tsx
// app/(onboarding)/athlete-goal.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { GOAL_LABELS } from '@/src/utils/tdee';
import type { GoalType } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

const GOAL_ORDER: GoalType[] = ['lose_weight', 'maintain', 'gain_muscle'];

const GOAL_EMOJIS: Record<GoalType, string> = {
  lose_weight:  '📉',
  maintain:     '⚖️',
  gain_muscle:  '💪',
};

// Pace options in kg/week (negative for loss, positive for gain)
const LOSS_PACES  = [0.25, 0.5, 0.75, 1.0];
const GAIN_PACES  = [0.25, 0.5, 0.75, 1.0];

export default function AthleteGoalScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();

  const [goalType, setGoalType] = useState<GoalType | undefined>(undefined);
  const [pace, setPace] = useState<number | undefined>(undefined);
  const [targetWeightLbs, setTargetWeightLbs] = useState('');

  const needsPace = goalType === 'lose_weight' || goalType === 'gain_muscle';

  const canContinue = !!goalType && (!needsPace || pace !== undefined);

  function handleContinue() {
    if (!goalType) return;

    let weeklyGoalKg = 0;
    if (goalType === 'lose_weight' && pace) weeklyGoalKg = -pace;
    if (goalType === 'gain_muscle' && pace) weeklyGoalKg = pace;

    const targetLbs = parseFloat(targetWeightLbs);
    const targetWeight_kg =
      goalType === 'lose_weight' && !isNaN(targetLbs) && targetLbs > 0
        ? targetLbs / 2.20462
        : undefined;

    setData({ goalType, weeklyGoalKg, targetWeight_kg });
    router.push('/(onboarding)/athlete-results');
  }

  function selectGoal(type: GoalType) {
    setGoalType(type);
    setPace(undefined); // reset pace when goal changes
    setTargetWeightLbs('');
  }

  return (
    <LinearGradient colors={['#F97316', '#EF4444']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🎯</Text>
          <Text style={styles.title}>What's your goal?</Text>
          <Text style={styles.subtitle}>
            We'll adjust your calorie target to match.
          </Text>

          {/* Goal cards */}
          {GOAL_ORDER.map((type) => {
            const isSelected = goalType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => selectGoal(type)}
                activeOpacity={0.75}
              >
                <Text style={styles.cardEmoji}>{GOAL_EMOJIS[type]}</Text>
                <Text style={styles.cardLabel}>{GOAL_LABELS[type]}</Text>
                {isSelected && (
                  <View style={styles.checkCircle}>
                    <Text style={{ color: '#F97316', fontWeight: '800' }}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Pace selector — visible when lose or gain selected */}
          {needsPace && (
            <>
              <Text style={styles.sectionLabel}>Weekly pace</Text>
              <View style={styles.paceRow}>
                {(goalType === 'lose_weight' ? LOSS_PACES : GAIN_PACES).map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.paceBtn, pace === p && styles.paceBtnActive]}
                    onPress={() => setPace(p)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.paceBtnText, pace === p && styles.paceBtnTextActive]}>
                      {p} kg
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* Optional target weight — only for lose_weight */}
          {goalType === 'lose_weight' && (
            <>
              <Text style={styles.sectionLabel}>Target weight (optional)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={targetWeightLbs}
                  onChangeText={setTargetWeightLbs}
                  placeholder="e.g. 145"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>lbs</Text>
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={3} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, !canContinue && styles.btnDisabled]}
            onPress={handleContinue}
            disabled={!canContinue}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Continue →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.15)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: INPUT_BG, borderRadius: 14,
    paddingVertical: 18, paddingHorizontal: 18, marginBottom: 10,
  },
  cardSelected: { backgroundColor: 'rgba(255,255,255,0.30)' },
  cardEmoji: { fontSize: 26 },
  cardLabel: { flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' },
  checkCircle: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },

  sectionLabel: {
    fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 10,
  },
  paceRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  paceBtn: {
    flex: 1, backgroundColor: INPUT_BG, borderRadius: 10,
    paddingVertical: 12, alignItems: 'center',
  },
  paceBtnActive: { backgroundColor: '#fff' },
  paceBtnText: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  paceBtnTextActive: { color: '#F97316' },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: '#fff',
  },
  unit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#F97316', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/athlete-goal.tsx"
git commit -m "feat: onboarding athlete goal screen (type, pace, target weight)"
```

---

## Task 7: Athlete Results Screen

**Files:**
- Create: `app/(onboarding)/athlete-results.tsx`

- [ ] **Step 1: Create `app/(onboarding)/athlete-results.tsx`**

This screen computes the goal profile from context, displays it, then writes everything to Firestore on "Looks good!".

```tsx
// app/(onboarding)/athlete-results.tsx
import React, { useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, updateDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { buildGoalProfile, estimateWeeksToGoal } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

export default function AthleteResultsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data } = useOnboarding();
  const [saving, setSaving] = useState(false);

  // Build goal profile from onboarding context data
  const profile = useMemo(() => {
    const { sex, age, height_cm, weight_kg, activityLevel, goalType, weeklyGoalKg } = data;
    if (!sex || !age || !height_cm || !weight_kg || !activityLevel || !goalType) return null;
    return buildGoalProfile({
      sex,
      age,
      height_cm,
      weight_kg,
      activityLevel,
      goalType,
      weeklyGoalKg: weeklyGoalKg ?? 0,
    });
  }, [data]);

  // Estimated weeks to goal (only if lose/gain with a target weight)
  const weeksToGoal = useMemo(() => {
    if (!profile || !data.targetWeight_kg || !data.weight_kg || !data.weeklyGoalKg) return null;
    const weeks = estimateWeeksToGoal(data.weight_kg, data.targetWeight_kg, Math.abs(data.weeklyGoalKg));
    if (!isFinite(weeks)) return null;
    return Math.round(weeks);
  }, [profile, data]);

  async function handleSave() {
    if (!user?.id || !profile || !data.sex || !data.age || !data.height_cm || !data.weight_kg || !data.activityLevel || !data.goalType) return;
    setSaving(true);
    try {
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id), {
        sex: data.sex,
        age: data.age,
        height: data.height_cm,          // stored in cm, matching model field name
        weight: data.weight_kg,           // stored in kg, matching model field name
        activityLevel: data.activityLevel,
        goalType: data.goalType,
        weeklyGoalKg: data.weeklyGoalKg ?? 0,
        targetWeight: data.targetWeight_kg ?? null,
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.protein,
        carbsGoal: profile.carbs,
        fatGoal: profile.fat,
      });
      router.push('/(onboarding)/athlete-coach');
    } catch (err) {
      console.error('Results save error:', err);
      Alert.alert('Error', 'Failed to save your plan. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    // Shouldn't happen if navigation flows correctly, but handle gracefully
    return (
      <LinearGradient colors={['#7C3AED', '#0EA5E9']} style={styles.gradient}>
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 16 }}>Something went wrong. Please go back.</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#7C3AED', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.emoji}>✨</Text>
          <Text style={styles.title}>Your Plan is Ready</Text>
          <Text style={styles.subtitle}>Based on your stats, here's your daily target:</Text>

          {/* Calorie goal */}
          <View style={styles.calCard}>
            <Text style={styles.calNumber}>{profile.calorieGoal.toLocaleString()}</Text>
            <Text style={styles.calUnit}>KCAL / DAY</Text>
          </View>

          {/* Macro pills */}
          <View style={styles.macroRow}>
            <MacroPill value={profile.protein} label="Protein" />
            <MacroPill value={profile.carbs} label="Carbs" />
            <MacroPill value={profile.fat} label="Fat" />
          </View>

          {/* Estimated timeline */}
          {weeksToGoal !== null && (
            <View style={styles.timelineCard}>
              <Text style={styles.timelineIcon}>🏁</Text>
              <Text style={styles.timelineText}>
                Estimated{' '}
                <Text style={{ fontWeight: '800' }}>{weeksToGoal} weeks</Text>
                {' '}to reach your goal
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={4} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#7C3AED" />
              : <Text style={styles.btnText}>Looks good! →</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function MacroPill({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.macroPill}>
      <Text style={styles.macroValue}>{value}g</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  calCard: {
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20,
    paddingVertical: 28, alignItems: 'center', marginBottom: 16,
  },
  calNumber: { fontSize: 56, fontWeight: '900', color: '#fff', letterSpacing: -2 },
  calUnit: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.65)', letterSpacing: 1.5, marginTop: 4 },

  macroRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  macroPill: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 14, paddingVertical: 14, alignItems: 'center',
  },
  macroValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  macroLabel: { fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 },

  timelineCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 14, padding: 16,
  },
  timelineIcon: { fontSize: 22 },
  timelineText: { flex: 1, fontSize: 15, color: 'rgba(255,255,255,0.85)', lineHeight: 22 },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#7C3AED', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/athlete-results.tsx"
git commit -m "feat: onboarding athlete results screen (plan reveal + Firestore save)"
```

---

## Task 8: Athlete Coach Connect Screen

**Files:**
- Create: `app/(onboarding)/athlete-coach.tsx`

- [ ] **Step 1: Create `app/(onboarding)/athlete-coach.tsx`**

```tsx
// app/(onboarding)/athlete-coach.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { ProgressDots } from './_layout';

interface CoachPreview {
  coachId: string;
  coachName: string;
}

export default function AthleteCoachScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [code, setCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [coach, setCoach] = useState<CoachPreview | null>(null);
  const [codeError, setCodeError] = useState('');
  const [saving, setSaving] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Real-time validation: look up invite code 600ms after user stops typing
  useEffect(() => {
    setCoach(null);
    setCodeError('');
    if (code.length < 8) {
      setValidating(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    setValidating(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const db = getDb();
        const snap = await getDoc(doc(db, 'inviteCodes', code.toUpperCase()));
        if (snap.exists()) {
          const { coachId, coachName } = snap.data();
          setCoach({ coachId, coachName: coachName || 'Your Coach' });
          setCodeError('');
        } else {
          setCoach(null);
          setCodeError('Code not found. Check and try again.');
        }
      } catch {
        setCodeError('Could not look up code. Check your connection.');
      } finally {
        setValidating(false);
      }
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [code]);

  async function finishOnboarding(coachId?: string) {
    if (!user?.id) return;
    setSaving(true);
    try {
      const db = getDb();
      const update: Record<string, unknown> = { onboardingComplete: true };
      if (coachId) update.coachId = coachId;
      await updateDoc(doc(db, 'users', user.id), update);
      // Root gate re-evaluates on next auth state — navigate directly to tabs
      router.replace('/(tabs)');
    } catch (err) {
      console.error('Onboarding complete error:', err);
      Alert.alert('Error', 'Failed to finish setup. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <LinearGradient colors={['#1e293b', '#334155']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🤝</Text>
          <Text style={styles.title}>Connect with a Coach</Text>
          <Text style={styles.subtitle}>
            Have an invite code? Enter it below, or find a coach in Discover.
          </Text>

          {/* Invite code input */}
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase())}
              placeholder="e.g. FCAB3X7Z"
              placeholderTextColor="rgba(255,255,255,0.35)"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
            />
            {validating && (
              <ActivityIndicator
                size="small"
                color="rgba(255,255,255,0.6)"
                style={styles.inputSpinner}
              />
            )}
          </View>

          {!!codeError && <Text style={styles.errorText}>{codeError}</Text>}

          {/* Coach preview card */}
          {coach && (
            <View style={styles.coachCard}>
              <View style={styles.coachAvatar}>
                <Text style={{ fontSize: 22 }}>👤</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.coachName}>{coach.coachName}</Text>
                <Text style={styles.coachSub}>Coach connected</Text>
              </View>
            </View>
          )}

          {/* Browse Discover CTA */}
          <TouchableOpacity
            style={styles.discoverCard}
            onPress={() => finishOnboarding()}
            disabled={saving}
            activeOpacity={0.75}
          >
            <View style={styles.coachAvatar}>
              <Text style={{ fontSize: 22 }}>🔍</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.coachName}>Browse Discover →</Text>
              <Text style={styles.coachSub}>Find certified coaches near you</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={5} style={styles.dots} />

          {/* Connect button — only shown when valid code is entered */}
          {coach && (
            <TouchableOpacity
              style={[styles.btn, saving && styles.btnDisabled]}
              onPress={() => finishOnboarding(coach.coachId)}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving
                ? <ActivityIndicator color="#1e293b" />
                : <Text style={styles.btnText}>Connect with {coach.coachName} →</Text>
              }
            </TouchableOpacity>
          )}

          {/* Skip link */}
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => finishOnboarding()}
            disabled={saving}
            activeOpacity={0.6}
          >
            <Text style={styles.skipText}>Skip — I'll do this later</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.10)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  inputWrapper: { position: 'relative', marginBottom: 8 },
  input: {
    backgroundColor: INPUT_BG, borderRadius: 14,
    paddingHorizontal: 18, paddingVertical: 16,
    fontSize: 20, color: '#fff', fontWeight: '700', letterSpacing: 2,
    textAlign: 'center',
  },
  inputSpinner: { position: 'absolute', right: 16, top: 16 },
  errorText: { color: '#FCA5A5', fontSize: 13, textAlign: 'center', marginBottom: 12, fontWeight: '500' },

  coachCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14,
    padding: 16, marginTop: 12, marginBottom: 4,
  },
  discoverCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: INPUT_BG, borderRadius: 14,
    padding: 16, marginTop: 12,
  },
  coachAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  coachName: { fontSize: 15, fontWeight: '700', color: '#fff', marginBottom: 2 },
  coachSub: { fontSize: 13, color: 'rgba(255,255,255,0.55)' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: {
    backgroundColor: '#fff', borderRadius: 16,
    paddingVertical: 18, alignItems: 'center', marginBottom: 14,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#1e293b', fontSize: 17, fontWeight: '800' },
  skipBtn: { alignItems: 'center', paddingVertical: 8 },
  skipText: { color: 'rgba(255,255,255,0.55)', fontSize: 14, fontWeight: '600' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/athlete-coach.tsx"
git commit -m "feat: onboarding athlete coach connect screen (invite code + skip)"
```

---

## Task 9: Coach Profile Screen

**Files:**
- Create: `app/(onboarding)/coach-profile.tsx`

- [ ] **Step 1: Create `app/(onboarding)/coach-profile.tsx`**

```tsx
// app/(onboarding)/coach-profile.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COACH_SPECIALTIES } from '@/src/utils/coachData';
import { useOnboarding, ProgressDots } from './_layout';

export default function CoachProfileScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();

  const [bio, setBio] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [hourlyRateStr, setHourlyRateStr] = useState('');

  function toggleSpecialty(s: string) {
    setSpecialties((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  function handleContinue() {
    const hourlyRate = hourlyRateStr ? parseFloat(hourlyRateStr) : undefined;
    setData({ bio: bio.trim(), specialties, hourlyRate });
    router.push('/(onboarding)/coach-discover');
  }

  return (
    <LinearGradient colors={['#059669', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.emoji}>🏆</Text>
            <Text style={styles.title}>Your Coaching Profile</Text>
            <Text style={styles.subtitle}>
              Help athletes understand your experience and approach. All fields are optional.
            </Text>

            {/* Bio */}
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell athletes about your experience and approach..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />

            {/* Hourly Rate */}
            <Text style={styles.label}>Hourly Rate (USD)</Text>
            <View style={styles.rateRow}>
              <Text style={styles.rateCurrency}>$</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={hourlyRateStr}
                onChangeText={setHourlyRateStr}
                placeholder="75"
                placeholderTextColor="rgba(255,255,255,0.4)"
                keyboardType="numeric"
              />
              <Text style={styles.rateUnit}>/hr</Text>
            </View>

            {/* Specialties */}
            <Text style={styles.label}>Specialties</Text>
            <Text style={styles.labelHint}>Select all that apply</Text>
            <View style={styles.chipGrid}>
              {COACH_SPECIALTIES.map((s) => {
                const active = specialties.includes(s);
                return (
                  <TouchableOpacity
                    key={s}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleSpecialty(s)}
                    activeOpacity={0.7}
                  >
                    {active && <Ionicons name="checkmark" size={12} color="#059669" />}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <ProgressDots total={3} current={1} style={styles.dots} />
            <TouchableOpacity
              style={styles.btn}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.btnText}>Continue →</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.15)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  label: {
    fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
  },
  labelHint: { fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: -4, marginBottom: 10 },

  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: '#fff', marginBottom: 20,
  },
  textArea: { height: 120, textAlignVertical: 'top', marginBottom: 20 },

  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  rateCurrency: { fontSize: 22, fontWeight: '700', color: '#fff' },
  rateUnit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: INPUT_BG, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  chipActive: { backgroundColor: '#fff' },
  chipText: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  chipTextActive: { color: '#059669' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/coach-profile.tsx"
git commit -m "feat: onboarding coach profile screen (bio, specialties, rate)"
```

---

## Task 10: Coach Discover Screen

**Files:**
- Create: `app/(onboarding)/coach-discover.tsx`

- [ ] **Step 1: Create `app/(onboarding)/coach-discover.tsx`**

This is the final screen for coaches — saves all collected coach data + sets `onboardingComplete: true`.

```tsx
// app/(onboarding)/coach-discover.tsx
import React, { useState } from 'react';
import {
  View, Text, Switch, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { generateInviteCode } from '@/src/utils/coachData';
import { useOnboarding, ProgressDots } from './_layout';

export default function CoachDiscoverScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data } = useOnboarding();

  const inviteCode = user?.id ? generateInviteCode(user.id) : '';

  const [isDiscoverable, setIsDiscoverable] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleToggle(value: boolean) {
    setIsDiscoverable(value);
    // If turning on discoverability, write the invite code record immediately
    // so athletes can find the code as soon as the coach saves
    if (value && user?.id && inviteCode) {
      try {
        const db = getDb();
        await setDoc(
          doc(db, 'inviteCodes', inviteCode),
          { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
          { merge: true },
        );
      } catch (err) {
        console.error('Invite code write error:', err);
        // Non-fatal: will be written again on final save
      }
    }
  }

  async function handleSave() {
    if (!user?.id) return;
    setSaving(true);
    try {
      const db = getDb();

      // Write coach profile fields + onboardingComplete
      await updateDoc(doc(db, 'users', user.id), {
        bio: data.bio ?? '',
        specialties: data.specialties ?? [],
        hourlyRate: data.hourlyRate ?? null,
        isDiscoverable,
        onboardingComplete: true,
      });

      // Ensure invite code record exists (idempotent)
      if (inviteCode) {
        await setDoc(
          doc(db, 'inviteCodes', inviteCode),
          { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
          { merge: true },
        );
      }

      router.replace('/(tabs)');
    } catch (err) {
      console.error('Coach discover save error:', err);
      Alert.alert('Error', 'Failed to save your profile. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <LinearGradient colors={['#059669', '#0d9488']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.emoji}>🌍</Text>
          <Text style={styles.title}>Get Discovered</Text>
          <Text style={styles.subtitle}>
            Let athletes searching for coaches find your profile.
          </Text>

          {/* Discoverability toggle */}
          <View style={styles.toggleCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Appear in Discover</Text>
              <Text style={styles.toggleDesc}>
                Athletes searching for coaches will be able to find your profile and send you a connection request.
              </Text>
            </View>
            <Switch
              value={isDiscoverable}
              onValueChange={handleToggle}
              trackColor={{ false: 'rgba(255,255,255,0.2)', true: 'rgba(255,255,255,0.6)' }}
              thumbColor="#fff"
            />
          </View>

          {/* Invite code display */}
          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>Your Invite Code</Text>
            <Text style={styles.codeValue}>{inviteCode || '—'}</Text>
            <Text style={styles.codeHint}>
              Share this code directly with athletes. They enter it on their final onboarding screen.
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={3} current={2} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#059669" />
              : <Text style={styles.btnText}>Save &amp; Start Coaching →</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  toggleCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16,
    padding: 20, marginBottom: 16,
  },
  toggleLabel: { fontSize: 17, fontWeight: '700', color: '#fff', marginBottom: 4 },
  toggleDesc: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 19 },

  codeCard: {
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16,
    padding: 20, alignItems: 'center',
  },
  codeLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  codeValue: { fontSize: 28, fontWeight: '900', color: '#fff', letterSpacing: 3, marginBottom: 10 },
  codeHint: { fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 19 },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(onboarding)/coach-discover.tsx"
git commit -m "feat: onboarding coach discover screen (discoverability + final save)"
```

---

## Verification Checklist

After all tasks are complete, verify each scenario manually on a device or simulator:

- [ ] **V1 — New athlete signup:** Sign up with `role: 'athlete'` → lands on `/(onboarding)/welcome`, not `/(tabs)`. Tap through all 6 screens successfully.
- [ ] **V2 — Personalized goal:** After completing athlete onboarding → athlete home shows personalized calorie ring (not "0 / 2,000"). Check Firestore `users/{uid}` has `calorieGoal`, `proteinGoal`, `carbsGoal`, `fatGoal`, `onboardingComplete: true`.
- [ ] **V3 — Skip coach connection:** On Screen 6, tap "Skip — I'll do this later" → `onboardingComplete: true` in Firestore, lands on `/(tabs)`.
- [ ] **V4 — Valid invite code:** Enter a valid code on Screen 6 → coach name preview appears. Tap "Connect" → `coachId` set on user, `onboardingComplete: true`.
- [ ] **V5 — New coach signup:** Sign up with `role: 'coach'` → sees 3-screen coach path (welcome → profile → discover).
- [ ] **V6 — Coach profile saved:** Complete coach onboarding → Firestore `users/{uid}` has `bio`, `specialties`, `hourlyRate`, `isDiscoverable`, `onboardingComplete: true`.
- [ ] **V7 — Existing onboarded user:** Sign out, sign back in → goes directly to `/(tabs)`, never sees onboarding.
- [ ] **V8 — TypeScript:** `npx tsc --noEmit` passes with zero errors.
