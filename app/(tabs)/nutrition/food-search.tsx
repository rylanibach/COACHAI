import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useNutrition } from '@/src/hooks/useNutrition';
import { useFoodSearch } from '@/src/hooks/useFoodSearch';
import { useRecentFoods } from '@/src/hooks/useRecentFoods';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { FoodItem, Meal } from '@/src/models';

const SERVING_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3];

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function FoodSearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { logs: todayLogs, logMeal } = useNutrition(user?.id ?? '', todayDateStr());
  const { query, setQuery, results, loading, error } = useFoodSearch();
  const recentFoods = useRecentFoods(user?.id ?? '');

  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servings, setServings] = useState(1);
  const [gramsText, setGramsText] = useState('100');
  const [saving, setSaving] = useState(false);

  const isSearching = query.trim().length > 0;
  const displayList = isSearching ? results : recentFoods;
  const showEmpty = !isSearching && recentFoods.length === 0;
  const showNoResults = isSearching && !loading && results.length === 0 && !error;

  const openFood = useCallback((food: FoodItem) => {
    setSelectedFood(food);
    setServings(1);
    setGramsText(String(food.servingSize));
  }, []); // state setters are stable across renders

  function closeFood() {
    setSelectedFood(null);
  }

  function handleServingsChange(val: number) {
    if (!selectedFood) return;
    setServings(val);
    setGramsText(String(Math.round(selectedFood.servingSize * val)));
  }

  function handleGramsChange(text: string) {
    const cleaned = text.replace(/[^0-9]/g, '');
    setGramsText(cleaned);
    if (selectedFood && cleaned) {
      setServings(
        parseFloat((parseInt(cleaned) / selectedFood.servingSize).toFixed(2))
      );
    }
  }

  function computeMacros(): { calories: number; protein: number; carbs: number; fat: number } {
    if (!selectedFood) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    const grams = parseInt(gramsText) || 0;
    const factor = grams / 100;
    return {
      calories: Math.round(selectedFood.per100g.calories * factor),
      protein: Math.round(selectedFood.per100g.protein * factor),
      carbs: Math.round(selectedFood.per100g.carbs * factor),
      fat: Math.round(selectedFood.per100g.fat * factor),
    };
  }

  async function handleAddToLog() {
    if (!selectedFood || !user?.id) return;
    const grams = parseInt(gramsText) || 0;
    if (grams === 0) {
      Alert.alert('Invalid serving', 'Enter a gram amount greater than zero.');
      return;
    }
    const macros = computeMacros();
    const meal: Meal = {
      name: selectedFood.name,
      calories: macros.calories,
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
      time: nowTimeStr(),
    };

    setSaving(true);
    try {
      const existingLog = todayLogs[0];
      if (existingLog) {
        // Append to today's existing log document
        const { updateDoc, doc } = await import('firebase/firestore');
        const db = (await import('@/src/services/firebase')).getDb();
        await updateDoc(doc(db, 'nutrition', existingLog.id), {
          meals: [...existingLog.meals, meal],
          totalCalories: existingLog.totalCalories + macros.calories,
          totalProtein: existingLog.totalProtein + macros.protein,
          totalCarbs: existingLog.totalCarbs + macros.carbs,
          totalFat: existingLog.totalFat + macros.fat,
        });
      } else {
        // No log for today yet — create one
        await logMeal({
          athleteId: user.id,
          date: new Date(),
          meals: [meal],
          totalCalories: macros.calories,
          totalProtein: macros.protein,
          totalCarbs: macros.carbs,
          totalFat: macros.fat,
          waterGlasses: 0,
        });
      }
      closeFood();
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save meal. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const macros = computeMacros();

  const renderItem = useCallback(
    ({ item }: { item: FoodItem }) => {
      const defaultCals = Math.round(
        (item.per100g.calories * item.servingSize) / 100
      );
      return (
        <TouchableOpacity
          style={[styles.foodRow, SHADOWS.sm]}
          onPress={() => openFood(item)}
          activeOpacity={0.75}
        >
          <View style={styles.foodRowLeft}>
            <Text style={styles.foodName} numberOfLines={1}>
              {item.name}
            </Text>
            {item.brand && (
              <Text style={styles.foodBrand} numberOfLines={1}>
                {item.brand}
              </Text>
            )}
          </View>
          <View style={styles.foodRowRight}>
            <Text style={styles.foodCalories}>{defaultCals} kcal</Text>
            <Text style={styles.foodServing}>{item.servingLabel}</Text>
          </View>
        </TouchableOpacity>
      );
    },
    [openFood]  // ← proper dep, remove eslint-disable comment
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search foods..."
          placeholderTextColor={COLORS.textLight}
          value={query}
          onChangeText={setQuery}
          autoFocus
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
        {loading && <ActivityIndicator size="small" color={COLORS.primary} />}
      </View>

      <Text style={styles.sectionLabel}>
        {isSearching ? 'Search Results' : 'Recent Foods'}
      </Text>

      {showEmpty ? (
        <View style={styles.emptyState}>
          <Ionicons name="time-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>
            {'No recent foods yet.\nSearch above to get started.'}
          </Text>
        </View>
      ) : showNoResults ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>
            {`No results for "${query}".\nTry a different spelling or add manually.`}
          </Text>
        </View>
      ) : error ? (
        <View style={styles.emptyState}>
          <Ionicons name="wifi-outline" size={40} color={COLORS.textLight} />
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={displayList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={[styles.manualContainer, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={styles.manualButton}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/nutrition/log' as any)}
          activeOpacity={0.8}
        >
          <Ionicons name="create-outline" size={16} color={COLORS.textSecondary} />
          <Text style={styles.manualButtonText}>Enter manually</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={!!selectedFood}
        animationType="slide"
        transparent
        onRequestClose={closeFood}
      >
        <TouchableOpacity style={styles.backdrop} onPress={closeFood} activeOpacity={1} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheet}
        >
          {selectedFood && (
            <ScrollView
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetFoodName}>{selectedFood.name}</Text>
              {selectedFood.brand && (
                <Text style={styles.sheetBrand}>{selectedFood.brand}</Text>
              )}
              <Text style={styles.sheetLabel}>
                Servings ({selectedFood.servingLabel})
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.servingScroll}>
                {SERVING_OPTIONS.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.servingPill, servings === s && styles.servingPillActive]}
                    onPress={() => handleServingsChange(s)}
                  >
                    <Text style={[styles.servingPillText, servings === s && styles.servingPillTextActive]}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.sheetLabel}>Or enter grams</Text>
              <View style={styles.gramsRow}>
                <TextInput
                  style={styles.gramsInput}
                  value={gramsText}
                  onChangeText={handleGramsChange}
                  keyboardType="numeric"
                  placeholder="100"
                  placeholderTextColor={COLORS.textLight}
                />
                <Text style={styles.gramsUnit}>g</Text>
              </View>
              <View style={styles.macroPreview}>
                <MacroPill label="Calories" value={macros.calories} color={COLORS.primary} />
                <MacroPill label="Protein" value={macros.protein} color="#8B5CF6" unit="g" />
                <MacroPill label="Carbs" value={macros.carbs} color={COLORS.secondary} unit="g" />
                <MacroPill label="Fat" value={macros.fat} color="#EF4444" unit="g" />
              </View>
              <TouchableOpacity
                style={[styles.addButton, saving && styles.addButtonDisabled]}
                onPress={handleAddToLog}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Add to Log</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function MacroPill({ label, value, color, unit = '' }: { label: string; value: number; color: string; unit?: string }) {
  return (
    <View style={styles.macroPill}>
      <Text style={[styles.macroPillValue, { color }]}>{value}{unit}</Text>
      <Text style={styles.macroPillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    margin: 16, marginBottom: 8, borderRadius: 12, paddingHorizontal: 12,
    paddingVertical: 10, gap: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.text },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginHorizontal: 16, marginBottom: 8 },
  listContent: { paddingHorizontal: 16, paddingBottom: 120 },
  foodRow: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
  },
  foodRowLeft: { flex: 1, marginRight: 12 },
  foodName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  foodBrand: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  foodRowRight: { alignItems: 'flex-end' },
  foodCalories: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  foodServing: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32, paddingBottom: 80 },
  emptyText: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  manualContainer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: COLORS.background, borderTopWidth: 1, borderTopColor: COLORS.border,
    paddingTop: 12, paddingHorizontal: 16,
  },
  manualButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.border,
  },
  manualButtonText: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  sheetContent: { padding: 24, paddingBottom: 40 },
  sheetHandle: { width: 40, height: 4, backgroundColor: COLORS.border, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetFoodName: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  sheetBrand: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 8 },
  sheetLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginTop: 16, marginBottom: 8 },
  servingScroll: { marginBottom: 4 },
  servingPill: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  servingPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  servingPillText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  servingPillTextActive: { color: '#fff' },
  gramsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gramsInput: {
    width: 100, height: 46, backgroundColor: COLORS.background, borderRadius: 10,
    paddingHorizontal: 14, fontSize: 16, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border,
  },
  gramsUnit: { fontSize: 16, color: COLORS.textSecondary, fontWeight: '600' },
  macroPreview: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: COLORS.background, borderRadius: 14, padding: 16, marginTop: 16,
  },
  macroPill: { alignItems: 'center', gap: 4 },
  macroPillValue: { fontSize: 20, fontWeight: '800' },
  macroPillLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
  addButton: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  addButtonDisabled: { opacity: 0.6 },
  addButtonText: { fontSize: 17, fontWeight: '700', color: '#fff' },
});
