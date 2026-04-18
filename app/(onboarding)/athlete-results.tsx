// app/(onboarding)/athlete-results.tsx
import React, { useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, updateDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { buildGoalProfile, estimateWeeksToGoal } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

export default function AthleteResultsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data } = useOnboarding();
  const [saving, setSaving] = useState(false);

  const profile = useMemo(() => {
    const { sex, age, height_cm, weight_kg, activityLevel, goalType, weeklyGoalKg } = data;
    if (!sex || !age || !height_cm || !weight_kg || !activityLevel || !goalType) return null;
    return buildGoalProfile({
      sex,
      age,
      height_cm,
      weight_kg,
      activityLevel,
      goalType,
      weeklyGoalKg: weeklyGoalKg ?? 0,
    });
  }, [data]);

  const weeksToGoal = useMemo(() => {
    if (!profile || !data.targetWeight_kg || !data.weight_kg || !data.weeklyGoalKg) return null;
    const weeks = estimateWeeksToGoal(
      data.weight_kg,
      data.targetWeight_kg,
      Math.abs(data.weeklyGoalKg),
    );
    if (!isFinite(weeks)) return null;
    return Math.round(weeks);
  }, [profile, data]);

  async function handleSave() {
    if (!user?.id || !profile || !data.sex || !data.age || !data.height_cm || !data.weight_kg || !data.activityLevel || !data.goalType) return;
    setSaving(true);
    try {
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id), {
        sex: data.sex,
        age: data.age,
        height: data.height_cm,
        weight: data.weight_kg,
        activityLevel: data.activityLevel,
        goalType: data.goalType,
        weeklyGoalKg: data.weeklyGoalKg ?? 0,
        targetWeight: data.targetWeight_kg ?? null,
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.protein,
        carbsGoal: profile.carbs,
        fatGoal: profile.fat,
      });
      router.push('/(onboarding)/athlete-coach' as any);
    } catch (err) {
      console.error('Results save error:', err);
      Alert.alert('Error', 'Failed to save your plan. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return (
      <LinearGradient colors={['#7C3AED', '#0EA5E9']} style={styles.gradient}>
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 16 }}>Something went wrong. Please go back.</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#7C3AED', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.emoji}>✨</Text>
          <Text style={styles.title}>Your Plan is Ready</Text>
          <Text style={styles.subtitle}>Based on your stats, here's your daily target:</Text>

          <View style={styles.calCard}>
            <Text style={styles.calNumber}>{profile.calorieGoal.toLocaleString()}</Text>
            <Text style={styles.calUnit}>KCAL / DAY</Text>
          </View>

          <View style={styles.macroRow}>
            <MacroPill value={profile.protein} label="Protein" />
            <MacroPill value={profile.carbs} label="Carbs" />
            <MacroPill value={profile.fat} label="Fat" />
          </View>

          {weeksToGoal !== null && (
            <View style={styles.timelineCard}>
              <Text style={styles.timelineIcon}>🏁</Text>
              <Text style={styles.timelineText}>
                Estimated{' '}
                <Text style={{ fontWeight: '800' }}>{weeksToGoal} weeks</Text>
                {' '}to reach your goal
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={4} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#7C3AED" />
              : <Text style={styles.btnText}>Looks good! →</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function MacroPill({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.macroPill}>
      <Text style={styles.macroValue}>{value}g</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  calCard: {
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20,
    paddingVertical: 28, alignItems: 'center', marginBottom: 16,
  },
  calNumber: { fontSize: 56, fontWeight: '900', color: '#fff', letterSpacing: -2 },
  calUnit: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.65)', letterSpacing: 1.5, marginTop: 4 },

  macroRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  macroPill: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 14, paddingVertical: 14, alignItems: 'center',
  },
  macroValue: { fontSize: 20, fontWeight: '800', color: '#fff' },
  macroLabel: { fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 },

  timelineCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 14, padding: 16,
  },
  timelineIcon: { fontSize: 22 },
  timelineText: { flex: 1, fontSize: 15, color: 'rgba(255,255,255,0.85)', lineHeight: 22 },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#7C3AED', fontSize: 18, fontWeight: '800' },
});
