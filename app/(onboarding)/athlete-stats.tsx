// app/(onboarding)/athlete-stats.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { cmToFtIn, ftInToCm, kgToLbs, lbsToKg } from '@/src/utils/tdee';
import { useOnboarding, ProgressDots } from './_layout';

export default function AthleteStatsScreen() {
  const router = useRouter();
  const { setData } = useOnboarding();

  const [sex, setSex] = useState<'male' | 'female' | undefined>(undefined);
  const [ageStr, setAgeStr] = useState('');
  const [useMetric, setUseMetric] = useState(false); // default imperial

  // Height
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [heightCm, setHeightCm] = useState('');

  // Weight
  const [weightLbs, setWeightLbs] = useState('');
  const [weightKg, setWeightKg] = useState('');

  const heightFilled = useMetric
    ? !!heightCm && !isNaN(parseFloat(heightCm)) && parseFloat(heightCm) > 0
    : !!heightFt && !isNaN(parseInt(heightFt)) && parseInt(heightFt) > 0;
  const weightFilled = useMetric
    ? !!weightKg && !isNaN(parseFloat(weightKg)) && parseFloat(weightKg) > 0
    : !!weightLbs && !isNaN(parseFloat(weightLbs)) && parseFloat(weightLbs) > 0;
  const ageFilled = !!ageStr && !isNaN(parseInt(ageStr)) && parseInt(ageStr) > 0;
  const canContinue = !!sex && ageFilled && heightFilled && weightFilled;

  function handleContinue() {
    const age = parseInt(ageStr);
    const height_cm = useMetric
      ? Math.round(parseFloat(heightCm))
      : ftInToCm(parseInt(heightFt), parseInt(heightIn || '0'));
    const weight_kg = useMetric
      ? parseFloat(weightKg)
      : lbsToKg(parseFloat(weightLbs));

    setData({ sex, age, height_cm, weight_kg, unit: useMetric ? 'metric' : 'imperial' });
    router.push('/(onboarding)/athlete-activity' as any);
  }

  function switchToMetric() {
    if (!useMetric) {
      if (heightFt) {
        const cm = ftInToCm(parseInt(heightFt) || 0, parseInt(heightIn) || 0);
        setHeightCm(cm > 0 ? String(cm) : '');
      }
      if (weightLbs) {
        setWeightKg(String(lbsToKg(parseFloat(weightLbs))));
      }
      setUseMetric(true);
    }
  }

  function switchToImperial() {
    if (useMetric) {
      if (heightCm) {
        const { ft, inches } = cmToFtIn(parseFloat(heightCm));
        setHeightFt(String(ft));
        setHeightIn(String(inches));
      }
      if (weightKg) {
        setWeightLbs(String(kgToLbs(parseFloat(weightKg))));
      }
      setUseMetric(false);
    }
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
            <Text style={styles.emoji}>📏</Text>
            <Text style={styles.title}>About You</Text>
            <Text style={styles.subtitle}>
              Your stats help us calculate the right calorie target.
            </Text>

            {/* Unit toggle */}
            <View style={styles.unitRow}>
              <TouchableOpacity
                style={[styles.unitBtn, !useMetric && styles.unitBtnActive]}
                onPress={switchToImperial}
              >
                <Text style={[styles.unitBtnText, !useMetric && styles.unitBtnTextActive]}>
                  Imperial
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unitBtn, useMetric && styles.unitBtnActive]}
                onPress={switchToMetric}
              >
                <Text style={[styles.unitBtnText, useMetric && styles.unitBtnTextActive]}>
                  Metric
                </Text>
              </TouchableOpacity>
            </View>

            {/* Sex */}
            <Text style={styles.label}>Biological Sex</Text>
            <View style={styles.segmentRow}>
              {(['male', 'female'] as const).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.segBtn, sex === s && styles.segBtnActive]}
                  onPress={() => setSex(s)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={s === 'male' ? 'man-outline' : 'woman-outline'}
                    size={18}
                    color={sex === s ? '#059669' : 'rgba(255,255,255,0.7)'}
                  />
                  <Text style={[styles.segBtnText, sex === s && styles.segBtnTextActive]}>
                    {s === 'male' ? 'Male' : 'Female'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Age */}
            <Text style={styles.label}>Age</Text>
            <TextInput
              style={styles.input}
              value={ageStr}
              onChangeText={setAgeStr}
              placeholder="e.g. 28"
              placeholderTextColor="rgba(255,255,255,0.4)"
              keyboardType="number-pad"
            />

            {/* Height */}
            <Text style={styles.label}>Height</Text>
            {useMetric ? (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={heightCm}
                  onChangeText={setHeightCm}
                  placeholder="178"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>cm</Text>
              </View>
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.smallInput]}
                  value={heightFt}
                  onChangeText={setHeightFt}
                  placeholder="5"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>ft</Text>
                <TextInput
                  style={[styles.input, styles.smallInput]}
                  value={heightIn}
                  onChangeText={(v) => {
                    const n = parseInt(v);
                    if (v === '' || (isNaN(n))) { setHeightIn(v); return; }
                    setHeightIn(String(Math.min(11, Math.max(0, n))));
                  }}
                  placeholder="10"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="number-pad"
                />
                <Text style={styles.unit}>in</Text>
              </View>
            )}

            {/* Weight */}
            <Text style={styles.label}>Weight</Text>
            {useMetric ? (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightKg}
                  onChangeText={setWeightKg}
                  placeholder="75"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>kg</Text>
              </View>
            ) : (
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightLbs}
                  onChangeText={setWeightLbs}
                  placeholder="165"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="decimal-pad"
                />
                <Text style={styles.unit}>lbs</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <ProgressDots total={6} current={1} style={styles.dots} />
            <TouchableOpacity
              style={[styles.btn, !canContinue && styles.btnDisabled]}
              onPress={handleContinue}
              disabled={!canContinue}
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

  unitRow: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10, padding: 3, marginBottom: 24,
  },
  unitBtn: { flex: 1, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  unitBtnActive: { backgroundColor: '#fff' },
  unitBtnText: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
  unitBtnTextActive: { color: '#059669' },

  label: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },

  input: {
    backgroundColor: INPUT_BG, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: '#fff', marginBottom: 20,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  smallInput: { width: 80, marginBottom: 0 },
  unit: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.75)', marginBottom: 20 },

  segmentRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  segBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: INPUT_BG, borderRadius: 12, paddingVertical: 14,
  },
  segBtnActive: { backgroundColor: '#fff' },
  segBtnText: { fontSize: 16, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  segBtnTextActive: { color: '#059669' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
