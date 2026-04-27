# Workout Program Builder Design

**Date:** 2026-04-27
**Feature:** Multi-week workout program builder for coaches + program-following experience for athletes
**Status:** Approved

---

## Overview

Coaches build reusable multi-week training programs (structured as weeks → days → exercises with full prescription: sets, reps, target weight). Programs are saved as templates in a library and assigned to one or more clients with a start date. Athletes see a "Today's Workout" card on their home screen when a program is active. They can log sessions manually as always, or tap "Start Workout" to pre-fill the log from their program's prescription. Missed days leave a gap in `completedDays` — the app never forces catch-up.

---

## Architecture

### Data Flow

```
programs/{programId}           — coach-owned reusable template
programAssignments/{id}        — links a program to a client with a start date
workouts/{id}                  — existing WorkoutLog, gains optional programDayRef field
```

### New Hooks

- **`usePrograms(coachId)`** — CRUD for program templates; also provides `assignProgram` and `getAssignment(athleteId)`
- **`useTodayWorkout(athleteId)`** — reads the athlete's active assignment, computes today's day key (e.g. `w3d1`) based on `startDate` + elapsed days, returns prescribed exercises or `null`

### Existing hooks touched

- **`useWorkouts`** — `logWorkout` already accepts arbitrary fields; `programDayRef` passes through naturally

---

## Data Model

### New: `Program` (`programs/{programId}`)

```typescript
export interface ProgramExercise {
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
}

export interface ProgramDay {
  dayNumber: number;     // 1-based within the week
  label: string;         // e.g. "Push Day", "Leg Day", "Full Body A"
  exercises: ProgramExercise[];
}

export interface ProgramWeek {
  weekNumber: number;    // 1-based
  days: ProgramDay[];
}

export interface Program {
  id: string;
  coachId: string;
  name: string;          // e.g. "8-Week Beginner Strength"
  durationWeeks: number;
  weeks: ProgramWeek[];
  createdAt: Date;
  updatedAt: Date;
}
```

### New: `ProgramAssignment` (`programAssignments/{assignmentId}`)

```typescript
export type AssignmentStatus = 'active' | 'completed' | 'cancelled';

export interface ProgramAssignment {
  id: string;
  programId: string;
  coachId: string;
  clientId: string;          // athlete's user ID
  startDate: Date;
  status: AssignmentStatus;
  completedDays: string[];   // day keys e.g. ["w1d1", "w1d2", "w2d1"]
  createdAt: Date;
}
```

### Modified: `WorkoutLog` (`src/models/index.ts`)

One new optional field:

```typescript
programDayRef?: string;   // e.g. "w3d1" — set when logged from a program session
```

---

## New Files

### `app/(tabs)/clients/programs.tsx`
Coach's program library. Lists all programs owned by the coach (`coachId == user.id`). Shows program name, duration, and number of assigned clients. "+" button → `programs/new.tsx`. Tapping a program → `programs/[id].tsx`.

### `app/(tabs)/clients/programs/new.tsx`
Create program form. Fields: name (text), duration in weeks (number picker 1–52). On save → creates `programs` doc → navigates to `programs/[id].tsx` to start adding weeks/days.

### `app/(tabs)/clients/programs/[id].tsx`
Program detail / editor. Shows all weeks as collapsible sections. Each week lists its days. Tapping a day → `programs/[id]/week/[weekNum]/day/[dayNum].tsx`. "Add Day" button within each week. "Add Week" at the bottom (up to `durationWeeks`). Header has "Assign to Client" button → opens client picker sheet → calls `assignProgram`.

### `app/(tabs)/clients/programs/[id]/week/[weekNum]/day/[dayNum].tsx`
Day editor. Shows the day label field and the exercise list. Each exercise row: name, sets, reps, weightKg. "Add Exercise" appends a new row. Reorder via drag handle. Delete via swipe. Saves automatically on back navigation (or explicit save button).

### `src/hooks/usePrograms.ts`

```typescript
export function usePrograms(coachId: string) {
  programs: Program[]
  loading: boolean
  createProgram(name: string, durationWeeks: number): Promise<string>   // returns programId
  updateProgram(programId: string, updates: Partial<Program>): Promise<void>
  deleteProgram(programId: string): Promise<void>
  assignProgram(programId: string, clientId: string, startDate: Date): Promise<void>
  getAssignment(clientId: string): ProgramAssignment | undefined
}
```

### `src/hooks/useTodayWorkout.ts`

```typescript
export function useTodayWorkout(athleteId: string) {
  assignment: ProgramAssignment | null
  program: Program | null
  todayDayKey: string | null        // e.g. "w3d1" or null (rest day / no program)
  todayDay: ProgramDay | null       // the ProgramDay for today, or null
  isRestDay: boolean
  weekNumber: number                // current week number in program (1-based)
  loading: boolean
}
```

Computes `todayDayKey` by:
1. Finding the athlete's `active` assignment
2. `elapsedDays = floor((today - startDate) / 86400000)`
3. `weekIndex = floor(elapsedDays / 7)` → `weekNumber = weekIndex + 1`
4. `dayOfWeek = elapsedDays % 7` → look up `program.weeks[weekIndex].days` for a day with matching `dayNumber == dayOfWeek + 1`
5. If no matching day → `isRestDay = true`

---

## Modified Files

### `app/(tabs)/athlete-home.tsx`
Add `useTodayWorkout(user.id)` call. Insert `TodayWorkoutCard` component near the top of the ScrollView (after the greeting header, before the quick-action buttons). Card is not rendered when `todayDay === null` and `!isRestDay`. Rest day shows a lighter "Rest Day 🛌" variant.

**`TodayWorkoutCard` content:**
- Heading: "💪 Today · Week {weekNumber} · {todayDay.label}"
- Exercise preview: first 3 exercise names (e.g. "Bench Press · Squat · Deadlift")
- "Start Workout" button → navigates to `/(tabs)/workout/log` with route params: `{ programId, weekNum, dayNum, prefill: true }`
- "Skip" link → marks the day skipped (does not add to `completedDays`) and dismisses the card for the session

### `app/(tabs)/workout/index.tsx`
When athlete has an active program, show a slim progress banner below the header:

```
Week 3 of 8  ▓▓▓▓▓▓░░░░░░░░░░  37%
```

Banner only shown when `assignment.status === 'active'`. When program completes, replace banner with a one-time "🎉 Program Complete!" card (dismissed on tap, sets a `programCompleteBannerSeen` local flag).

### `app/(tabs)/workout/log.tsx`
Accept optional route params `prefill`, `programId`, `weekNum`, `dayNum`. When `prefill === 'true'`:
- Pre-populate `exercises` state from the program day's `ProgramExercise[]`
- Each set is pre-filled with the prescribed `reps` and `weightKg` and `completed: false`
- Add a "Mark Program Day Complete" button alongside the existing "Save Workout" button
- "Mark Program Day Complete" saves the workout AND appends `w{weekNum}d{dayNum}` to `assignment.completedDays` in Firestore
- "Save Workout" (existing) saves normally without updating the assignment — athlete can save a manual variation without marking the program day done

### `app/(tabs)/clients/[id].tsx` (client profile)
Add "Active Program" section below the existing client stats. Shows:
- Program name + current week (e.g. "8-Week Beginner Strength · Week 3 of 8")
- Completion progress bar (`completedDays.length / totalDays * 100`)
- "Assign Program" button if no active program → opens program picker sheet
- "View Program" button if active → navigates to `programs/[id].tsx`

---

## Navigation

### New routes registered in `app/(tabs)/clients/_layout.tsx`
```
programs                    — program library
programs/new                — create program
programs/[id]               — program detail/editor
programs/[id]/week/[weekNum]/day/[dayNum]  — day editor
```

### Deep link from TodayWorkoutCard
```typescript
router.push({
  pathname: '/(tabs)/workout/log',
  params: { prefill: 'true', programId, weekNum: String(weekNumber), dayNum: String(todayDay.dayNumber) }
})
```

---

## Firestore Security Rules

```
match /programs/{programId} {
  allow read: if request.auth != null;   // athletes need to read their assigned program
  allow create, update, delete: if request.auth.uid == resource.data.coachId
                                  || request.auth.uid == request.resource.data.coachId;
}

match /programAssignments/{assignmentId} {
  allow read: if request.auth.uid == resource.data.coachId
               || request.auth.uid == resource.data.clientId;
  allow create: if request.auth.uid == request.resource.data.coachId;
  allow update: if request.auth.uid == resource.data.coachId
               || request.auth.uid == resource.data.clientId;
}
```

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| No active program | `TodayWorkoutCard` not rendered; no error shown |
| Rest day (no session scheduled) | Card shows "Rest Day 🛌" variant |
| Missed day | Gap in `completedDays`; no forced catch-up; coach sees incomplete |
| Program ends | Assignment status → `completed`; banner disappears; one-time completion card shown |
| Coach edits live program | Athletes immediately see updated prescription (template is read live, not copied on assign) |
| Firestore save failure on "Mark Complete" | Alert user; stay on log screen; workout not marked done |
| Firestore save failure on workout log | Existing error handling in `log.tsx` unchanged |

---

## Implementation Order

1. `src/models/index.ts` — add `Program`, `ProgramWeek`, `ProgramDay`, `ProgramExercise`, `ProgramAssignment` types; add `programDayRef` to `WorkoutLog`
2. `firestore.rules` — add rules for `programs` and `programAssignments`
3. `src/hooks/usePrograms.ts` — CRUD + assign
4. `src/hooks/useTodayWorkout.ts` — active assignment + today's day computation
5. `app/(tabs)/clients/_layout.tsx` — register new program routes
6. `app/(tabs)/clients/programs.tsx` — program library list
7. `app/(tabs)/clients/programs/new.tsx` — create program form
8. `app/(tabs)/clients/programs/[id].tsx` — program detail / editor
9. `app/(tabs)/clients/programs/[id]/week/[weekNum]/day/[dayNum].tsx` — day editor
10. `app/(tabs)/clients/[id].tsx` — add Active Program section
11. `app/(tabs)/athlete-home.tsx` — add TodayWorkoutCard
12. `app/(tabs)/workout/index.tsx` — add program progress banner
13. `app/(tabs)/workout/log.tsx` — accept prefill params, add "Mark Program Day Complete" button

---

## Verification Checklist

- [ ] Coach creates a program with 2+ weeks and multiple days per week
- [ ] Coach assigns program to a client with a start date
- [ ] Athlete's home screen shows "Today's Workout" card with correct day label and exercises
- [ ] Tapping "Start Workout" opens log screen pre-filled with prescribed exercises
- [ ] "Mark Program Day Complete" saves workout + updates `completedDays` in Firestore
- [ ] "Save Workout" (without marking complete) saves normally, does not update assignment
- [ ] Skipping a day dismisses the card without updating `completedDays`
- [ ] Progress banner on workout tab shows correct week and percentage
- [ ] Coach's client profile shows Active Program section with correct progress
- [ ] After program duration expires, assignment status → `completed`, card disappears
- [ ] Rest day shows rest day card variant, not an exercise card
- [ ] Editing a program template immediately reflects in active athlete's today card
- [ ] `npx tsc --noEmit` clean
- [ ] All existing tests pass
