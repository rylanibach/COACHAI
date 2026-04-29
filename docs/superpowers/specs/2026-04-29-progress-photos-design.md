# Progress Photos Design

## Overview

Athletes can upload progress photos from the camera or photo library. Photos live inside the existing Progress section on the athlete home screen. Each photo has a per-photo privacy toggle (default: shared with coach). Coaches see only shared photos in the client profile. Athletes get a weekly local push notification reminding them to upload.

---

## Data Model

### Firestore — `progressPhotos/{photoId}`

| Field | Type | Description |
|---|---|---|
| `athleteId` | `string` | Owner UID |
| `downloadUrl` | `string` | Public Firebase Storage download URL |
| `storageRef` | `string` | Storage path (`progressPhotos/{userId}/{timestamp}.jpg`) — needed for deletion |
| `isSharedWithCoach` | `boolean` | Privacy toggle; **default: `true`** |
| `capturedAt` | `Timestamp` | Date photo was taken / uploaded |

**Indexes needed:** compound index on `athleteId` + `capturedAt` (descending) for athlete's own feed; compound index on `athleteId` + `isSharedWithCoach` + `capturedAt` for coach query.

### Firebase Storage

Path: `progressPhotos/{userId}/{timestamp}.jpg`

Images are compressed to JPEG at 80% quality and resized to max 1080px on the long edge before upload (via `expo-image-manipulator`) to keep storage costs low.

---

## Security Rules

### Firestore

```
match /progressPhotos/{photoId} {
  // Athlete reads/writes their own; anyone authenticated reads shared photos
  allow read: if request.auth != null
    && (resource.data.athleteId == request.auth.uid
        || resource.data.isSharedWithCoach == true);
  allow create: if request.auth != null
    && request.auth.uid == request.resource.data.athleteId
    && request.resource.data.isSharedWithCoach == true; // enforce default
  allow update: if request.auth != null
    && resource.data.athleteId == request.auth.uid;
  allow delete: if request.auth != null
    && resource.data.athleteId == request.auth.uid;
}
```

### Firebase Storage

```
match /progressPhotos/{userId}/{fileName} {
  allow read:  if request.auth != null && request.auth.uid == userId;
  allow write: if request.auth != null && request.auth.uid == userId;
}
```

Storage is locked to the owner only. The `downloadUrl` stored in Firestore is a long-lived public URL — privacy is enforced at the Firestore metadata layer (coaches query only `isSharedWithCoach == true` docs).

---

## New Files

### `src/hooks/useProgressPhotos.ts`

```typescript
export interface ProgressPhoto {
  id: string;
  athleteId: string;
  downloadUrl: string;
  storageRef: string;
  isSharedWithCoach: boolean;
  capturedAt: Date;
}

export function useProgressPhotos(athleteId: string | undefined) {
  // returns: { photos, loading, uploadPhoto, togglePrivacy, deletePhoto }
}
```

**`uploadPhoto(uri: string): Promise<void>`**
1. Compress image via `expo-image-manipulator` (JPEG 80%, max 1080px)
2. Upload to Storage at `progressPhotos/{athleteId}/{Date.now()}.jpg` using `uploadBytesResumable`
3. Get download URL via `getDownloadURL`
4. Write Firestore doc with `isSharedWithCoach: true` as default

**`togglePrivacy(photoId: string, current: boolean): Promise<void>`**
- `updateDoc` flipping `isSharedWithCoach` to `!current`

**`deletePhoto(photoId: string, storageRef: string): Promise<void>`**
- Delete from Storage via `deleteObject`
- Delete Firestore doc via `deleteDoc`

**Subscription:** `onSnapshot` query on `progressPhotos` where `athleteId == uid`, ordered by `capturedAt desc`.

---

### `src/components/ProgressPhotoGrid.tsx`

Props:
```typescript
interface Props {
  athleteId: string;
  readOnly?: boolean;  // true for coach view — hides add button and privacy toggles
}
```

Layout:
- `FlatList` with `numColumns={3}`, each cell is square (`(screenWidth - 32 - 8) / 3` wide)
- First cell (when `!readOnly`): camera icon button → calls `uploadPhoto`
- Each photo cell: `Image` with `resizeMode="cover"`, lock icon overlay in bottom-right when `isSharedWithCoach == false`
- Long-press on a photo (athlete only): action sheet with "Toggle Privacy" / "Delete"
- Tap a photo → full-screen `Modal` with pan-to-dismiss

Section header (when `!readOnly`):
- "Progress Photos" title on the left
- "Compare" button on the right → opens `BeforeAfterCompare` bottom sheet

---

### `src/components/BeforeAfterCompare.tsx`

A `Modal` (bottom sheet style) with two photo pickers side by side:
- Left: "Before" — scrollable thumbnail list of athlete's own photos; tap to select
- Right: "After" — same
- Once both selected: displays two photos side by side at 50% width each, with "Before" / "After" labels

No state is persisted — purely UI for comparison.

---

## Modified Files

### `src/models/index.ts`

Add `ProgressPhoto` interface (mirrors Firestore fields with `capturedAt: Date` instead of Timestamp).

### `src/hooks/usePushNotifications.ts`

Add two exported helpers:

```typescript
export async function schedulePhotoReminder(): Promise<void>
export async function cancelPhotoReminder(): Promise<void>
```

`schedulePhotoReminder` uses `SchedulableTriggerInputTypes.WEEKLY` with `weekday: 1` (Sunday), `hour: 9`, `minute: 0`, identifier `'photo-reminder'`, content: `{ title: "📸 Progress check-in", body: "Take a progress photo to track your journey!" }`.

### `app/(tabs)/athlete-home.tsx`

Replace the "Progress Photos" placeholder (if any) inside the Progress section with `<ProgressPhotoGrid athleteId={user.id} />`.

### `app/(tabs)/clients/[id].tsx`

Add a "Progress Photos" section below the charts (guarded by `client?.userId`):

```tsx
{client?.userId && (
  <ProgressPhotoGrid athleteId={client.userId} readOnly />
)}
```

### `app/(tabs)/settings/notifications.tsx`

Add "Weekly photo reminder" toggle row (alongside existing notification prefs). On toggle ON → `schedulePhotoReminder()`; on toggle OFF → `cancelPhotoReminder()`. Persists preference to `userNotificationPrefs.photo_remind` in Firestore (same pattern as other prefs).

### `firestore.rules`

Add `progressPhotos` match block as shown in Security Rules section above.

---

## Dependencies

- `expo-image-picker` — already in Expo SDK, likely installed
- `expo-image-manipulator` — compression/resize before upload; may need `npx expo install expo-image-manipulator`
- `firebase/storage` — `uploadBytesResumable`, `getDownloadURL`, `deleteObject`; already in project

---

## Implementation Order

1. `src/models/index.ts` — add `ProgressPhoto` interface
2. `firestore.rules` — add `progressPhotos` rules
3. `src/hooks/useProgressPhotos.ts` — subscription, upload, toggle, delete
4. `src/components/ProgressPhotoGrid.tsx` — grid UI (athlete + read-only coach variant)
5. `src/components/BeforeAfterCompare.tsx` — comparison modal
6. `app/(tabs)/athlete-home.tsx` — wire in `ProgressPhotoGrid`
7. `app/(tabs)/clients/[id].tsx` — wire in read-only `ProgressPhotoGrid`
8. `src/hooks/usePushNotifications.ts` — add `schedulePhotoReminder` / `cancelPhotoReminder`
9. `app/(tabs)/settings/notifications.tsx` — add weekly photo reminder toggle

---

## Verification

1. **Upload:** Athlete taps camera icon → picks photo → photo appears in grid within 2 seconds
2. **Privacy toggle:** Long-press photo → "Toggle Privacy" → lock icon appears/disappears; coach query result updates
3. **Coach view:** Coach opens client profile → sees only `isSharedWithCoach == true` photos in grid; private photos not visible
4. **Before/After:** Tap "Compare" → select two photos → side-by-side view renders correctly
5. **Delete:** Long-press → "Delete" → photo disappears from grid; Storage object removed
6. **Weekly reminder:** Toggle ON in notification settings → `Notifications.getAllScheduledNotificationsAsync()` shows weekly Sunday 9am trigger
7. **TypeScript:** `npx tsc --noEmit` passes with no errors
