import {
  normalizeUSDA,
  normalizeOFF,
  deduplicateByName,
  searchFoods,
} from '../../src/services/foodDatabase';

// Minimal fetch mock helpers
const mockFetch = (response: unknown, ok = true) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => response,
  });
};

const VALID_USDA_FOOD = {
  fdcId: 171477,
  description: 'Chicken Breast, cooked',
  brandOwner: 'Generic',
  servingSize: 174,
  servingSizeUnit: 'g',
  dataType: 'SR Legacy',
  foodNutrients: [
    { nutrientId: 1008, value: 165 },
    { nutrientId: 1003, value: 31 },
    { nutrientId: 1005, value: 0 },
    { nutrientId: 1004, value: 3.6 },
  ],
};

const VALID_OFF_PRODUCT = {
  product_name: 'Greek Yogurt',
  brands: 'Fage, Other',
  serving_size: '170g',
  nutriments: {
    'energy-kcal_100g': 97,
    proteins_100g: 10,
    carbohydrates_100g: 4,
    fat_100g: 5,
  },
};

describe('normalizeUSDA', () => {
  it('returns a FoodItem for a valid USDA food', () => {
    const result = normalizeUSDA(VALID_USDA_FOOD);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Chicken Breast, cooked');
    expect(result!.source).toBe('usda');
    expect(result!.per100g.calories).toBe(165);
    expect(result!.per100g.protein).toBe(31);
    expect(result!.per100g.carbs).toBe(0);
    expect(result!.per100g.fat).toBe(3.6);
    expect(result!.servingSize).toBe(174);
    expect(result!.servingLabel).toBe('174g');
    expect(result!.id).toBe('usda-171477');
  });

  it('returns null when calories nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1008),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when protein nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1003),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when carbs nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1005),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('returns null when fat nutrient is missing', () => {
    const food = {
      ...VALID_USDA_FOOD,
      foodNutrients: VALID_USDA_FOOD.foodNutrients.filter((n) => n.nutrientId !== 1004),
    };
    expect(normalizeUSDA(food)).toBeNull();
  });

  it('defaults servingSize to 100 and servingLabel to "100g" when not provided', () => {
    const food = { ...VALID_USDA_FOOD, servingSize: undefined, servingSizeUnit: undefined };
    const result = normalizeUSDA(food);
    expect(result!.servingSize).toBe(100);
    expect(result!.servingLabel).toBe('100g');
  });
});

describe('normalizeOFF', () => {
  it('returns a FoodItem for a valid OFF product', () => {
    const result = normalizeOFF(VALID_OFF_PRODUCT);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Greek Yogurt');
    expect(result!.brand).toBe('Fage');
    expect(result!.source).toBe('off');
    expect(result!.per100g.calories).toBe(97);
    expect(result!.per100g.protein).toBe(10);
    expect(result!.servingSize).toBe(170);
    expect(result!.servingLabel).toBe('170g');
  });

  it('returns null when product_name is missing', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, product_name: undefined })).toBeNull();
  });

  it('returns null when product_name is empty string', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, product_name: '  ' })).toBeNull();
  });

  it('returns null when calories are missing', () => {
    const product = {
      ...VALID_OFF_PRODUCT,
      nutriments: { ...VALID_OFF_PRODUCT.nutriments, 'energy-kcal_100g': undefined },
    };
    expect(normalizeOFF(product)).toBeNull();
  });

  it('returns null when nutriments is missing', () => {
    expect(normalizeOFF({ ...VALID_OFF_PRODUCT, nutriments: undefined })).toBeNull();
  });

  it('defaults servingSize to 100 when serving_size has no gram value', () => {
    const product = { ...VALID_OFF_PRODUCT, serving_size: '1 cup' };
    const result = normalizeOFF(product);
    expect(result!.servingSize).toBe(100);
  });

  it('uses only the first brand when multiple brands are listed', () => {
    const result = normalizeOFF(VALID_OFF_PRODUCT);
    expect(result!.brand).toBe('Fage');
  });
});

describe('deduplicateByName', () => {
  const makeFood = (id: string, name: string) => ({
    id,
    name,
    source: 'usda' as const,
    servingSize: 100,
    servingLabel: '100g',
    per100g: { calories: 100, protein: 10, carbs: 10, fat: 5 },
  });

  it('removes items with duplicate names (case-insensitive)', () => {
    const items = [
      makeFood('1', 'Chicken Breast'),
      makeFood('2', 'chicken breast'),
      makeFood('3', 'Brown Rice'),
    ];
    const result = deduplicateByName(items);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('1');
    expect(result[1].id).toBe('3');
  });

  it('preserves all items when all names are unique', () => {
    const items = [makeFood('1', 'Apple'), makeFood('2', 'Banana'), makeFood('3', 'Cherry')];
    expect(deduplicateByName(items)).toHaveLength(3);
  });

  it('returns empty array for empty input', () => {
    expect(deduplicateByName([])).toEqual([]);
  });
});

describe('searchFoods', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns USDA results only when USDA returns 3 or more', async () => {
    const usdaFood = {
      fdcId: 1,
      description: 'Apple',
      foodNutrients: [
        { nutrientId: 1008, value: 52 },
        { nutrientId: 1003, value: 0.3 },
        { nutrientId: 1005, value: 14 },
        { nutrientId: 1004, value: 0.2 },
      ],
      dataType: 'SR Legacy',
    };
    mockFetch({ foods: [usdaFood, usdaFood, usdaFood] });
    const results = await searchFoods('apple');
    expect(results).toHaveLength(3);
    expect(global.fetch).toHaveBeenCalledTimes(1); // only USDA called
  });

  it('merges USDA and OFF results when USDA returns fewer than 3', async () => {
    const usdaFood = {
      fdcId: 2,
      description: 'Banana',
      foodNutrients: [
        { nutrientId: 1008, value: 89 },
        { nutrientId: 1003, value: 1.1 },
        { nutrientId: 1005, value: 23 },
        { nutrientId: 1004, value: 0.3 },
      ],
      dataType: 'SR Legacy',
    };
    const offProduct = {
      product_name: 'Organic Banana',
      nutriments: {
        'energy-kcal_100g': 90,
        proteins_100g: 1,
        carbohydrates_100g: 23,
        fat_100g: 0,
      },
    };
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ foods: [usdaFood] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ products: [offProduct] }) });
    global.fetch = global.fetch as jest.Mock;
    // Re-setup the mock for sequential calls
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ foods: [usdaFood] }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ products: [offProduct] }) });

    const results = await searchFoods('banana');
    expect(results).toHaveLength(2);
    expect(results[0].source).toBe('usda');
    expect(results[1].source).toBe('off');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('falls back to OFF when USDA throws', async () => {
    const offProduct = {
      product_name: 'Oat Milk',
      nutriments: {
        'energy-kcal_100g': 45,
        proteins_100g: 1,
        carbohydrates_100g: 6,
        fat_100g: 1.5,
      },
    };
    global.fetch = jest.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ products: [offProduct] }) });

    const results = await searchFoods('oat milk');
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('off');
  });
});
