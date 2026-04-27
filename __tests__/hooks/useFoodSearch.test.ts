import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useFoodSearch } from '../../src/hooks/useFoodSearch';

jest.mock('../../src/services/foodDatabase', () => ({
  searchFoods: jest.fn(),
}));

import { searchFoods } from '../../src/services/foodDatabase';
const mockSearchFoods = searchFoods as jest.Mock;

const MOCK_FOOD = {
  id: 'usda-1',
  name: 'Chicken Breast',
  source: 'usda' as const,
  servingSize: 174,
  servingLabel: '174g',
  per100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
};

beforeEach(() => {
  jest.useFakeTimers();
  mockSearchFoods.mockResolvedValue([]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('useFoodSearch', () => {
  it('starts with empty state', () => {
    const { result } = renderHook(() => useFoodSearch());
    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('sets loading to true immediately when query is set', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    expect(result.current.loading).toBe(true);
  });

  it('does not call searchFoods before 300ms debounce', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(299); });
    expect(mockSearchFoods).not.toHaveBeenCalled();
  });

  it('calls searchFoods after 300ms and returns results', async () => {
    mockSearchFoods.mockResolvedValue([MOCK_FOOD]);
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSearchFoods).toHaveBeenCalledWith('chicken');
    expect(result.current.results).toEqual([MOCK_FOOD]);
    expect(result.current.error).toBeNull();
  });

  it('resets results and loading when query is cleared', () => {
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { result.current.setQuery(''); });
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it('debounces rapid input — only calls searchFoods once for final value', async () => {
    mockSearchFoods.mockResolvedValue([]);
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('c'); });
    act(() => { jest.advanceTimersByTime(100); });
    act(() => { result.current.setQuery('ch'); });
    act(() => { jest.advanceTimersByTime(100); });
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockSearchFoods).toHaveBeenCalledTimes(1);
    expect(mockSearchFoods).toHaveBeenCalledWith('chicken');
  });

  it('sets error message when searchFoods throws', async () => {
    mockSearchFoods.mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(
      'Search unavailable. You can still add manually.'
    );
    expect(result.current.results).toEqual([]);
  });

  it('does not update state after unmount during in-flight request', async () => {
    let resolveSearch!: (v: typeof MOCK_FOOD[]) => void;
    mockSearchFoods.mockReturnValue(
      new Promise<typeof MOCK_FOOD[]>((res) => { resolveSearch = res; })
    );
    const { result, unmount } = renderHook(() => useFoodSearch());
    act(() => { result.current.setQuery('chicken'); });
    act(() => { jest.advanceTimersByTime(300); });
    unmount();
    // Resolve after unmount — should not throw
    await act(async () => { resolveSearch([]); });
  });
});
