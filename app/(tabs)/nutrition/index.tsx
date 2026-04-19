import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useNutrition } from '@/src/hooks/useNutrition';
import { COLORS, SHADOWS } from '@/src/utils/constants';


function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function NutritionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { logs, loading } = useNutrition(user?.id ?? '', todayStr());

  const calorieGoal = user?.calorieGoal ?? 2000;
  const proteinGoal = user?.proteinGoal ?? 150;
  const carbsGoal = user?.carbsGoal ?? 250;
  const fatGoal = user?.fatGoal ?? 65;

  const todayTotals = useMemo(() => {
    return logs.reduce(
      (acc, log) => ({
        calories: acc.calories + log.totalCalories,
        protein: acc.protein + log.totalProtein,
        carbs: acc.carbs + log.totalCarbs,
        fat: acc.fat + log.totalFat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [logs]);

  const todayMeals = useMemo(() => logs.flatMap((l) => l.meals), [logs]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const calorieProgress = Math.min(todayTotals.calories / calorieGoal, 1);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.headerTitle}>Nutrition</Text>
          <Text style={styles.headerSub}>Today's food log</Text>
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/nutrition/log' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* CTA banner if no goal set */}
        {!user?.calorieGoal && (
          <TouchableOpacity
            style={styles.ctaBanner}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onPress={() => router.push('/(tabs)/settings/goal-setup' as any)}
            activeOpacity={0.85}
          >
            <View style={styles.ctaLeft}>
              <Ionicons name="trophy-outline" size={22} color="#fff" />
              <View>
                <Text style={styles.ctaTitle}>Set Up Your Calorie Goal</Text>
                <Text style={styles.ctaSub}>Get a personalized daily target based on your stats</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        )}

        {/* Calorie ring card */}
        <View style={[styles.calorieCard, SHADOWS.md]}>
          <View style={styles.calorieCenter}>
            <Text style={styles.calorieNumber}>{todayTotals.calories}</Text>
            <Text style={styles.calorieLabel}>kcal eaten</Text>
            <Text style={styles.calorieGoal}>Goal: {calorieGoal}</Text>
          </View>
          {/* Progress bar */}
          <View style={styles.calorieBarTrack}>
            <View style={[styles.calorieBarFill, { width: `${calorieProgress * 100}%` }]} />
          </View>
          <Text style={styles.calorieRemaining}>
            {Math.max(0, calorieGoal - todayTotals.calories)} kcal remaining
          </Text>
        </View>

        {/* Macros row */}
        <View style={styles.macroRow}>
          <MacroCard label="Protein" value={todayTotals.protein} goal={proteinGoal} unit="g" color="#8B5CF6" />
          <MacroCard label="Carbs" value={todayTotals.carbs} goal={carbsGoal} unit="g" color={COLORS.secondary} />
          <MacroCard label="Fat" value={todayTotals.fat} goal={fatGoal} unit="g" color="#EF4444" />
        </View>

        {/* Today's Meals */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Meals</Text>
          <TouchableOpacity
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onPress={() => router.push('/(tabs)/nutrition/log' as any)}
          >
            <Text style={styles.sectionAction}>+ Add Meal</Text>
          </TouchableOpacity>
        </View>

        {todayMeals.length === 0 ? (
          <View style={styles.emptyMeals}>
            <Ionicons name="restaurant-outline" size={40} color={COLORS.textLight} />
            <Text style={styles.emptyMealsText}>No meals logged yet</Text>
          </View>
        ) : (
          todayMeals.map((meal, i) => (
            <View key={i} style={[styles.mealCard, SHADOWS.sm]}>
              <View style={styles.mealLeft}>
                <View style={styles.mealIconCircle}>
                  <Ionicons name="restaurant" size={16} color={COLORS.secondary} />
                </View>
                <View>
                  <Text style={styles.mealName}>{meal.name}</Text>
                  <Text style={styles.mealTime}>{meal.time}</Text>
                </View>
              </View>
              <View style={styles.mealRight}>
                <Text style={styles.mealCalories}>{meal.calories} kcal</Text>
                <Text style={styles.mealMacros}>
                  P:{meal.protein}g · C:{meal.carbs}g · F:{meal.fat}g
                </Text>
              </View>
            </View>
          ))
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

function MacroCard({ label, value, goal, unit, color }: {
  label: string; value: number; goal: number; unit: string; color: string;
}) {
  const pct = Math.min(value / goal, 1);
  return (
    <View style={[styles.macroCard, SHADOWS.sm]}>
      <Text style={[styles.macroValue, { color }]}>{value}<Text style={styles.macroUnit}>{unit}</Text></Text>
      <Text style={styles.macroLabel}>{label}</Text>
      <View style={styles.macroBarTrack}>
        <View style={[styles.macroBarFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.macroGoal}>/ {goal}{unit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: { padding: 16 },

  ctaBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  ctaLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  ctaTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  ctaSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },

  calorieCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  calorieCenter: { alignItems: 'center', marginBottom: 16 },
  calorieNumber: { fontSize: 48, fontWeight: '800', color: COLORS.text },
  calorieLabel: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '500' },
  calorieGoal: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },
  calorieBarTrack: {
    width: '100%',
    height: 10,
    backgroundColor: COLORS.border,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  calorieBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 5,
  },
  calorieRemaining: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },

  macroRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  macroCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  macroValue: { fontSize: 22, fontWeight: '800' },
  macroUnit: { fontSize: 12, fontWeight: '500' },
  macroLabel: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2, marginBottom: 6 },
  macroBarTrack: {
    width: '100%',
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  macroBarFill: { height: '100%', borderRadius: 2 },
  macroGoal: { fontSize: 10, color: COLORS.textLight },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  sectionAction: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },

  emptyMeals: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyMealsText: { fontSize: 14, color: COLORS.textLight },

  mealCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mealLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  mealIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.secondary + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  mealTime: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  mealRight: { alignItems: 'flex-end' },
  mealCalories: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  mealMacros: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
});
