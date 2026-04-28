import { renderHook, act } from '@testing-library/react-native';
import { useHealthData } from '@/src/hooks/useHealthData';
import * as HealthService from '@/src/services/health';
import type { HealthWorkout } from '@/src/models';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  setDoc: jest.fn().mockResolvedValue(undefined),
  serverTimestamp: jest.fn(() => ({ _methodName: 'serverTimestamp' })),
}));

jest.mock('@/src/services/firebase', () => ({
  getDb: jest.fn(() => ({})),
}));

jest.mock('@/src/services/health', () => ({
  requestPermissions: jest.fn(),
  getRecentWorkoutSessions: jest.fn(),
  getTodaySteps: jest.fn(),
  getTodayActiveCalories: jest.fn(),
}));

const mockService = HealthService as jest.Mocked<typeof HealthService>;

const FAKE_WORKOUT: HealthWorkout = {
  id: 'w1',
  type: 'Running',
  startDate: new Date('2026-04-26T08:00:00Z'),
  endDate: new Date('2026-04-26T08:30:00Z'),
  durationMinutes: 30,
  caloriesBurned: 280,
  source: 'healthkit',
};

describe('useHealthData', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts with unknown permission status and empty data', () => {
    const { result } = renderHook(() => useHealthData());
    expect(result.current.permissionStatus).toBe('unknown');
    expect(result.current.recentWorkouts).toEqual([]);
    expect(result.current.todaySteps).toBe(0);
    expect(result.current.todayActiveCalories).toBe(0);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('sets permissionStatus to granted when service returns true', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(0);
    mockService.getTodayActiveCalories.mockResolvedValue(0);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.permissionStatus).toBe('granted');
  });

  it('sets permissionStatus to denied when service returns false', async () => {
    mockService.requestPermissions.mockResolvedValue(false);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.permissionStatus).toBe('denied');
  });

  it('fetches today stats automatically when permission becomes granted', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(8432);
    mockService.getTodayActiveCalories.mockResolvedValue(340);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(result.current.todaySteps).toBe(8432);
    expect(result.current.todayActiveCalories).toBe(340);
  });

  it('does not fetch today stats when permission is denied', async () => {
    mockService.requestPermissions.mockResolvedValue(false);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
    });
    expect(mockService.getTodaySteps).not.toHaveBeenCalled();
    expect(mockService.getTodayActiveCalories).not.toHaveBeenCalled();
  });

  it('populates recentWorkouts after fetchRecentWorkouts', async () => {
    mockService.requestPermissions.mockResolvedValue(true);
    mockService.getTodaySteps.mockResolvedValue(0);
    mockService.getTodayActiveCalories.mockResolvedValue(0);
    mockService.getRecentWorkoutSessions.mockResolvedValue([FAKE_WORKOUT]);
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.requestPermissions();
      await result.current.fetchRecentWorkouts(7);
    });
    expect(result.current.recentWorkouts).toHaveLength(1);
    expect(result.current.recentWorkouts[0].type).toBe('Running');
    expect(result.current.recentWorkouts[0].durationMinutes).toBe(30);
  });

  it('sets loading true while fetching and false when done', async () => {
    let resolve!: (v: HealthWorkout[]) => void;
    mockService.getRecentWorkoutSessions.mockReturnValue(
      new Promise((r) => { resolve = r; })
    );
    const { result } = renderHook(() => useHealthData());
    act(() => { void result.current.fetchRecentWorkouts(); });
    expect(result.current.loading).toBe(true);
    await act(async () => { resolve([]); });
    expect(result.current.loading).toBe(false);
  });

  it('sets error when fetchRecentWorkouts throws', async () => {
    mockService.getRecentWorkoutSessions.mockRejectedValue(new Error('API error'));
    const { result } = renderHook(() => useHealthData());
    await act(async () => {
      await result.current.fetchRecentWorkouts();
    });
    expect(result.current.error).toBe('API error');
    expect(result.current.loading).toBe(false);
  });

  it('calls getRecentWorkoutSessions with 7 when no argument passed', async () => {
    mockService.getRecentWorkoutSessions.mockResolvedValue([]);
    const { result } = renderHook(() => useHealthData());
    await act(async () => { await result.current.fetchRecentWorkouts(); });
    expect(mockService.getRecentWorkoutSessions).toHaveBeenCalledWith(7);
  });
});
