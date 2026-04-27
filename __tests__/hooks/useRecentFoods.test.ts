import { renderHook } from '@testing-library/react-native';
import { useRecentFoods } from '../../src/hooks/useRecentFoods';

jest.mock('../../src/hooks/useNutrition', () => ({
  useNutrition: jest.fn(),
}));

import { useNutrition } from '../../src/hooks/useNutrition';
const mockUseNutrition = useNutrition as jest.Mock;

const MEAL_CHICKEN = { name: 'Chicken Breast', calories: 280, protein: 54, carbs: 0, fat: 7, time: '12:00' };
const MEAL_RICE = { name: 'Brown Rice', calories: 200, protein: 4, carbs: 42, fat: 2, time: '12:00' };

describe('useRecentFoods', () => {
  it('returns empty array when there are no logs', () => {
    mockUseNutrition.mockReturnValue({ logs: [], loading: false });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toEqual([]);
  });

  it('extracts unique meals and returns them as FoodItems', () => {
    mockUseNutrition.mockReturnValue({
      logs: [{ id: 'log1', meals: [MEAL_CHICKEN, MEAL_RICE] }],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(2);
    expect(result.current[0].name).toBe('Chicken Breast');
    expect(result.current[0].source).toBe('recent');
    expect(result.current[0].per100g.calories).toBe(280);
    expect(result.current[1].name).toBe('Brown Rice');
  });

  it('deduplicates meals with the same name (case-insensitive)', () => {
    mockUseNutrition.mockReturnValue({
      logs: [
        { id: 'log1', meals: [MEAL_CHICKEN] },
        { id: 'log2', meals: [{ ...MEAL_CHICKEN, name: 'chicken breast' }] },
      ],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(1);
    expect(result.current[0].name).toBe('Chicken Breast');
  });

  it('returns at most 20 foods', () => {
    const meals = Array.from({ length: 25 }, (_, i) => ({
      name: `Food ${i}`,
      calories: 100,
      protein: 10,
      carbs: 10,
      fat: 5,
      time: '12:00',
    }));
    mockUseNutrition.mockReturnValue({
      logs: [{ id: 'log1', meals }],
      loading: false,
    });
    const { result } = renderHook(() => useRecentFoods('athlete-1'));
    expect(result.current).toHaveLength(20);
  });

  it('calls useNutrition without a dateStr so all logs are returned', () => {
    mockUseNutrition.mockReturnValue({ logs: [], loading: false });
    renderHook(() => useRecentFoods('athlete-1'));
    expect(mockUseNutrition).toHaveBeenCalledWith('athlete-1', undefined);
  });
});
