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
    seconds: number;
    constructor(seconds: number) { this.seconds = seconds; }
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

    // Flush async ops (manipulateAsync + fetch/blob) so uploadBytesResumable.on is called
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      resolveUpload();
      await uploadPromise;
    });
    expect(result.current.uploading).toBe(false);
  });
});
