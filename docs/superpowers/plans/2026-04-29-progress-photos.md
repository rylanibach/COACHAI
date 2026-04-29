# Progress Photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let athletes upload, browse, and compare progress photos with per-photo coach-sharing controls; coaches see shared photos in client profiles; weekly local push reminder prompts uploads.

**Architecture:** Athletes upload photos through `expo-image-picker` → compressed via `expo-image-manipulator` → stored in Firebase Storage at `progressPhotos/{userId}/{timestamp}.jpg`. Metadata (downloadUrl, privacy flag) lives in a Firestore `progressPhotos` collection. A `useProgressPhotos` hook owns all read/write logic; two components (`ProgressPhotoGrid`, `BeforeAfterCompare`) handle display. Privacy is enforced at the Firestore query layer — coaches query `isSharedWithCoach == true`.

**Tech Stack:** `expo-image-picker`, `expo-image-manipulator`, `firebase/storage` (`uploadBytesResumable`, `getDownloadURL`, `deleteObject`), `firebase/firestore` (`onSnapshot`, `addDoc`, `updateDoc`, `deleteDoc`), `expo-notifications` (weekly local trigger)

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `src/services/firebase.ts` | Modify | Add `getFirebaseStorage()` helper |
| `src/models/index.ts` | Modify | Add `ProgressPhoto` interface |
| `firestore.rules` | Modify | Add `progressPhotos` collection rules |
| `src/hooks/useProgressPhotos.ts` | Create | Firestore subscription + upload/toggle/delete |
| `src/components/ProgressPhotoGrid.tsx` | Create | 3-column grid, add button, full-screen modal |
| `src/components/BeforeAfterCompare.tsx` | Create | Side-by-side photo comparison modal |
| `app/(tabs)/athlete-home.tsx` | Modify | Add `<ProgressPhotoGrid>` below charts |
| `app/(tabs)/clients/[id].tsx` | Modify | Add read-only `<ProgressPhotoGrid>` below charts |
| `src/hooks/usePushNotifications.ts` | Modify | Add `schedulePhotoReminder` / `cancelPhotoReminder` |
| `app/(tabs)/settings/notifications.tsx` | Modify | Add `photo_remind` toggle row |
| `__tests__/hooks/useProgressPhotos.test.ts` | Create | Unit tests for `fromProgressPhotoDoc` and `useProgressPhotos` |

---

### Task 1: Install dependencies and add Firebase Storage helper

**Files:**
- Modify: `src/services/firebase.ts`

- [ ] **Step 1: Install packages**

```bash
npx expo install expo-image-picker expo-image-manipulator
```

Expected: Both packages added to `package.json` with Expo-compatible versions.

- [ ] **Step 2: Add `getFirebaseStorage` to `src/services/firebase.ts`**

Add this import at the top alongside the existing imports:

```typescript
import { getStorage, FirebaseStorage } from 'firebase/storage';
```

Add this variable and exported function (after the existing `getDb` function):

```typescript
let storage: FirebaseStorage;

export function getFirebaseStorage(): FirebaseStorage {
  if (!storage) {
    storage = getStorage(getFirebaseApp());
  }
  return storage;
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json src/services/firebase.ts
git commit -m "feat(photos): install image picker/manipulator, add Firebase Storage helper"
```

---

### Task 2: ProgressPhoto model and Firestore rules

**Files:**
- Modify: `src/models/index.ts` (after the `StepLog` interface at line 341)
- Modify: `firestore.rules`

- [ ] **Step 1: Add `ProgressPhoto` interface to `src/models/index.ts`**

Append after the closing brace of `StepLog` (after line 347):

```typescript
export interface ProgressPhoto {
  id: string;
  athleteId: string;
  downloadUrl: string;
  storageRef: string;          // Storage path, used for deletion
  isSharedWithCoach: boolean;
  capturedAt: Date;
}
```

- [ ] **Step 2: Add `progressPhotos` block to `firestore.rules`**

Add the following block inside the `match /databases/{database}/documents {` block, after the `stepLogs` block (before the final closing `}`):

```
// ─── Progress photos ──────────────────────────────────────────────────────────
// Athletes read/write their own; coaches can read photos shared with them
match /progressPhotos/{photoId} {
  allow read: if request.auth != null
    && (resource.data.athleteId == request.auth.uid
        || resource.data.isSharedWithCoach == true);
  allow create: if request.auth != null
    && request.auth.uid == request.resource.data.athleteId
    && request.resource.data.isSharedWithCoach == true;
  allow update: if request.auth != null
    && resource.data.athleteId == request.auth.uid;
  allow delete: if request.auth != null
    && resource.data.athleteId == request.auth.uid;
}
```

- [ ] **Step 3: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src/models/index.ts firestore.rules
git commit -m "feat(photos): add ProgressPhoto model and Firestore security rules"
```

---

### Task 3: `useProgressPhotos` hook (TDD)

**Files:**
- Create: `src/hooks/useProgressPhotos.ts`
- Create: `__tests__/hooks/useProgressPhotos.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `__tests__/hooks/useProgressPhotos.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react-native';
import { useProgressPhotos, fromProgressPhotoDoc } from '@/src/hooks/useProgressPhotos';
import type { ProgressPhoto } from '@/src/models';

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  onSnapshot: jest.fn(() => jest.fn()),
  addDoc: jest.fn().mockResolvedValue({ id: 'new-id' }),
  updateDoc: jest.fn().mockResolvedValue(undefined),
  deleteDoc: jest.fn().mockResolvedValue(undefined),
  doc: jest.fn(),
  serverTimestamp: jest.fn(() => ({ _methodName: 'serverTimestamp' })),
  Timestamp: class MockTimestamp {
    constructor(public seconds: number) {}
    toDate() { return new Date(this.seconds * 1000); }
  },
}));

jest.mock('firebase/storage', () => ({
  getStorage: jest.fn(() => ({})),
  ref: jest.fn(() => ({})),
  uploadBytesResumable: jest.fn(),
  getDownloadURL: jest.fn().mockResolvedValue('https://example.com/photo.jpg'),
  deleteObject: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/src/services/firebase', () => ({
  getDb: jest.fn(() => ({})),
  getFirebaseStorage: jest.fn(() => ({})),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn().mockResolvedValue({ uri: 'compressed://photo.jpg' }),
  SaveFormat: { JPEG: 'jpeg' },
}));

// ── fromProgressPhotoDoc ──────────────────────────────────────────────────────

const { Timestamp } = jest.requireMock('firebase/firestore');

describe('fromProgressPhotoDoc', () => {
  it('converts Timestamp capturedAt to Date', () => {
    const mockSnap = {
      id: 'photo1',
      data: () => ({
        athleteId: 'user1',
        downloadUrl: 'https://example.com/photo.jpg',
        storageRef: 'progressPhotos/user1/1234.jpg',
        isSharedWithCoach: true,
        capturedAt: new Timestamp(1714348800),
      }),
    };
    const result = fromProgressPhotoDoc(mockSnap);
    expect(result.id).toBe('photo1');
    expect(result.athleteId).toBe('user1');
    expect(result.capturedAt).toBeInstanceOf(Date);
    expect(result.isSharedWithCoach).toBe(true);
    expect(result.downloadUrl).toBe('https://example.com/photo.jpg');
  });

  it('handles false isSharedWithCoach', () => {
    const mockSnap = {
      id: 'photo2',
      data: () => ({
        athleteId: 'user1',
        downloadUrl: 'https://example.com/photo2.jpg',
        storageRef: 'progressPhotos/user1/5678.jpg',
        isSharedWithCoach: false,
        capturedAt: new Timestamp(1714348800),
      }),
    };
    const result = fromProgressPhotoDoc(mockSnap);
    expect(result.isSharedWithCoach).toBe(false);
  });
});

// ── useProgressPhotos ─────────────────────────────────────────────────────────

describe('useProgressPhotos', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts with empty photos and loading true when athleteId provided', () => {
    const { result } = renderHook(() => useProgressPhotos('user1'));
    expect(result.current.photos).toEqual([]);
    expect(result.current.loading).toBe(true);
  });

  it('starts with loading false when no athleteId', () => {
    const { result } = renderHook(() => useProgressPhotos(undefined));
    expect(result.current.loading).toBe(false);
  });

  it('calls updateDoc with toggled isSharedWithCoach on togglePrivacy', async () => {
    const { updateDoc, doc } = jest.requireMock('firebase/firestore');
    const mockDocRef = { id: 'photo1' };
    (doc as jest.Mock).mockReturnValue(mockDocRef);

    const { result } = renderHook(() => useProgressPhotos('user1'));
    await act(async () => {
      await result.current.togglePrivacy('photo1', true);
    });
    expect(updateDoc).toHaveBeenCalledWith(mockDocRef, { isSharedWithCoach: false });
  });

  it('calls deleteObject and deleteDoc on deletePhoto', async () => {
    const { deleteDoc, doc } = jest.requireMock('firebase/firestore');
    const { deleteObject, ref } = jest.requireMock('firebase/storage');
    const mockDocRef = { id: 'photo1' };
    const mockStorageRef = {};
    (doc as jest.Mock).mockReturnValue(mockDocRef);
    (ref as jest.Mock).mockReturnValue(mockStorageRef);

    const { result } = renderHook(() => useProgressPhotos('user1'));
    await act(async () => {
      await result.current.deletePhoto('photo1', 'progressPhotos/user1/1234.jpg');
    });
    expect(deleteObject).toHaveBeenCalledWith(mockStorageRef);
    expect(deleteDoc).toHaveBeenCalledWith(mockDocRef);
  });

  it('sets uploading true while uploading and false when done', async () => {
    // Simulate global fetch for blob conversion
    global.fetch = jest.fn().mockResolvedValue({
      blob: jest.fn().mockResolvedValue(new Blob()),
    });
    const { uploadBytesResumable } = jest.requireMock('firebase/storage');
    let resolveUpload!: () => void;
    (uploadBytesResumable as jest.Mock).mockReturnValue({
      on: (_: string, __: null, ___: (e: Error) => void, complete: () => void) => {
        resolveUpload = complete;
      },
    });

    const { result } = renderHook(() => useProgressPhotos('user1'));
    expect(result.current.uploading).toBe(false);

    let uploadPromise: Promise<void>;
    act(() => {
      uploadPromise = result.current.uploadPhoto('file://photo.jpg');
    });
    expect(result.current.uploading).toBe(true);

    await act(async () => {
      resolveUpload();
      await uploadPromise;
    });
    expect(result.current.uploading).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest __tests__/hooks/useProgressPhotos.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '@/src/hooks/useProgressPhotos'`

- [ ] **Step 3: Implement `src/hooks/useProgressPhotos.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { getDb, getFirebaseStorage } from '../services/firebase';
import type { ProgressPhoto } from '../models';

export function fromProgressPhotoDoc(snap: {
  id: string;
  data: () => Record<string, unknown>;
}): ProgressPhoto {
  const data = snap.data();
  const capturedAt = data.capturedAt instanceof Timestamp
    ? data.capturedAt.toDate()
    : new Date(data.capturedAt as string);
  return {
    id: snap.id,
    athleteId: data.athleteId as string,
    downloadUrl: data.downloadUrl as string,
    storageRef: data.storageRef as string,
    isSharedWithCoach: data.isSharedWithCoach as boolean,
    capturedAt,
  };
}

export function useProgressPhotos(athleteId: string | undefined) {
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!athleteId) {
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'progressPhotos'),
      where('athleteId', '==', athleteId),
      orderBy('capturedAt', 'desc'),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setPhotos(snap.docs.map(fromProgressPhotoDoc));
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [athleteId]);

  const uploadPhoto = useCallback(async (uri: string): Promise<void> => {
    if (!athleteId) return;
    setUploading(true);
    setError(null);
    try {
      const compressed = await manipulateAsync(
        uri,
        [{ resize: { width: 1080 } }],
        { compress: 0.8, format: SaveFormat.JPEG },
      );
      const response = await fetch(compressed.uri);
      const blob = await response.blob();

      const storage = getFirebaseStorage();
      const timestamp = Date.now();
      const storagePath = `progressPhotos/${athleteId}/${timestamp}.jpg`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, blob);
      await new Promise<void>((resolve, reject) => {
        uploadTask.on('state_changed', null, reject, resolve);
      });

      const downloadUrl = await getDownloadURL(storageRef);

      const db = getDb();
      await addDoc(collection(db, 'progressPhotos'), {
        athleteId,
        downloadUrl,
        storageRef: storagePath,
        isSharedWithCoach: true,
        capturedAt: serverTimestamp(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      throw err;
    } finally {
      setUploading(false);
    }
  }, [athleteId]);

  const togglePrivacy = useCallback(async (photoId: string, current: boolean): Promise<void> => {
    const db = getDb();
    await updateDoc(doc(db, 'progressPhotos', photoId), {
      isSharedWithCoach: !current,
    });
  }, []);

  const deletePhoto = useCallback(async (photoId: string, storagePath: string): Promise<void> => {
    const storage = getFirebaseStorage();
    const storageRef = ref(storage, storagePath);
    await deleteObject(storageRef);
    const db = getDb();
    await deleteDoc(doc(db, 'progressPhotos', photoId));
  }, []);

  return { photos, loading, uploading, error, uploadPhoto, togglePrivacy, deletePhoto };
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest __tests__/hooks/useProgressPhotos.test.ts --no-coverage
```

Expected: PASS — 6 tests, 0 failures.

- [ ] **Step 5: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useProgressPhotos.ts __tests__/hooks/useProgressPhotos.test.ts
git commit -m "feat(photos): add useProgressPhotos hook with upload, toggle, delete"
```

---

### Task 4: `ProgressPhotoGrid` component

**Files:**
- Create: `src/components/ProgressPhotoGrid.tsx`

- [ ] **Step 1: Check screen width import pattern**

Look at how `useWindowDimensions` is used in `src/components/ProgressChartCard.tsx`:

```typescript
import { useWindowDimensions } from 'react-native';
// ...
const { width } = useWindowDimensions();
```

Use the same pattern.

- [ ] **Step 2: Create `src/components/ProgressPhotoGrid.tsx`**

```typescript
import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { useProgressPhotos } from '@/src/hooks/useProgressPhotos';
import { BeforeAfterCompare } from './BeforeAfterCompare';
import type { ProgressPhoto } from '@/src/models';

interface Props {
  athleteId: string;
  readOnly?: boolean;
}

export function ProgressPhotoGrid({ athleteId, readOnly = false }: Props) {
  const { width } = useWindowDimensions();
  const { photos, loading, uploading, uploadPhoto, togglePrivacy, deletePhoto } =
    useProgressPhotos(athleteId);

  const [fullScreenPhoto, setFullScreenPhoto] = useState<ProgressPhoto | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  // Cell size: screen width minus horizontal padding (32) minus 2 gaps between 3 columns (8)
  const cellSize = (width - 32 - 8) / 3;

  const handleAddPhoto = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission required',
        'Please allow access to your photo library in Settings.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      try {
        await uploadPhoto(result.assets[0].uri);
      } catch {
        Alert.alert('Upload failed', 'Could not upload photo. Please try again.');
      }
    }
  }, [uploadPhoto]);

  const handleLongPress = useCallback(
    (photo: ProgressPhoto) => {
      if (readOnly) return;
      Alert.alert(
        'Photo options',
        undefined,
        [
          {
            text: photo.isSharedWithCoach ? 'Make private' : 'Share with coach',
            onPress: () => togglePrivacy(photo.id, photo.isSharedWithCoach),
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () =>
              Alert.alert('Delete photo?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => deletePhoto(photo.id, photo.storageRef),
                },
              ]),
          },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
    },
    [readOnly, togglePrivacy, deletePhoto],
  );

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const data: Array<ProgressPhoto | { id: '__add__' }> = readOnly
    ? photos
    : [{ id: '__add__' }, ...photos];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Progress Photos</Text>
        {!readOnly && photos.length >= 2 && (
          <TouchableOpacity onPress={() => setCompareOpen(true)} style={styles.compareBtn}>
            <Text style={styles.compareBtnText}>Compare</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Grid */}
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        numColumns={3}
        scrollEnabled={false}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => {
          if (item.id === '__add__') {
            return (
              <TouchableOpacity
                style={[styles.cell, { width: cellSize, height: cellSize }, styles.addCell]}
                onPress={handleAddPhoto}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : (
                  <Ionicons name="camera-outline" size={28} color={COLORS.textLight} />
                )}
              </TouchableOpacity>
            );
          }
          const photo = item as ProgressPhoto;
          return (
            <TouchableOpacity
              style={[styles.cell, { width: cellSize, height: cellSize }]}
              onPress={() => setFullScreenPhoto(photo)}
              onLongPress={() => handleLongPress(photo)}
              activeOpacity={0.85}
            >
              <Image
                source={{ uri: photo.downloadUrl }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              {!readOnly && !photo.isSharedWithCoach && (
                <View style={styles.lockBadge}>
                  <Ionicons name="lock-closed" size={10} color="white" />
                </View>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          readOnly ? (
            <Text style={styles.emptyText}>No shared photos yet.</Text>
          ) : null
        }
      />

      {/* Full-screen viewer */}
      <Modal
        visible={fullScreenPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenPhoto(null)}
      >
        <TouchableOpacity
          style={styles.fullScreenBackdrop}
          activeOpacity={1}
          onPress={() => setFullScreenPhoto(null)}
        >
          {fullScreenPhoto && (
            <Image
              source={{ uri: fullScreenPhoto.downloadUrl }}
              style={styles.fullScreenImage}
              resizeMode="contain"
            />
          )}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => setFullScreenPhoto(null)}
          >
            <Ionicons name="close-circle" size={32} color="white" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Before/After comparison */}
      <BeforeAfterCompare
        visible={compareOpen}
        photos={photos}
        onClose={() => setCompareOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  loadingWrap: { height: 100, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  compareBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight + '30',
  },
  compareBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  row: { gap: 4, marginBottom: 4 },
  cell: {
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: COLORS.borderLight,
    position: 'relative',
  },
  addCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  lockBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    padding: 3,
  },
  emptyText: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', paddingVertical: 16 },
  fullScreenBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScreenImage: { width: '100%', height: '80%' },
  closeBtn: { position: 'absolute', top: 52, right: 16 },
});
```

- [ ] **Step 3: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors. (If `BeforeAfterCompare` is not yet created, you'll see a module error — create it in Task 5 first and come back.)

> **Note:** If TypeScript fails because `BeforeAfterCompare` doesn't exist yet, complete Task 5 first, then re-run this check.

- [ ] **Step 4: Commit**

```bash
git add src/components/ProgressPhotoGrid.tsx
git commit -m "feat(photos): add ProgressPhotoGrid component with upload, fullscreen, and privacy"
```

---

### Task 5: `BeforeAfterCompare` component

**Files:**
- Create: `src/components/BeforeAfterCompare.tsx`

- [ ] **Step 1: Create `src/components/BeforeAfterCompare.tsx`**

```typescript
import { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';
import type { ProgressPhoto } from '@/src/models';

interface Props {
  visible: boolean;
  photos: ProgressPhoto[];
  onClose: () => void;
}

type Side = 'before' | 'after';

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function PhotoPicker({
  side,
  selected,
  photos,
  onSelect,
}: {
  side: Side;
  selected: ProgressPhoto | null;
  photos: ProgressPhoto[];
  onSelect: (photo: ProgressPhoto) => void;
}) {
  return (
    <View style={pickerStyles.container}>
      <Text style={pickerStyles.label}>{side === 'before' ? 'Before' : 'After'}</Text>
      {selected ? (
        <Image source={{ uri: selected.downloadUrl }} style={pickerStyles.selected} resizeMode="cover" />
      ) : (
        <View style={pickerStyles.placeholder}>
          <Ionicons name="image-outline" size={28} color={COLORS.textLight} />
          <Text style={pickerStyles.placeholderText}>Tap a photo below</Text>
        </View>
      )}
      <FlatList
        data={photos}
        keyExtractor={(p) => p.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={pickerStyles.strip}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onSelect(item)}
            style={[pickerStyles.thumb, item.id === selected?.id && pickerStyles.thumbSelected]}
          >
            <Image source={{ uri: item.downloadUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

export function BeforeAfterCompare({ visible, photos, onClose }: Props) {
  const { width } = useWindowDimensions();
  const [before, setBefore] = useState<ProgressPhoto | null>(null);
  const [after, setAfter] = useState<ProgressPhoto | null>(null);

  const sideWidth = (width - 32 - 8) / 2;

  function handleClose() {
    setBefore(null);
    setAfter(null);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Compare Photos</Text>
          <TouchableOpacity onPress={handleClose}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Side-by-side display when both selected */}
        {before && after ? (
          <View style={styles.comparison}>
            <View style={[styles.comparePanel, { width: sideWidth }]}>
              <Image source={{ uri: before.downloadUrl }} style={styles.compareImage} resizeMode="cover" />
              <View style={styles.compareLabel}>
                <Text style={styles.compareLabelText}>Before</Text>
                <Text style={styles.compareLabelDate}>{formatDate(before.capturedAt)}</Text>
              </View>
            </View>
            <View style={[styles.comparePanel, { width: sideWidth }]}>
              <Image source={{ uri: after.downloadUrl }} style={styles.compareImage} resizeMode="cover" />
              <View style={styles.compareLabel}>
                <Text style={styles.compareLabelText}>After</Text>
                <Text style={styles.compareLabelDate}>{formatDate(after.capturedAt)}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.pickersRow}>
            <PhotoPicker side="before" selected={before} photos={photos} onSelect={setBefore} />
            <PhotoPicker side="after" selected={after} photos={photos} onSelect={setAfter} />
          </View>
        )}

        {(before || after) && (
          <TouchableOpacity style={styles.resetBtn} onPress={() => { setBefore(null); setAfter(null); }}>
            <Text style={styles.resetBtnText}>Reset selection</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  pickersRow: { flex: 1, flexDirection: 'row', padding: 16, gap: 8 },
  comparison: { flex: 1, flexDirection: 'row', padding: 16, gap: 8, alignItems: 'flex-start' },
  comparePanel: { borderRadius: 12, overflow: 'hidden', position: 'relative' },
  compareImage: { width: '100%', aspectRatio: 3 / 4 },
  compareLabel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)', padding: 8,
  },
  compareLabelText: { color: 'white', fontWeight: '700', fontSize: 13 },
  compareLabelDate: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  resetBtn: { alignSelf: 'center', marginBottom: 16 },
  resetBtnText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
});

const pickerStyles = StyleSheet.create({
  container: { flex: 1 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  selected: { width: '100%', aspectRatio: 3 / 4, borderRadius: 10 },
  placeholder: {
    width: '100%', aspectRatio: 3 / 4, borderRadius: 10,
    backgroundColor: COLORS.borderLight, borderWidth: 1.5,
    borderColor: COLORS.border, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  placeholderText: { fontSize: 11, color: COLORS.textLight, marginTop: 4 },
  strip: { marginTop: 8 },
  thumb: {
    width: 52, height: 52, borderRadius: 6,
    marginRight: 6, overflow: 'hidden',
    backgroundColor: COLORS.borderLight,
  },
  thumbSelected: { borderWidth: 2, borderColor: COLORS.primary },
});
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Run all tests to ensure nothing broke**

```bash
npx jest --no-coverage
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/components/BeforeAfterCompare.tsx
git commit -m "feat(photos): add BeforeAfterCompare side-by-side comparison modal"
```

---

### Task 6: Wire `ProgressPhotoGrid` into athlete home

**Files:**
- Modify: `app/(tabs)/athlete-home.tsx`

- [ ] **Step 1: Read the current end of the Progress section**

The progress charts section ends around line 306 in `app/(tabs)/athlete-home.tsx`:

```tsx
          <ProgressChartCard
            title="Daily Steps"
            subtitle="from Apple Health / Health Connect"
            data={steps}
            color="#0EA5E9"
            chartId="steps"
          />
        </View>
      </ScrollView>
```

- [ ] **Step 2: Add the import for `ProgressPhotoGrid`**

At the top of `app/(tabs)/athlete-home.tsx`, after the existing component imports (alongside `ProgressChartCard`), add:

```typescript
import { ProgressPhotoGrid } from '@/src/components/ProgressPhotoGrid';
```

- [ ] **Step 3: Add `<ProgressPhotoGrid>` after the last `ProgressChartCard`**

Replace the closing `</View>` of the Progress section (the one that closes `progressSection`) with this (inserting `ProgressPhotoGrid` before the closing View):

```tsx
          <ProgressChartCard
            title="Daily Steps"
            subtitle="from Apple Health / Health Connect"
            data={steps}
            color="#0EA5E9"
            chartId="steps"
          />
          {user?.id && <ProgressPhotoGrid athleteId={user.id} />}
        </View>
```

- [ ] **Step 4: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add app/\(tabs\)/athlete-home.tsx
git commit -m "feat(photos): add ProgressPhotoGrid to athlete home progress section"
```

---

### Task 7: Wire read-only `ProgressPhotoGrid` into coach client profile

**Files:**
- Modify: `app/(tabs)/clients/[id].tsx`

- [ ] **Step 1: Read the current end of the Progress charts section**

Around line 252 in `app/(tabs)/clients/[id].tsx`, the Progress section ends with:

```tsx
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

- [ ] **Step 2: Add the import for `ProgressPhotoGrid`**

At the top of `app/(tabs)/clients/[id].tsx`, after existing component imports, add:

```typescript
import { ProgressPhotoGrid } from '@/src/components/ProgressPhotoGrid';
```

- [ ] **Step 3: Add read-only photo grid after the charts section**

After the closing `</View>` of the progress charts conditional block (the `): null}` around line 253), add:

```tsx
      {client?.userId && (
        <View style={styles.progressSection}>
          <ProgressPhotoGrid athleteId={client.userId} readOnly />
        </View>
      )}
```

- [ ] **Step 4: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add "app/(tabs)/clients/[id].tsx"
git commit -m "feat(photos): add read-only ProgressPhotoGrid to coach client profile"
```

---

### Task 8: Weekly photo reminder helpers

**Files:**
- Modify: `src/hooks/usePushNotifications.ts`

- [ ] **Step 1: Add the photo reminder helpers to `src/hooks/usePushNotifications.ts`**

After the `cancelWorkoutReminder` function (around line 59), add:

```typescript
// ─── Local photo reminder helpers (exported standalone) ──────────────────────

const PHOTO_REMINDER_ID = 'photo-reminder';

export async function schedulePhotoReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(PHOTO_REMINDER_ID);
  } catch {
    // ignore — may not exist yet
  }

  await Notifications.scheduleNotificationAsync({
    identifier: PHOTO_REMINDER_ID,
    content: {
      title: '📸 Progress check-in',
      body: 'Take a progress photo to track your journey!',
      data: { type: 'photo_remind' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1,  // Sunday (1 = Sunday in Expo's convention)
      hour: 9,
      minute: 0,
    },
  });
}

export async function cancelPhotoReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(PHOTO_REMINDER_ID);
  } catch {
    // ignore
  }
}
```

Also add `photo_remind` to the tap-to-navigate listener inside `usePushNotifications` hook (inside the `responseListenerRef.current` assignment, after the `check_in` case):

```typescript
          } else if (type === 'photo_remind') {
            router.push('/(tabs)/athlete-home' as never);
          }
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/usePushNotifications.ts
git commit -m "feat(photos): add schedulePhotoReminder/cancelPhotoReminder helpers"
```

---

### Task 9: Photo reminder toggle in notifications settings

**Files:**
- Modify: `app/(tabs)/settings/notifications.tsx`

- [ ] **Step 1: Add `photo_remind` to the `PrefKey` union type**

In `app/(tabs)/settings/notifications.tsx`, the `PrefKey` type is defined around line 25. Add `'photo_remind'` to the union:

```typescript
type PrefKey =
  | 'new_message'
  | 'appointment'
  | 'request'
  | 'workout_remind'
  | 'photo_remind'
  | 'nutrition'
  | 'weekly_summary'
  | 'marketing';
```

- [ ] **Step 2: Add the `photo_remind` entry to `NOTIFICATION_SETTINGS`**

In the `NOTIFICATION_SETTINGS` array (around line 43), add after the `workout_remind` entry:

```typescript
  { key: 'photo_remind', label: 'Weekly Photo Reminder', sub: 'Sunday reminder to upload a progress photo', defaultValue: false, athleteOnly: true },
```

- [ ] **Step 3: Import the photo reminder helpers**

Update the existing import from `usePushNotifications` to include the new helpers:

```typescript
import {
  scheduleWorkoutReminder,
  cancelWorkoutReminder,
  schedulePhotoReminder,
  cancelPhotoReminder,
} from '@/src/hooks/usePushNotifications';
```

- [ ] **Step 4: Handle `photo_remind` in the `toggle` function**

In the `toggle` function (around line 83), after the `workout_remind` block, add:

```typescript
      if (key === 'photo_remind') {
        if (newValue) await schedulePhotoReminder();
        else await cancelPhotoReminder();
      }
```

- [ ] **Step 5: Verify TypeScript**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 6: Run all tests**

```bash
npx jest --no-coverage
```

Expected: All tests pass.

- [ ] **Step 7: Commit**

```bash
git add "app/(tabs)/settings/notifications.tsx"
git commit -m "feat(photos): add weekly photo reminder toggle to notifications settings"
```

---

## Verification checklist

1. **Upload:** Athlete taps camera icon → picks from library → photo appears in grid.
2. **Privacy toggle:** Long-press → "Make private" → lock icon appears. Long-press again → "Share with coach" → lock disappears.
3. **Coach view:** Sign in as coach → open client profile → only shared photos visible; private photos absent.
4. **Before/After:** Tap "Compare" → pick Before photo → pick After photo → side-by-side view renders with date labels.
5. **Delete:** Long-press → Delete → confirm → photo removed from grid.
6. **Weekly reminder:** Settings → toggle "Weekly Photo Reminder" ON → run `await Notifications.getAllScheduledNotificationsAsync()` in a debug console — shows a weekly Sunday 9am trigger with identifier `'photo-reminder'`.
7. **TypeScript:** `npx tsc --noEmit` → 0 errors.
8. **Tests:** `npx jest --no-coverage` → all pass.
