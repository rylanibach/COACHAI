// app/(onboarding)/athlete-activity.tsx
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ACTIVITY_LABELS } from '@/src/utils/tdee';
import type { ActivityLevel } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

const ACTIVITY_ORDER: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];

const ACTIVITY_EMOJIS: Record<ActivityLevel, string> = {
  sedentary:   '🪑',
  light:       '🚶',
  moderate:    '🏋️',
  active:      '🏃',
  very_active: '⚡',
};

export default function AthleteActivityScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();
  const [selected, setSelected] = useState<ActivityLevel | undefined>(undefined);

  function handleContinue() {
    if (!selected) return;
    setData({ activityLevel: selected });
    router.push('/(onboarding)/athlete-goal' as any);
  }

  return (
    <LinearGradient colors={['#059669', '#0d9488']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🏃</Text>
          <Text style={styles.title}>Activity Level</Text>
          <Text style={styles.subtitle}>How active are you on a typical week?</Text>

          {ACTIVITY_ORDER.map((level) => {
            const { label, description } = ACTIVITY_LABELS[level];
            const isSelected = selected === level;
            return (
              <TouchableOpacity
                key={level}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => setSelected(level)}
                activeOpacity={0.75}
              >
                <Text style={styles.cardEmoji}>{ACTIVITY_EMOJIS[level]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardLabel}>{label}</Text>
                  <Text style={styles.cardDesc}>{description}</Text>
                </View>
                {isSelected && (
                  <View style={styles.checkCircle}>
                    <Text style={{ color: '#059669', fontWeight: '800' }}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={2} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, !selected && styles.btnDisabled]}
            onPress={handleContinue}
            disabled={!selected}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Continue →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14,
    paddingVertical: 16, paddingHorizontal: 16, marginBottom: 10,
  },
  cardSelected: { backgroundColor: 'rgba(255,255,255,0.30)' },
  cardEmoji: { fontSize: 26 },
  cardLabel: { fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 2 },
  cardDesc: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 18 },
  checkCircle: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
