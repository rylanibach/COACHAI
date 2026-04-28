# Progress Charts Design

## Overview

Embedded progress charts give athletes a visual read on their four key health metrics — bodyweight, daily calories, workout volume, and step count — without leaving the screens they already use. Charts appear in the athlete's home screen and in the coach's view of a client's profile. Each chart card toggles between line and bar display, with the preference persisted per chart across app sessions.

---

## Goals

- Surface meaningful progress trends without adding a new tab (7-tab limit already reached)
- Show real data from existing Firestore collections (check-ins, nutrition, workouts) plus a new `stepLogs` cache for historical steps
- Let coaches see the same charts for any client by passing that client's userId to the data hook
- Persist each chart's line/bar preference so the athlete doesn't have to re-select on every open

---

## Data Architecture

### New Firestore Collection: `stepLogs`

Steps data from Apple Health / Health Connect has no built-in date-range query in the current health service. Historical steps are accumulated passively by writing a record each time the health hook runs.

**Document shape:**
```
stepLogs/{athleteId}_{isoDate}     // e.g. "abc123_2026-04-28"
  athleteId: string
  date: string          // ISO date "YYYY-MM-DD" (UTC)
  steps: number
  createdAt: Timestamp
```

Uniqueness: the document ID is `{athleteId}_{isoDate}`, one doc per `(athleteId, date)`. The write uses `setDoc` with merge so re-running on the same day updates rather than duplicates.

### Data Sources for Each Chart

| Chart | Source | Grouping |
|---|---|---|
| Bodyweight | `checkIns` collection, `weightKg` field | One point per check-in (weekly) |
| Daily Calories | `nutrition` collection, `totalCalories` field | One point per day |
| Workout Volume | `workouts` collection, all `set.reps × set.weight` | Summed per week |
| Daily Steps | `stepLogs` collection | One point per day |

Bodyweight and workout volume are naturally sparse (weekly). Calories and steps are daily. Charts show whatever data exists — no artificial backfill.

---

## Hook: `useProgressData(userId)`

Single hook that opens four Firestore subscriptions and transforms raw documents into chart-ready arrays.

**Returns:**
```typescript
interface ProgressData {
  bodyweight: { date: Date; value: number }[];     // from checkIns.weightKg (non-null only)
  calories:   { date: Date; value: number }[];     // from nutrition.totalCalories
  volume:     { date: Date; value: number }[];     // weekly Σ reps×weight
  steps:      { date: Date; value: number }[];     // from stepLogs.steps
  loading: boolean;
}
```

All arrays are sorted ascending by date. Each subscription runs `orderBy('date'/'weekStart', 'asc')` and limits to the last 90 days to bound query size. Volume grouping happens client-side: workouts within the same ISO week are summed together.

---

## Component: `ProgressChartCard`

Reusable card rendering one chart with a Line / Bar toggle.

**Props:**
```typescript
interface ProgressChartCardProps {
  title: string;
  subtitle: string;
  data: { date: Date; value: number }[];
  color: string;
  unit?: string;           // e.g. "kg", "kcal", "steps"
  chartId: string;         // key for AsyncStorage preference
  targetValue?: number;    // optional dashed reference line (calories target)
}
```

**Behavior:**
- On mount: reads `AsyncStorage.getItem('chartType_' + chartId)` and sets initial type (`'line'` default)
- Toggle buttons: "Line" | "Bar" — selecting writes new value to AsyncStorage
- Renders `LineChart` or `BarChart` from `react-native-gifted-charts`
- Shows most-recent value as a large number in the card header
- Date range labels (oldest → newest) below the chart

**Chart IDs (for AsyncStorage):** `bodyweight`, `calories`, `volume`, `steps`

---

## Step Log Caching

`useHealthData` (existing hook) currently calls `getTodaySteps()` on mount. After this feature is implemented, it additionally calls `setDoc` on `stepLogs/{athleteId}_{isoDate}` with the fetched step count. This write only fires when the health hook is mounted on a physical device — it is a no-op when steps are unavailable (health permissions not granted or simulator).

---

## UI Placement

### Athlete Home Screen (`app/(tabs)/athlete-home.tsx`)

A "My Progress" section is inserted below the existing Quick Log card (or program card if a program is assigned). It contains all four `ProgressChartCard` components stacked vertically in a `ScrollView` sub-section. The section header reads "My Progress" with a subtitle "Last 90 days".

### Coach Client Profile (`app/(tabs)/clients/[id].tsx`)

A "Progress" section is added below the existing check-ins section. It renders the same four `ProgressChartCard` components with `userId = client.userId`. If `client.userId` is null (manually added client with no app account), the section is hidden entirely.

---

## Firestore Rules

New rules for `stepLogs`:
- Athletes can read and write their own records (`athleteId == request.auth.uid`)
- Coaches cannot read step logs directly — they access data through `useProgressData` which runs as the authenticated user. (Coaches viewing client profiles use the client's userId but run queries as themselves — the rule must allow coaches to read their client's step logs.)

Updated rule: allow read if `request.auth.uid == resource.data.athleteId` OR the reading user has the client's record in `clients` collection (coach relationship). For simplicity in v1: allow read if `request.auth != null` and the doc's `athleteId` matches the requested userId parameter — implemented as: `allow read: if request.auth != null && resource.data.athleteId == request.auth.uid;` for athlete self-access. Coaches reading client data will use a service-account-style approach — actually, since coaches view client data throughout the app using the client's userId passed to hooks that run client-side, the simplest correct rule is: **allow read if authenticated** (the data is fitness metrics, not sensitive PII beyond what's already visible in the coach relationship).

**Practical rule for v1:**
```
match /stepLogs/{logId} {
  allow read: if request.auth != null;
  allow write: if request.auth != null && request.resource.data.athleteId == request.auth.uid;
}
```

---

## Library

**`react-native-gifted-charts`** — chosen because:
- `react-native-svg` (v15.12.1) is already installed, satisfying the only peer dependency
- No additional native setup required (Expo managed workflow compatible)
- Provides `LineChart` and `BarChart` with gradient fill, reference lines, and custom colors out of the box

---

## Model Changes

Add to `src/models/index.ts`:
```typescript
export interface StepLog {
  id: string;
  athleteId: string;
  date: string;       // ISO "YYYY-MM-DD"
  steps: number;
  createdAt: Date;
}
```

---

## Out of Scope

- Progress photos (separate feature)
- Time range picker (90-day window is fixed in v1 — show all feature)
- Sharing or exporting charts
- Coach-entered manual overrides to any chart data
- Macro breakdown charts (protein/carbs/fat) — calories only for v1
- Per-exercise strength charts — total volume only for v1
