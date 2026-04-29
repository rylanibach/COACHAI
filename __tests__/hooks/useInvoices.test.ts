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
  doc: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: class MockTimestamp { toDate() { return new Date(); } static now() { return new MockTimestamp(); } },
}));

jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: jest.fn(),
}));

import { renderHook, act } from '@testing-library/react-native';
import { collection, onSnapshot, addDoc, updateDoc, doc, query, orderBy } from 'firebase/firestore';
import { useAuth } from '../../src/hooks/useAuth';
import { useInvoices } from '../../src/hooks/useInvoices';

const mockOnSnapshot = onSnapshot as jest.Mock;
const mockAddDoc = addDoc as jest.Mock;
const mockUpdateDoc = updateDoc as jest.Mock;
const mockCollection = collection as jest.Mock;
const mockDoc = doc as jest.Mock;
const mockQuery = query as jest.Mock;
const mockOrderBy = orderBy as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;

const stableUser = { id: 'user-1' };

describe('useInvoices', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.mockReturnValue('mock-query');
    mockOrderBy.mockReturnValue('mock-orderby');
    mockCollection.mockReturnValue('mock-collection');
    mockDoc.mockReturnValue('mock-doc');
    mockUseAuth.mockReturnValue({ user: stableUser, loading: false });
  });

  it('loads invoices from Firestore via onSnapshot', () => {
    const mockDocs = [
      {
        id: 'invoice-1',
        data: () => ({
          clientId: 'client-1',
          amount: 150,
          description: 'Coaching session - 1hr',
          status: 'sent',
          dueDate: new Date('2024-04-01'),
          createdAt: new Date('2024-03-20'),
        }),
      },
    ];

    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: mockDocs });
      return jest.fn();
    });

    const { result } = renderHook(() => useInvoices('client-1'));

    expect(result.current.invoices).toHaveLength(1);
    expect(result.current.invoices[0].amount).toBe(150);
    expect(result.current.invoices[0].status).toBe('sent');
    expect(result.current.loading).toBe(false);
  });

  it('exposes addInvoice function', () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockAddDoc.mockResolvedValue({ id: 'new-invoice-id' });

    const { result } = renderHook(() => useInvoices('client-1'));

    expect(typeof result.current.addInvoice).toBe('function');

    act(() => {
      result.current.addInvoice({
        coachId: 'coach-1',
        coachName: 'Jane Coach',
        clientName: 'John Athlete',
        amount: 20000,
        description: 'Monthly coaching package',
        status: 'sent',
        dueDate: new Date('2024-05-01'),
      });
    });

    expect(mockAddDoc).toHaveBeenCalled();
  });

  it('exposes updateInvoice function', async () => {
    mockOnSnapshot.mockImplementation((_q: unknown, callback: (snap: unknown) => void) => {
      callback({ docs: [] });
      return jest.fn();
    });
    mockUpdateDoc.mockResolvedValue(undefined);

    const { result } = renderHook(() => useInvoices('client-1'));

    expect(typeof result.current.updateInvoice).toBe('function');

    await act(async () => {
      await result.current.updateInvoice('invoice-1', { status: 'paid' });
    });

    expect(mockUpdateDoc).toHaveBeenCalled();
  });

  it('returns empty invoices when clientId is empty', () => {
    mockOnSnapshot.mockImplementation(() => jest.fn());

    const { result } = renderHook(() => useInvoices(''));

    expect(result.current.invoices).toHaveLength(0);
    expect(result.current.loading).toBe(false);
  });

  it('returns empty invoices when user is null', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    mockOnSnapshot.mockImplementation(() => jest.fn());

    const { result } = renderHook(() => useInvoices('client-1'));

    expect(result.current.invoices).toHaveLength(0);
    expect(result.current.loading).toBe(false);
  });
});
