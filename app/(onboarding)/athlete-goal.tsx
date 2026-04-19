// app/(onboarding)/athlete-goal.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { GOAL_LABELS } from '@/src/utils/tdee';
import type { GoalType } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

const GOAL_ORDER: GoalType[] = ['lose_weight', 'maintain', 'gain_muscle'];

const GOAL_EMOJIS: Record<GoalType, string> = {
  lose_weight:  '📉',
  maintain:     '⚖️',
  gain_muscle:  '💪',
};

interface PaceOption { label: string; kg: number; }

const PACES_IMPERIAL: PaceOption[] = [
  { label: '0.5 lbs', kg: 0.5 / 2.20462 },
  { label: '1 lb',    kg: 1.0 / 2.20462 },
  { label: '1.5 lbs', kg: 1.5 / 2.20462 },
  { label: '2 lbs',   kg: 2.0 / 2.20462 },
];

const PACES_METRIC: PaceOption[] = [
  { label: '0.25 kg', kg: 0.25 },
  { label: '0.5 kg',  kg: 0.5  },
  { label: '0.75 kg', kg: 0.75 },
  { label: '1 kg',    kg: 1.0  },
];

export default function AthleteGoalScreen() {
  const router = useRouter();
  const { data, setData } = useOnboarding();
  const isImperial = data.unit !== 'metric';
  const paceOptions = isImperial ? PACES_IMPERIAL : PACES_METRIC;

  const [goalType, setGoalType] = useState<GoalType | undefined>(undefined);
  const [paceKg, setPaceKg] = useState<number | undefined>(undefined);
  const [targetWeightStr, setTargetWeightStr] = useState('');

  const needsPace = goalType === 'lose_weight' || goalType === 'gain_muscle';
  const canContinue = !!goalType && (!needsPace || paceKg !== undefined);

  function selectGoal(type: GoalType) {
    setGoalType(type);
    setPaceKg(undefined);
    setTargetWeightStr('');
  }

  function handleContinue() {
    if (!goalType) return;

    let weeklyGoalKg = 0;
    if (goalType === 'lose_weight' && paceKg) weeklyGoalKg = -paceKg;
    if (goalType === 'gain_muscle' && paceKg) weeklyGoalKg = paceKg;

    const targetVal = parseFloat(targetWeightStr);
    let targetWeight_kg: number | undefined;
    if (goalType === 'lose_weight' && !isNaN(targetVal) && targetVal > 0) {
      targetWeight_kg = isImperial ? targetVal / 2.20462 : targetVal;
    }

    setData({ goalType, weeklyGoalKg, targetWeight_kg });
    router.push('/(onboarding)/athlete-results' as any);
  }

  return (
    <LinearGradient colors={['#F97316', '#EF4444']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🎯</Text>
          <Text style={styles.title}>What's your goal?</Text>
          <Text style={styles.subtitle}>
            We'll adjust your calorie target to match.
          </Text>

          {/* Goal cards */}
          {GOAL_ORDER.map((type) => {
            const isSelected = goalType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => selectGoal(type)}
                activeOpacity={0.75}
              >
                <Text style={styles.cardEmoji}>{GOAL_EMOJIS[type]}</Text>
                <Text style={styles.cardLabel}>{GOAL_LABELS[type]}</Text>
                {isSelected && (
                  <View style={styles.checkCircle}>
                    <Text style={{ color: '#F97316', fontWeight: '800' }}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Pace selector */}
          {needsPace && (
            <>
              <Text style={styles.sectionLabel}>Weekly pace</Text>
              <View style={styles.paceRow}>
                {paceOptions.map((p) => (
                  <TouchableOpacity
                    key={p.label}
                    style={[styles.paceBtn, paceKg === p.kg && styles.paceBtnActive]}
                    onPress={() => setPaceKg(p.kg)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.paceBtnText, paceKg === p.kg && styles.paceBtnTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* Optional target weight (lose_weight only) */}
          {goalType === 'lose_weight' && (
            <>
              <Text style={styles.sectionLabel}>Target weight (optional)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={targetWeightStr}
                  onChangeText={setTargetWeightStr}
                  placeholder={isImperial ? 'e.g. 145' : 'e.g. 65'}
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>{isImperial ? 'lbs' : 'kg'}</Text>
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={3} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, !canContinue && styles.btnDisabled]}
            onPress={handleContinue}
            disabled={!canContinue}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Continue →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.15)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: INPUT_BG, borderRadius: 14,
    paddingVertical: 18, paddingHorizontal: 18, marginBottom: 10,
  },
  cardSelected: { backgroundColor: 'rgba(255,255,255,0.30)' },
  cardEmoji: { fontSize: 26 },
  cardLabel: { flex: 1, fontSize: 17, fontWeight: '700', color: '#fff' },
  checkCircle: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },

  sectionLabel: {
    fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 10,
  },
  paceRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  paceBtn: {
    flex: 1, backgroundColor: INPUT_BG, borderRadius: 10,
    paddingVertical: 12, alignItems: 'center',
  },
  paceBtnActive: { backgroundColor: '#fff' },
  paceBtnText: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  paceBtnTextActive: { color: '#F97316' },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: '#fff',
  },
  unit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#F97316', fontSize: 18, fontWeight: '800' },
});
