jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({})),
}));
jest.mock('firebase/auth', () => ({
  initializeAuth: jest.fn(() => ({})),
  getReactNativePersistence: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn(),
}));
jest.mock('expo-secure-store');
jest.mock('firebase/storage', () => ({
  getStorage: jest.fn(() => ({})),
}));

jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn(),
  onSnapshot: jest.fn(),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  doc: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: class MockTimestamp { toDate() { return new Date(); } static now() { return new MockTimestamp(); } },
}));

jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: jest.fn(),
}));

import { renderHook, act } from '@testing-library/react-native';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { useAuth } from '../../src/hooks/useAuth';
import { useSessions } from '../../src/hooks/useSessions';

const mockOnSnapshot = onSnapshot as jest.Mock;
const mockAddDoc = addDoc as jest.Mock;
const mockUpdateDoc = updateDoc as jest.Mock;
const mockDeleteDoc = deleteDoc as jest.Mock;
const mockCollection = collection as jest.Mock;
const mockDoc = doc as jest.Mock;
const mockQuery = query as jest.Mock;
const mockOrderBy = orderBy as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;

const stableUser = { id: 'user-1' };

describe('useSessions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.mockReturnValue('mock-query');
    mockOrderBy.mockReturnValue('mock-orderby');
    mockCollection.mockReturnValue('mock-collection');
    mockDoc.mockReturnValue('mock-doc');
    mockUseAuth.mockReturnValue({ user: stableUser, loading: false });
  });

  it('loads sessions from Firestore via onSnapshot', () => {
    const mockDocs = [
      {
        id: 'session-1',
        data: () => ({
          clientId: 'client-1',
          date: new Date('2024-03-01T10:00:00'),
          duration: 60,
          location: 'Zoom',
          rawNotes: 'Discussed goals',
          aiNotes: null,
          actionItems: ['Follow up on task'],
          followUpEmail: null,
          mood: 'positive',
          createdAt: new Date('2024-03-01'),
        }),
      },
    ];

    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: mockDocs });
      return jest.fn();
    });

    const { result } = renderHook(() => useSessions('client-1'));

    expect(result.current.sessions).toHaveLength(1);
    expect(result.current.sessions[0].location).toBe('Zoom');
    expect(result.current.loading).toBe(false);
  });

  it('exposes addSession function', () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockAddDoc.mockResolvedValue({ id: 'new-session-id' });

    const { result } = renderHook(() => useSessions('client-1'));

    expect(typeof result.current.addSession).toBe('function');

    act(() => {
      result.current.addSession({
        date: new Date(),
        duration: 45,
        location: 'In-person',
        rawNotes: 'Session notes here',
        aiNotes: null,
        actionItems: [],
        followUpEmail: null,
        mood: 'neutral',
      });
    });

    expect(mockAddDoc).toHaveBeenCalled();
  });

  it('exposes updateSession function', async () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockUpdateDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useSessions('client-1'));

    expect(typeof result.current.updateSession).toBe('function');

    await act(async () => {
      await result.current.updateSession('session-1', { rawNotes: 'Updated notes' });
    });

    expect(mockUpdateDoc).toHaveBeenCalled();
  });

  it('exposes deleteSession function', async () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockDeleteDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useSessions('client-1'));

    expect(typeof result.current.deleteSession).toBe('function');

    await act(async () => {
      await result.current.deleteSession('session-1');
    });

    expect(mockDeleteDoc).toHaveBeenCalled();
  });

  it('returns empty sessions when clientId is empty', () => {
    mockOnSnapshot.mockImplementation(() => jest.fn());

    const { result } = renderHook(() => useSessions(''));

    expect(result.current.sessions).toHaveLength(0);
    expect(result.current.loading).toBe(false);
  });
});
