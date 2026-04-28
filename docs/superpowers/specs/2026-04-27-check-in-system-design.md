# Check-in System Design

**Date:** 2026-04-27
**Feature:** Weekly athlete check-in form with coach dashboard and reply
**Status:** Approved

---

## Overview

Athletes submit a fixed-field weekly check-in (weight, sleep, energy, stress, notes). The coach sees all client check-ins in a rolling dashboard, receives a push notification when one is submitted, and can leave a text reply. Athletes are reminded every Monday via push notification and see a dismissible card on their home screen until they submit.

No photos in this version. Progress photos ship later as a standalone feature (roadmap item 5).

---

## Architecture

### Data Flow

```
checkIns/{checkInId}          — one document per athlete per week
User.notificationPrefs.check_in  — athlete opt-out flag
functions/src/index.ts        — onNewCheckIn trigger + onWeeklyCheckInReminder schedule
```

### New Hooks

- **`useAthleteCheckIn(athleteId)`** — subscribes to the athlete's check-ins ordered by `weekStart` desc; derives `thisWeekCheckIn` by comparing `weekStart` to the current Monday midnight UTC; provides `submitCheckIn(fields)`
- **`useCoachCheckIns(coachId)`** — subscribes to all check-ins where `coachId == X`; provides `replyToCheckIn(checkInId, text)` and `unreviewedCountForClient(athleteId)`

### New Utility

- **`src/utils/weekStart.ts`** — pure helper: `getWeekStart(date: Date): Date` returns the Monday midnight UTC of the week containing `date`

---

## Data Model

### New: `CheckIn` (`checkIns/{checkInId}`)

```typescript
export type CheckInStatus = 'submitted' | 'reviewed';

export interface CheckIn {
  id: string;
  athleteId: string;          // athlete's Firebase Auth UID
  coachId: string;            // coach's Firebase Auth UID
  weekStart: Date;            // Monday midnight UTC — uniqueness key per athlete/week
  submittedAt: Date;
  status: CheckInStatus;      // 'submitted' → 'reviewed' after coach replies
  weightKg: number | null;
  sleepHours: number | null;
  energyLevel: number | null; // 1–10
  stressLevel: number | null; // 1–10
  notes: string;              // free text, may be empty string
  coachReply: string | null;
  coachRepliedAt: Date | null;
  createdAt: Date;
}
```

**Uniqueness invariant:** at most one document per `(athleteId, weekStart)` pair. Enforced in `submitCheckIn` by checking before writing.

### Modified: `User` (`src/models/index.ts`)

Add to `notificationPrefs`:

```typescript
check_in?: boolean;   // default true — weekly reminder + new-reply notification
```

---

## New Files

### `src/utils/weekStart.ts`

```typescript
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day; // shift to Monday
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}
```

### `src/hooks/useAthleteCheckIn.ts`

```typescript
export function useAthleteCheckIn(athleteId: string) {
  checkIns: CheckIn[]           // all check-ins, newest first
  thisWeekCheckIn: CheckIn | null  // check-in for current week, or null
  loading: boolean
  submitCheckIn(fields: {
    weightKg?: number;
    sleepHours?: number;
    energyLevel?: number;
    stressLevel?: number;
    notes?: string;
  }): Promise<void>
}
```

`submitCheckIn` guards against duplicate submission (checks `thisWeekCheckIn !== null` before writing). Throws if no coach is connected (`user.coachId` must be set).

### `src/hooks/useCoachCheckIns.ts`

```typescript
export function useCoachCheckIns(coachId: string) {
  checkIns: CheckIn[]           // all check-ins across all clients, newest first
  loading: boolean
  getClientCheckIns(athleteId: string): CheckIn[]
  unreviewedCountForClient(athleteId: string): number
  replyToCheckIn(checkInId: string, reply: string): Promise<void>
}
```

`replyToCheckIn` updates `coachReply`, `coachRepliedAt`, and `status → 'reviewed'` atomically.

### `app/(tabs)/workout/check-in.tsx`

Athlete check-in form. Fields:

- **Weight** — numeric input (kg), optional
- **Sleep last night** — numeric input (hours, 0–24), optional
- **Energy this week** — 1–10 tap-to-select row, optional
- **Stress this week** — 1–10 tap-to-select row, optional
- **Notes** — multiline TextInput, optional

Validation: at least one field must be non-empty before submit is enabled.

On submit: calls `submitCheckIn`, shows success state, navigates back.

If already submitted this week: shows read-only view of the submission + any coach reply.

### `app/(tabs)/clients/check-in-detail.tsx`

Coach view of a single check-in. Receives `checkInId` as a route param.

Displays all fields. Shows existing coach reply if present. Text input + "Send Reply" button to add/update reply. Calls `replyToCheckIn`.

---

## Modified Files

### `app/(tabs)/workout/_layout.tsx`

Register new stack screen:

```typescript
<Stack.Screen name="check-in" options={{ title: 'Weekly Check-in', headerBackTitle: 'Home' }} />
```

### `app/(tabs)/clients/_layout.tsx`

Register new stack screen:

```typescript
<Stack.Screen name="check-in-detail" options={{ title: 'Check-in', headerBackTitle: 'Client' }} />
```

### `app/(tabs)/athlete-home.tsx`

Add `useAthleteCheckIn(user.id)` call. Insert `CheckInCard` below the greeting header (above `TodayWorkoutCard`).

**CheckInCard content (when due):**
- Heading: "📋 Weekly Check-in Due"
- Sub: "Help your coach track your progress"
- "Start Check-in" button → navigates to `/(tabs)/workout/check-in`

**CheckInCard content (when submitted):**
- Heading: "✓ Check-in Submitted"
- Sub: "Week of {weekStart formatted}" + coach reply preview if present
- Tapping opens `/(tabs)/workout/check-in` (read-only mode)

Card not rendered when `user.coachId` is null (athlete not connected to a coach).

### `app/(tabs)/clients/index.tsx`

In the client list `renderItem`, show a red badge (`●` or pill) beside the client name when `unreviewedCountForClient(client.userId) > 0`. Badge disappears once the coach has replied.

### `app/(tabs)/clients/[id].tsx`

Add "Check-ins" section below the Active Program section. Shows the 2 most recent check-ins as compact rows (date, energy, stress, weight). Each row taps to `/(tabs)/clients/check-in-detail?checkInId={id}`. "View all" link navigates to a full list (rendered inline as an expanded list — no separate screen needed).

### `functions/src/index.ts`

**Trigger 1 — `onNewCheckIn`:** `onDocumentCreated('checkIns/{checkInId}')`
- Read `coachId` from the new doc
- Fetch coach user doc → check `pushToken` and `notificationPrefs.check_in !== false`
- Fetch athlete user doc → get `displayName`
- Push: title `"📋 New Check-in"`, body `"{athleteName} submitted their weekly check-in"`, data `{ type: 'check_in', checkInId }`

**Trigger 2 — `onWeeklyCheckInReminder`:** `onSchedule('every monday 09:00')` (UTC)
- Query all users where `coachId != null` (athletes with a connected coach)
- For each: check `pushToken` and `notificationPrefs.check_in !== false`
- Check if a `checkIns` doc already exists for this athlete with `weekStart == thisMonday`
- If no doc exists: push `"📋 Weekly Check-in · Tap to fill out your check-in for this week"`, data `{ type: 'check_in' }`

### `src/hooks/usePushNotifications.ts`

Add to the notification response handler:

```typescript
case 'check_in':
  router.push('/(tabs)/workout/check-in');
  break;
```

### `firestore.rules`

```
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

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Athlete has no coach | `CheckInCard` not rendered; `/(tabs)/workout/check-in` inaccessible |
| Already submitted this week | Submit button hidden; form shows read-only view |
| All fields empty on submit | "Please fill in at least one field" validation message; submit stays disabled |
| Firestore save failure on submit | Alert user; stay on form; do not navigate away |
| Coach reply save failure | Alert user; reply text preserved in input |
| Weekly reminder already submitted | Cloud Function skips athlete (checks for existing doc) |
| Athlete has no push token | Cloud Function skips silently |

---

## Navigation

### Athlete entry points
- Home card → `/(tabs)/workout/check-in`
- Push notification tap (`type: 'check_in'`) → `/(tabs)/workout/check-in`

### Coach entry points
- Client list badge → tap client → `/(tabs)/clients/[id]` → check-in row → `/(tabs)/clients/check-in-detail?checkInId={id}`

---

## Implementation Order

1. `src/models/index.ts` — add `CheckIn`, `CheckInStatus`; add `check_in` to `notificationPrefs`
2. `firestore.rules` — add `checkIns` rules
3. `src/utils/weekStart.ts` — pure helper + unit tests
4. `src/hooks/useAthleteCheckIn.ts` — athlete hook
5. `src/hooks/useCoachCheckIns.ts` — coach hook
6. `app/(tabs)/workout/_layout.tsx` + `app/(tabs)/workout/check-in.tsx` — athlete form
7. `app/(tabs)/clients/_layout.tsx` + `app/(tabs)/clients/check-in-detail.tsx` — coach detail + reply
8. `app/(tabs)/athlete-home.tsx` — add CheckInCard
9. `app/(tabs)/clients/index.tsx` — add unreviewed badge
10. `app/(tabs)/clients/[id].tsx` — add Check-ins section
11. `src/hooks/usePushNotifications.ts` — handle `check_in` notification tap
12. `functions/src/index.ts` — add `onNewCheckIn` + `onWeeklyCheckInReminder`

---

## Verification Checklist

- [ ] Athlete with connected coach sees CheckInCard on home screen on Monday
- [ ] Tapping "Start Check-in" opens the form
- [ ] Submitting with at least one field filled creates a `checkIns` doc in Firestore
- [ ] Card changes to "✓ Submitted" state after submission
- [ ] Submitting again this week is blocked (read-only view shown)
- [ ] Coach receives push notification when athlete submits
- [ ] Athlete's client row in coach's client list shows red badge
- [ ] Coach's client profile shows Check-ins section with 2 recent entries
- [ ] Coach taps check-in → detail screen with all fields visible
- [ ] Coach types reply → taps "Send Reply" → reply saved, status → 'reviewed', badge cleared
- [ ] Athlete sees coach reply on their submitted check-in screen
- [ ] Push notification tap deep-links to `/(tabs)/workout/check-in`
- [ ] Athlete with no coach sees no card
- [ ] `npx tsc --noEmit` clean
- [ ] All existing tests pass
