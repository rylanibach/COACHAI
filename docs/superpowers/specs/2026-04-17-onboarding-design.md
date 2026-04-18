# Onboarding Flow — Design Spec
**Date:** 2026-04-17  
**Status:** Approved

---

## Problem

New users sign up and land directly on the home screen with no goal set, no coach connected, and no guidance. Athletes see a blank calorie ring ("0 / 2,000 kcal") and coaches see an empty client list. Without a structured first-run experience, most users churn before they understand the app's value.

## Goal

Force every new user through a role-appropriate onboarding flow before they can access the main app. Athletes complete a personalized TDEE/goal setup. Coaches complete their public profile. Coach connection for athletes is offered but skippable.

---

## Architecture

### Route Group

A new dedicated route group `app/(onboarding)/` sits alongside `(auth)` and `(tabs)`. It has no tab bar — full-screen, uninterrupted experience.

### Gate Logic (`app/_layout.tsx`)

The root layout gets a **third routing branch**:

```
No user                    → /(auth)/sign-in
User + !onboardingComplete → /(onboarding)/welcome
User + onboardingComplete  → /(tabs)
```

This is checked on every auth state change. Once `onboardingComplete` is set to `true` in Firestore, the user is never routed to onboarding again.

### Onboarding Layout (`app/(onboarding)/_layout.tsx`)

- Plain `<Stack>` with `headerShown: false` on all screens
- No tab bar, no back gesture on welcome screen
- Full-screen gradient style (emerald-to-sky-blue, matching app brand)

---

## Visual Style

Full-screen gradient background per screen. Gradient color shifts slightly to signal progression:
- Screens 1–2: `#059669 → #0EA5E9` (primary green-to-blue)
- Screen 3: `#059669 → #0d9488` (teal)
- Screen 4: `#F97316 → #EF4444` (orange, goal selection)
- Screen 5: `#7C3AED → #0EA5E9` (purple, results reveal)
- Screen 6: `#1e293b → #334155` (dark, coach connection)

Progress shown as animated dot indicators at the bottom of each screen (pill dot = current, filled dot = done, dim dot = upcoming).

---

## Data Model

### `src/models/index.ts` — one new field on `User`

```typescript
onboardingComplete?: boolean;  // undefined/false = not yet complete
```

All other fields collected during onboarding (`sex`, `age`, `height`, `weight`, `activityLevel`, `goalType`, `weeklyGoalKg`, `targetWeight`, `calorieGoal`, `proteinGoal`, `carbsGoal`, `fatGoal`, `bio`, `specialties`, `hourlyRate`, `isDiscoverable`) already exist on the User model.

### Firestore writes

- Athlete stats + goals saved via single `updateDoc` on the results screen (Screen 5)
- `onboardingComplete: true` saved on the final screen of each path (athlete: Screen 6, coach: Screen 4)
- Invite code lookup: `getDoc(doc(db, 'inviteCodes', code))` to validate and resolve `coachId`

---

## Athlete Flow — 6 Screens

### Screen 1: Welcome (`app/(onboarding)/welcome.tsx`)
- Personalized: "Hey, {firstName}! 👋"
- Subtitle: "Let's build your personalized fitness plan. It only takes 2 minutes."
- Single CTA: "Let's go →"
- Role-aware: coaches see "Let's set up your coaching profile."
- Routes to `athlete-stats` or `coach-profile` based on `user.role`

### Screen 2: Body Stats (`app/(onboarding)/athlete-stats.tsx`)
- Sex toggle: Male / Female (two-button segment control)
- Age: numeric input
- Height: ft + in inputs with small "cm" toggle button (same pattern as `edit-profile.tsx`)
- Weight: lbs input with "kg" toggle button
- All stored in local state; NOT saved to Firestore yet (saved in bulk on Screen 5)
- CTA: "Continue →" (disabled until all four fields are filled: sex, age, height, weight — all are required inputs for `calculateBMR()`)

### Screen 3: Activity Level (`app/(onboarding)/athlete-activity.tsx`)
- 5 selectable cards using `ACTIVITY_LABELS` from `src/utils/tdee.ts`
- Each card: emoji icon + label + description
- Single-select; selection highlighted with white semi-transparent background
- CTA: "Continue →" (disabled until selection made)

### Screen 4: Goal Type (`app/(onboarding)/athlete-goal.tsx`)
- 3 goal cards: Lose Weight / Maintain Weight / Gain Muscle (uses `GOAL_LABELS` from `tdee.ts`)
- If Lose or Gain selected: animated pace buttons appear (0.25 / 0.5 / 0.75 / 1.0 kg/week)
- If Lose selected: optional target weight input appears below pace
- State held locally
- CTA: "Continue →"

### Screen 5: Your Plan (`app/(onboarding)/athlete-results.tsx`)
- Calls `buildGoalProfile()` from `src/utils/tdee.ts` with collected stats
- Displays: calorie goal (large), macro targets (protein / carbs / fat pills)
- If goal is lose/gain: shows "Estimated {X} weeks to goal"
- **On "Looks good! →"**: single `updateDoc` writes all goal fields + body stats to `users/{uid}`
- Routes to `athlete-coach`

### Screen 6: Connect Coach (`app/(onboarding)/athlete-coach.tsx`)
- Invite code input with real-time validation (looks up `inviteCodes/{code}` in Firestore)
- If valid code entered: shows coach name + "Connect" button
- "Or browse Discover →" CTA (navigates to `/(tabs)/discover` after setting `onboardingComplete: true`)
- **Both paths** (connect OR skip) write `onboardingComplete: true` to Firestore before navigating
- "Skip — I'll do this later" link at bottom

---

## Coach Flow — 4 Screens

### Screen 1: Welcome (shared `welcome.tsx`)
- Same screen, role-aware text: "Let's set up your coaching profile."
- Routes to `coach-profile`

### Screen 2: Coach Profile (`app/(onboarding)/coach-profile.tsx`)
- Bio: multiline text input (placeholder: "Tell athletes about your experience and approach...")
- Specialties: chip grid using `COACH_SPECIALTIES` constant (extracted from `edit-profile.tsx` to `src/utils/coachData.ts`)
- Hourly Rate: numeric input with "$" prefix and "/hr" suffix
- All fields optional individually, but user must tap "Continue" to advance
- CTA: "Continue →"

### Screen 3: Discoverability (`app/(onboarding)/coach-discover.tsx`)
- Large toggle: "Appear in Discover"
- Explanation: "Athletes searching for coaches will be able to find your profile and send you a request."
- Invite code displayed (generated from UID via `generateInviteCode()`)
- If toggle ON: creates/updates `inviteCodes/{code}` doc in Firestore
- **"Save & Start Coaching" button**:
  - Saves bio, specialties, hourlyRate, isDiscoverable to `users/{uid}`
  - Sets `onboardingComplete: true`
  - Navigates to `/(tabs)`

---

## Shared Utilities to Extract

Two functions currently inlined in Settings screens need to move to shared locations so onboarding can import them cleanly:

| Function | Current location | New location |
|----------|-----------------|--------------|
| `generateInviteCode(uid)` | `app/(tabs)/settings/index.tsx` | `src/utils/coachData.ts` |
| `COACH_SPECIALTIES` array | `app/(tabs)/settings/edit-profile.tsx` | `src/utils/coachData.ts` |

Both original files will import from the new shared location — no behavior change.

---

## Files to Create

```
app/(onboarding)/
  _layout.tsx          Stack with headerShown: false
  welcome.tsx          Role-aware welcome (shared by both paths)
  athlete-stats.tsx    Body stats (sex, age, height, weight)
  athlete-activity.tsx Activity level selection
  athlete-goal.tsx     Goal type + pace + target weight
  athlete-results.tsx  Calculated plan + save to Firestore
  athlete-coach.tsx    Invite code + skip (sets onboardingComplete)
  coach-profile.tsx    Bio + specialties + rate
  coach-discover.tsx   Discoverability toggle + save (sets onboardingComplete)

src/utils/
  coachData.ts         COACH_SPECIALTIES, generateInviteCode (shared)
```

## Files to Modify

```
app/_layout.tsx                      Add third routing branch for onboarding
src/models/index.ts                  Add onboardingComplete?: boolean to User
app/(tabs)/settings/index.tsx        Import generateInviteCode from coachData.ts
app/(tabs)/settings/edit-profile.tsx Import COACH_SPECIALTIES from coachData.ts
```

---

## Navigation Flow

```
sign-up → /(onboarding)/welcome
                │
         role === 'athlete'
                │
    ┌───────────▼───────────┐
    │     athlete-stats     │
    └───────────┬───────────┘
    ┌───────────▼───────────┐
    │   athlete-activity    │
    └───────────┬───────────┘
    ┌───────────▼───────────┐
    │    athlete-goal       │
    └───────────┬───────────┘
    ┌───────────▼───────────┐
    │   athlete-results     │ ← saves stats + goals to Firestore
    └───────────┬───────────┘
    ┌───────────▼───────────┐
    │   athlete-coach       │ ← sets onboardingComplete: true
    └───────────┬───────────┘
           /(tabs)

         role === 'coach'
                │
    ┌───────────▼───────────┐
    │    coach-profile      │
    └───────────┬───────────┘
    ┌───────────▼───────────┐
    │   coach-discover      │ ← saves profile + sets onboardingComplete: true
    └───────────┬───────────┘
           /(tabs)
```

---

## Verification

1. New athlete signup → routed to `/(onboarding)/welcome`, not `/(tabs)`
2. Complete all 6 athlete screens → lands on athlete home with calorie ring showing personalized goal (not "0 / 2,000")
3. Skip coach connection → `onboardingComplete: true` in Firestore, coach connection skipped cleanly
4. Enter valid invite code → `coachId` set on user, coach connected
5. New coach signup → 4-screen coach path, not athlete path
6. Complete coach onboarding → `bio`, `specialties`, `hourlyRate`, `isDiscoverable` saved in Firestore
7. Existing user (already onboarded) → never sees onboarding screens on subsequent logins
8. `npx tsc --noEmit` passes with zero errors
