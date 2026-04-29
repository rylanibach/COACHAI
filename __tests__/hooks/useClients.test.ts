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
import { useClients } from '../../src/hooks/useClients';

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

describe('useClients', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.mockReturnValue('mock-query');
    mockOrderBy.mockReturnValue('mock-orderby');
    mockCollection.mockReturnValue('mock-collection');
    mockDoc.mockReturnValue('mock-doc');
    mockUseAuth.mockReturnValue({ user: stableUser, loading: false });
  });

  it('loads clients from Firestore via onSnapshot', () => {
    const mockDocs = [
      {
        id: 'client-1',
        data: () => ({
          name: 'Alice Smith',
          email: 'alice@example.com',
          phone: '555-1111',
          photo: null,
          goals: 'Get promoted',
          tags: ['executive'],
          coachingType: 'Career',
          status: 'active',
          startDate: new Date('2024-01-01'),
          notes: '',
          createdAt: new Date('2024-01-01'),
        }),
      },
    ];

    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: mockDocs });
      return jest.fn();
    });

    const { result } = renderHook(() => useClients());

    expect(result.current.clients).toHaveLength(1);
    expect(result.current.clients[0].name).toBe('Alice Smith');
    expect(result.current.loading).toBe(false);
  });

  it('exposes addClient function', () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockAddDoc.mockResolvedValue({ id: 'new-id' });

    const { result } = renderHook(() => useClients());

    expect(typeof result.current.addClient).toBe('function');

    act(() => {
      result.current.addClient({
        name: 'Bob Jones',
        email: 'bob@example.com',
        phone: '',
        photo: null,
        goals: '',
        tags: [],
        coachingType: 'Life',
        status: 'active',
        startDate: new Date(),
        notes: '',
      });
    });

    expect(mockAddDoc).toHaveBeenCalled();
  });

  it('exposes updateClient function', async () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockUpdateDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useClients());

    expect(typeof result.current.updateClient).toBe('function');

    await act(async () => {
      await result.current.updateClient('client-1', { name: 'Updated Name' });
    });

    expect(mockUpdateDoc).toHaveBeenCalled();
  });

  it('exposes deleteClient function', async () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockDeleteDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useClients());

    expect(typeof result.current.deleteClient).toBe('function');

    await act(async () => {
      await result.current.deleteClient('client-1');
    });

    expect(mockDeleteDoc).toHaveBeenCalled();
  });

  it('returns empty clients when user is null', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockOnSnapshot.mockImplementation(() => jest.fn());

    const { result } = renderHook(() => useClients());

    expect(result.current.clients).toHaveLength(0);
    expect(result.current.loading).toBe(false);
  });
});
