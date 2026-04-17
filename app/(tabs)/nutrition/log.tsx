import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useNutrition } from '@/src/hooks/useNutrition';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Meal } from '@/src/models';

type EditableMeal = {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  time: string;
};

const now = new Date();
const DEFAULT_TIME = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

const BLANK_MEAL: EditableMeal = {
  name: '',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  time: DEFAULT_TIME,
};

// Quick-add common foods
const QUICK_FOODS = [
  { name: 'Chicken Breast (100g)', calories: 165, protein: 31, carbs: 0, fat: 4 },
  { name: 'Brown Rice (100g)', calories: 216, protein: 5, carbs: 45, fat: 2 },
  { name: 'Egg (1 large)', calories: 78, protein: 6, carbs: 1, fat: 5 },
  { name: 'Banana', calories: 89, protein: 1, carbs: 23, fat: 0 },
  { name: 'Protein Shake', calories: 120, protein: 25, carbs: 3, fat: 2 },
  { name: 'Greek Yogurt (170g)', calories: 100, protein: 17, carbs: 6, fat: 1 },
];

export default function LogMealScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { logMeal } = useNutrition(user?.id ?? '');
  const [meals, setMeals] = useState<EditableMeal[]>([{ ...BLANK_MEAL }]);
  const [waterGlasses, setWaterGlasses] = useState(0);
  const [saving, setSaving] = useState(false);

  function addMeal() {
    setMeals((prev) => [...prev, { ...BLANK_MEAL }]);
  }

  function removeMeal(i: number) {
    setMeals((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateMeal(i: number, field: keyof EditableMeal, value: string) {
    setMeals((prev) => prev.map((m, idx) => idx === i ? { ...m, [field]: value } : m));
  }

  function applyQuickFood(mealIdx: number, food: typeof QUICK_FOODS[0]) {
    setMeals((prev) =>
      prev.map((m, i) =>
        i === mealIdx
          ? {
              ...m,
              name: food.name,
              calories: String(food.calories),
              protein: String(food.protein),
              carbs: String(food.carbs),
              fat: String(food.fat),
            }
          : m
      )
    );
  }

  const totals = meals.reduce(
    (acc, m) => ({
      calories: acc.calories + (parseInt(m.calories) || 0),
      protein: acc.protein + (parseInt(m.protein) || 0),
      carbs: acc.carbs + (parseInt(m.carbs) || 0),
      fat: acc.fat + (parseInt(m.fat) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  async function handleSave() {
    const validMeals = meals.filter((m) => m.name.trim() && m.calories);
    if (validMeals.length === 0) {
      Alert.alert('No meals', 'Add at least one meal with a name and calories.');
      return;
    }
    if (!user?.id) return;

    const parsedMeals: Meal[] = validMeals.map((m) => ({
      name: m.name.trim(),
      calories: parseInt(m.calories) || 0,
      protein: parseInt(m.protein) || 0,
      carbs: parseInt(m.carbs) || 0,
      fat: parseInt(m.fat) || 0,
      time: m.time || DEFAULT_TIME,
    }));

    setSaving(true);
    try {
      await logMeal({
        athleteId: user.id,
        date: new Date(),
        meals: parsedMeals,
        totalCalories: totals.calories,
        totalProtein: totals.protein,
        totalCarbs: totals.carbs,
        totalFat: totals.fat,
        waterGlasses,
      });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save meals. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Running totals */}
        <View style={[styles.totalsCard, SHADOWS.sm]}>
          <Text style={styles.totalsTitle}>Today's Total</Text>
          <View style={styles.totalsRow}>
            <TotalPill label="Calories" value={`${totals.calories}`} color={COLORS.primary} />
            <TotalPill label="Protein" value={`${totals.protein}g`} color="#8B5CF6" />
            <TotalPill label="Carbs" value={`${totals.carbs}g`} color={COLORS.secondary} />
            <TotalPill label="Fat" value={`${totals.fat}g`} color="#EF4444" />
          </View>
        </View>

        {/* Meal entries */}
        {meals.map((meal, i) => (
          <View key={i} style={[styles.mealCard, SHADOWS.sm]}>
            <View style={styles.mealCardHeader}>
              <View style={styles.mealIndexCircle}>
                <Text style={styles.mealIndexText}>{i + 1}</Text>
              </View>
              <Text style={styles.mealCardTitle}>Meal {i + 1}</Text>
              {meals.length > 1 && (
                <TouchableOpacity onPress={() => removeMeal(i)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick food pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll}>
              {QUICK_FOODS.map((food) => (
                <TouchableOpacity
                  key={food.name}
                  style={styles.quickPill}
                  onPress={() => applyQuickFood(i, food)}
                >
                  <Text style={styles.quickPillText}>{food.name.split(' (')[0]}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TextInput
              style={styles.input}
              placeholder="Food name"
              placeholderTextColor={COLORS.textLight}
              value={meal.name}
              onChangeText={(v) => updateMeal(i, 'name', v)}
            />

            <View style={styles.macroRow}>
              <View style={styles.macroField}>
                <Text style={styles.macroLabel}>Calories</Text>
                <TextInput
                  style={styles.macroInput}
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  value={meal.calories}
                  onChangeText={(v) => updateMeal(i, 'calories', v)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.macroLabel}>Protein (g)</Text>
                <TextInput
                  style={styles.macroInput}
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  value={meal.protein}
                  onChangeText={(v) => updateMeal(i, 'protein', v)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.macroLabel}>Carbs (g)</Text>
                <TextInput
                  style={styles.macroInput}
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  value={meal.carbs}
                  onChangeText={(v) => updateMeal(i, 'carbs', v)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.macroField}>
                <Text style={styles.macroLabel}>Fat (g)</Text>
                <TextInput
                  style={styles.macroInput}
                  placeholder="0"
                  placeholderTextColor={COLORS.textLight}
                  value={meal.fat}
                  onChangeText={(v) => updateMeal(i, 'fat', v)}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              placeholder="Time (HH:MM)"
              placeholderTextColor={COLORS.textLight}
              value={meal.time}
              onChangeText={(v) => updateMeal(i, 'time', v)}
            />
          </View>
        ))}

        {/* Water tracking */}
        <View style={[styles.mealCard, SHADOWS.sm]}>
          <View style={styles.mealCardHeader}>
            <Ionicons name="water-outline" size={20} color="#0EA5E9" />
            <Text style={[styles.mealCardTitle, { color: '#0EA5E9' }]}>Water Intake</Text>
            <Text style={styles.waterCount}>{waterGlasses} / 8 glasses</Text>
          </View>
          <View style={styles.waterRow}>
            {[...Array(8)].map((_, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.waterGlass, i < waterGlasses && styles.waterGlassFilled]}
                onPress={() => setWaterGlasses(i < waterGlasses ? i : i + 1)}
              >
                <Ionicons
                  name={i < waterGlasses ? 'water' : 'water-outline'}
                  size={24}
                  color={i < waterGlasses ? '#0EA5E9' : COLORS.border}
                />
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.waterHint}>Tap glasses to log — tap again to reduce</Text>
        </View>

        {/* Add another meal */}
        <TouchableOpacity style={styles.addMealButton} onPress={addMeal}>
          <Ionicons name="add-circle-outline" size={20} color={COLORS.secondary} />
          <Text style={styles.addMealText}>Add Another Meal</Text>
        </TouchableOpacity>

        {/* Save */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.saveButtonText}>Save Meals</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TotalPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.totalPill}>
      <Text style={[styles.totalPillValue, { color }]}>{value}</Text>
      <Text style={styles.totalPillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 16, gap: 12 },

  totalsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  totalsTitle: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 10 },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  totalPill: { alignItems: 'center', gap: 2 },
  totalPillValue: { fontSize: 18, fontWeight: '800' },
  totalPillLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '500' },

  mealCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
  },
  mealCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  mealIndexCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealIndexText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  mealCardTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },

  quickScroll: { marginBottom: 10 },
  quickPill: {
    backgroundColor: COLORS.secondary + '18',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  quickPillText: { fontSize: 12, color: COLORS.secondary, fontWeight: '600' },

  input: {
    height: 46,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  macroRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  macroField: { flex: 1 },
  macroLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  macroInput: {
    height: 42,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 14,
    color: COLORS.text,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  addMealButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 16,
    borderWidth: 1.5,
    borderColor: COLORS.secondary,
    borderStyle: 'dashed',
  },
  addMealText: { fontSize: 15, color: COLORS.secondary, fontWeight: '600' },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.secondary,
    borderRadius: 14,
    paddingVertical: 16,
    ...SHADOWS.md,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#fff' },

  waterCount: { fontSize: 13, fontWeight: '700', color: '#0EA5E9' },
  waterRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 },
  waterGlass: { padding: 6 },
  waterGlassFilled: {},
  waterHint: { fontSize: 11, color: COLORS.textLight, textAlign: 'center', marginTop: 4 },
});
