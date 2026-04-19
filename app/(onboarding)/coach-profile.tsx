// app/(onboarding)/coach-profile.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COACH_SPECIALTIES } from '@/src/utils/coachData';
import { useOnboarding, ProgressDots } from './_layout';

export default function CoachProfileScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();

  const [bio, setBio] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [hourlyRateStr, setHourlyRateStr] = useState('');

  function toggleSpecialty(s: string) {
    setSpecialties((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  function handleContinue() {
    const parsed = parseFloat(hourlyRateStr);
    const hourlyRate = hourlyRateStr && !isNaN(parsed) ? parsed : undefined;
    setData({ bio: bio.trim(), specialties, hourlyRate });
    router.push('/(onboarding)/coach-discover' as any);
  }

  return (
    <LinearGradient colors={['#059669', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.emoji}>🏆</Text>
            <Text style={styles.title}>Your Coaching Profile</Text>
            <Text style={styles.subtitle}>
              Help athletes understand your experience and approach. All fields are optional.
            </Text>

            {/* Bio */}
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell athletes about your experience and approach..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />

            {/* Hourly Rate */}
            <Text style={styles.label}>Hourly Rate (USD)</Text>
            <View style={styles.rateRow}>
              <Text style={styles.rateCurrency}>$</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={hourlyRateStr}
                onChangeText={setHourlyRateStr}
                placeholder="75"
                placeholderTextColor="rgba(255,255,255,0.4)"
                keyboardType="numeric"
              />
              <Text style={styles.rateUnit}>/hr</Text>
            </View>

            {/* Specialties */}
            <Text style={styles.label}>Specialties</Text>
            <Text style={styles.labelHint}>Select all that apply</Text>
            <View style={styles.chipGrid}>
              {COACH_SPECIALTIES.map((s) => {
                const active = specialties.includes(s);
                return (
                  <TouchableOpacity
                    key={s}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => toggleSpecialty(s)}
                    activeOpacity={0.7}
                  >
                    {active && <Ionicons name="checkmark" size={12} color="#059669" />}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <ProgressDots total={3} current={1} style={styles.dots} />
            <TouchableOpacity
              style={styles.btn}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.btnText}>Continue →</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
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

  label: {
    fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
  },
  labelHint: { fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: -4, marginBottom: 10 },

  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: '#fff', marginBottom: 20,
  },
  textArea: { height: 120, textAlignVertical: 'top', marginBottom: 20 },

  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  rateCurrency: { fontSize: 22, fontWeight: '700', color: '#fff' },
  rateUnit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)' },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: INPUT_BG, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  chipActive: { backgroundColor: '#fff' },
  chipText: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  chipTextActive: { color: '#059669' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
