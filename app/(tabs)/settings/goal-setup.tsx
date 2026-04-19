import React, { useState, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import {
  buildGoalProfile, cmToFtIn, ftInToCm, kgToLbs, lbsToKg,
  ACTIVITY_LABELS, GOAL_LABELS,
  type ActivityLevel, type GoalType,
} from '@/src/utils/tdee';
import { COLORS, SHADOWS } from '@/src/utils/constants';

// ─── Constants ───────────────────────────────────────────────────────────────

const ACTIVITY_LEVELS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const ACTIVITY_ICONS: Record<ActivityLevel, React.ComponentProps<typeof Ionicons>['name']> = {
  sedentary:   'laptop-outline',
  light:       'walk-outline',
  moderate:    'bicycle-outline',
  active:      'barbell-outline',
  very_active: 'flash-outline',
};

const PACE_OPTIONS = [
  { label: '0.25 kg/wk', value: 0.25, lbs: '0.5 lbs/wk' },
  { label: '0.5 kg/wk',  value: 0.5,  lbs: '1 lb/wk' },
  { label: '0.75 kg/wk', value: 0.75, lbs: '1.5 lbs/wk' },
  { label: '1 kg/wk',    value: 1.0,  lbs: '2 lbs/wk' },
];

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.stepRow}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.stepDot, i <= current && styles.stepDotActive]} />
      ))}
    </View>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function GoalSetupScreen() {
  const router = useRouter();
  const { user } = useAuth();

  // Persist unit preference
  const [useImperial, setUseImperial] = useState(false);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  // Step 1 — Stats
  const [sex, setSex] = useState<'male' | 'female'>(user?.sex ?? 'male');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  // height: stored in cm, displayed as ft/in or cm
  const initH = user?.height ? cmToFtIn(user.height) : { ft: 5, inches: 9 };
  const [heightFt, setHeightFt] = useState(String(initH.ft));
  const [heightIn, setHeightIn] = useState(String(initH.inches));
  const [heightCm, setHeightCm] = useState(user?.height ? String(user.height) : '175');
  // weight: stored in kg, displayed as lbs or kg
  const initW = user?.weight ?? 75;
  const [weightLbs, setWeightLbs] = useState(String(kgToLbs(initW)));
  const [weightKg, setWeightKg] = useState(String(initW));

  // Step 2 — Activity
  const [activity, setActivity] = useState<ActivityLevel>(user?.activityLevel ?? 'moderate');

  // Step 3 — Goal
  const [goalType, setGoalType] = useState<GoalType>(user?.goalType ?? 'lose_weight');
  const [paceKg, setPaceKg] = useState(Math.abs(user?.weeklyGoalKg ?? 0.5));
  const initTarget = user?.targetWeight ? (useImperial ? kgToLbs(user.targetWeight) : user.targetWeight) : '';
  const [targetWeightDisplay, setTargetWeightDisplay] = useState(initTarget ? String(initTarget) : '');

  // ── Derived values ──
  const weight_kg = useMemo(() => {
    return useImperial ? lbsToKg(parseFloat(weightLbs) || 70) : parseFloat(weightKg) || 70;
  }, [useImperial, weightLbs, weightKg]);

  const height_cm = useMemo(() => {
    return useImperial
      ? ftInToCm(parseInt(heightFt) || 5, parseInt(heightIn) || 9)
      : parseInt(heightCm) || 175;
  }, [useImperial, heightFt, heightIn, heightCm]);

  const weeklyGoalKg = goalType === 'lose_weight' ? -paceKg : goalType === 'gain_muscle' ? paceKg : 0;

  const profile = useMemo(() => {
    const ageNum = parseInt(age) || 25;
    return buildGoalProfile({ weight_kg, height_cm, age: ageNum, sex, activityLevel: activity, goalType, weeklyGoalKg });
  }, [weight_kg, height_cm, age, sex, activity, goalType, weeklyGoalKg]);

  const targetWeight_kg = useMemo(() => {
    if (!targetWeightDisplay) return undefined;
    const val = parseFloat(targetWeightDisplay);
    return useImperial ? lbsToKg(val) : val;
  }, [targetWeightDisplay, useImperial]);

  const weeksToGoal = useMemo(() => {
    if (goalType === 'maintain' || !targetWeight_kg) return null;
    const weeks = Math.abs((targetWeight_kg - weight_kg) / paceKg);
    return Math.round(weeks);
  }, [goalType, targetWeight_kg, weight_kg, paceKg]);

  // ── Save ──
  async function handleSave() {
    if (!user?.id) return;
    const ageNum = parseInt(age);
    if (!ageNum || ageNum < 10 || ageNum > 110) {
      Alert.alert('Invalid Age', 'Please enter a valid age (10–110).');
      return;
    }
    setSaving(true);
    try {
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id), {
        height: height_cm,
        weight: weight_kg,
        age: ageNum,
        sex,
        activityLevel: activity,
        goalType,
        weeklyGoalKg,
        targetWeight: targetWeight_kg ?? null,
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.protein,
        carbsGoal: profile.carbs,
        fatGoal: profile.fat,
      });
      Alert.alert('Goal Set! 🎯', `Your daily target is ${profile.calorieGoal.toLocaleString()} kcal.`, [
        { text: 'Let\'s go!', onPress: () => router.back() },
      ]);
    } catch (err) {
      console.error('Goal save error:', err);
      Alert.alert('Error', 'Failed to save goal. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function nextStep() {
    if (step === 0) {
      const ageNum = parseInt(age);
      if (!ageNum || ageNum < 10 || ageNum > 110) {
        Alert.alert('Invalid Age', 'Please enter your age (10–110).');
        return;
      }
    }
    setStep((s) => Math.min(s + 1, 3));
  }

  const unitToggle = (
    <TouchableOpacity style={styles.unitToggle} onPress={() => setUseImperial((v) => !v)}>
      <Text style={styles.unitToggleText}>{useImperial ? 'lbs / ft' : 'kg / cm'}</Text>
      <Ionicons name="swap-horizontal-outline" size={14} color={COLORS.primary} />
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StepIndicator current={step} total={4} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

        {/* ── Step 0: Stats ── */}
        {step === 0 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your Stats</Text>
            <Text style={styles.stepSub}>Used to calculate your personal calorie target</Text>

            <View style={styles.rowBetween}>
              <Text style={styles.fieldLabel}>Units</Text>
              {unitToggle}
            </View>

            {/* Sex */}
            <Text style={styles.fieldLabel}>Sex</Text>
            <View style={styles.segmentRow}>
              {(['male', 'female'] as const).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.segment, sex === s && styles.segmentActive]}
                  onPress={() => setSex(s)}
                >
                  <Ionicons
                    name={s === 'male' ? 'male-outline' : 'female-outline'}
                    size={16}
                    color={sex === s ? '#fff' : COLORS.textSecondary}
                  />
                  <Text style={[styles.segmentText, sex === s && styles.segmentTextActive]}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Age */}
            <Text style={styles.fieldLabel}>Age</Text>
            <TextInput
              style={styles.input}
              value={age}
              onChangeText={setAge}
              placeholder="e.g. 28"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
              maxLength={3}
            />

            {/* Height */}
            <Text style={styles.fieldLabel}>Height</Text>
            {useImperial ? (
              <View style={styles.twoInputRow}>
                <View style={styles.twoInputField}>
                  <TextInput
                    style={styles.input}
                    value={heightFt}
                    onChangeText={setHeightFt}
                    placeholder="5"
                    placeholderTextColor={COLORS.textLight}
                    keyboardType="numeric"
                    maxLength={1}
                  />
                  <Text style={styles.inputUnit}>ft</Text>
                </View>
                <View style={styles.twoInputField}>
                  <TextInput
                    style={styles.input}
                    value={heightIn}
                    onChangeText={setHeightIn}
                    placeholder="9"
                    placeholderTextColor={COLORS.textLight}
                    keyboardType="numeric"
                    maxLength={2}
                  />
                  <Text style={styles.inputUnit}>in</Text>
                </View>
              </View>
            ) : (
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={heightCm}
                  onChangeText={setHeightCm}
                  placeholder="175"
                  placeholderTextColor={COLORS.textLight}
                  keyboardType="numeric"
                  maxLength={3}
                />
                <Text style={styles.inputUnit}>cm</Text>
              </View>
            )}

            {/* Weight */}
            <Text style={styles.fieldLabel}>Current Weight</Text>
            {useImperial ? (
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightLbs}
                  onChangeText={setWeightLbs}
                  placeholder="160"
                  placeholderTextColor={COLORS.textLight}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.inputUnit}>lbs</Text>
              </View>
            ) : (
              <View style={styles.inputWithUnit}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={weightKg}
                  onChangeText={setWeightKg}
                  placeholder="73"
                  placeholderTextColor={COLORS.textLight}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.inputUnit}>kg</Text>
              </View>
            )}
          </View>
        )}

        {/* ── Step 1: Activity ── */}
        {step === 1 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Activity Level</Text>
            <Text style={styles.stepSub}>How active are you on a typical week?</Text>
            <View style={styles.activityList}>
              {ACTIVITY_LEVELS.map((level) => {
                const info = ACTIVITY_LABELS[level];
                const active = activity === level;
                return (
                  <TouchableOpacity
                    key={level}
                    style={[styles.activityCard, active && styles.activityCardActive]}
                    onPress={() => setActivity(level)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.activityIcon, active && styles.activityIconActive]}>
                      <Ionicons name={ACTIVITY_ICONS[level]} size={22} color={active ? '#fff' : COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.activityLabel, active && styles.activityLabelActive]}>
                        {info.label}
                      </Text>
                      <Text style={[styles.activityDesc, active && styles.activityDescActive]}>
                        {info.description}
                      </Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={20} color="#fff" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ── Step 2: Goal ── */}
        {step === 2 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your Goal</Text>
            <Text style={styles.stepSub}>What are you working towards?</Text>

            {/* Goal type */}
            {([
              { type: 'lose_weight',  icon: 'trending-down-outline', color: '#0EA5E9', desc: 'Reduce body fat with a calorie deficit' },
              { type: 'maintain',     icon: 'remove-outline',         color: COLORS.primary, desc: 'Stay at your current weight and build habits' },
              { type: 'gain_muscle',  icon: 'trending-up-outline',   color: COLORS.secondary, desc: 'Build muscle with a calorie surplus' },
            ] as const).map(({ type, icon, color, desc }) => {
              const active = goalType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.goalCard, active && { borderColor: color, borderWidth: 2 }]}
                  onPress={() => setGoalType(type)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.goalIcon, { backgroundColor: color + '20' }]}>
                    <Ionicons name={icon} size={22} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.goalLabel}>{GOAL_LABELS[type]}</Text>
                    <Text style={styles.goalDesc}>{desc}</Text>
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={20} color={color} />}
                </TouchableOpacity>
              );
            })}

            {/* Pace selector (not for maintain) */}
            {goalType !== 'maintain' && (
              <>
                <Text style={[styles.fieldLabel, { marginTop: 20 }]}>
                  {goalType === 'lose_weight' ? 'How fast do you want to lose?' : 'How fast do you want to gain?'}
                </Text>
                <View style={styles.paceRow}>
                  {PACE_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.paceChip, paceKg === opt.value && styles.paceChipActive]}
                      onPress={() => setPaceKg(opt.value)}
                    >
                      <Text style={[styles.paceChipText, paceKg === opt.value && styles.paceChipTextActive]}>
                        {useImperial ? opt.lbs : opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.paceHint}>
                  {goalType === 'lose_weight'
                    ? '0.5 kg/week is safe and sustainable for most people.'
                    : '0.25–0.5 kg/week minimizes fat gain while building muscle.'}
                </Text>
              </>
            )}

            {/* Target weight (for lose/gain) */}
            {goalType !== 'maintain' && (
              <>
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>
                  Target Weight (optional)
                </Text>
                <View style={styles.inputWithUnit}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={targetWeightDisplay}
                    onChangeText={setTargetWeightDisplay}
                    placeholder={useImperial ? 'e.g. 150' : 'e.g. 68'}
                    placeholderTextColor={COLORS.textLight}
                    keyboardType="decimal-pad"
                  />
                  <Text style={styles.inputUnit}>{useImperial ? 'lbs' : 'kg'}</Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* ── Step 3: Results ── */}
        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your Plan 🎯</Text>
            <Text style={styles.stepSub}>Based on your stats and goal</Text>

            {/* Main calorie card */}
            <View style={[styles.resultCard, SHADOWS.md]}>
              <Text style={styles.resultCalorieNum}>{profile.calorieGoal.toLocaleString()}</Text>
              <Text style={styles.resultCalorieLabel}>kcal per day</Text>
              <View style={styles.resultDivider} />
              <Text style={styles.resultTDEE}>Maintenance TDEE: {profile.tdee.toLocaleString()} kcal</Text>
            </View>

            {/* Macros */}
            <View style={styles.macroRow}>
              <MacroPill label="Protein" value={profile.protein} unit="g" color="#8B5CF6" />
              <MacroPill label="Carbs"   value={profile.carbs}   unit="g" color={COLORS.secondary} />
              <MacroPill label="Fat"     value={profile.fat}     unit="g" color="#EF4444" />
            </View>

            {/* Timeline */}
            {weeksToGoal != null && weeksToGoal > 0 && weeksToGoal < 200 && (
              <View style={[styles.timelineCard, SHADOWS.sm]}>
                <Ionicons name="flag-outline" size={20} color={COLORS.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.timelineTitle}>
                    Reach your goal in ~{weeksToGoal} week{weeksToGoal !== 1 ? 's' : ''}
                  </Text>
                  {targetWeight_kg && (
                    <Text style={styles.timelineSub}>
                      Target: {useImperial ? `${kgToLbs(targetWeight_kg)} lbs` : `${targetWeight_kg} kg`}
                      {' '}({useImperial
                        ? `${Math.round(Math.abs(kgToLbs(targetWeight_kg) - parseFloat(weightLbs)) * 10) / 10} lbs to go`
                        : `${Math.round(Math.abs(targetWeight_kg - weight_kg) * 10) / 10} kg to go`})
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* Info chips */}
            <View style={styles.infoChips}>
              <InfoChip icon="body-outline" label={`${useImperial ? kgToLbs(weight_kg) + ' lbs' : weight_kg + ' kg'}`} />
              <InfoChip icon="fitness-outline" label={ACTIVITY_LABELS[activity].label} />
              <InfoChip icon="trophy-outline" label={GOAL_LABELS[goalType]} />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <>
                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                    <Text style={styles.saveBtnText}>Save & Start</Text>
                  </>
              }
            </TouchableOpacity>
          </View>
        )}

        {/* Navigation buttons */}
        {step < 3 && (
          <View style={styles.navRow}>
            {step > 0 && (
              <TouchableOpacity style={styles.backBtn} onPress={() => setStep((s) => s - 1)}>
                <Ionicons name="arrow-back" size={18} color={COLORS.textSecondary} />
                <Text style={styles.backBtnText}>Back</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.nextBtn, step === 0 && { marginLeft: 'auto' }]} onPress={nextStep}>
              <Text style={styles.nextBtnText}>Next</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Small helper components ──────────────────────────────────────────────────

function MacroPill({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  return (
    <View style={[styles.macroPill, { borderColor: color + '40' }]}>
      <Text style={[styles.macroPillValue, { color }]}>{value}{unit}</Text>
      <Text style={styles.macroPillLabel}>{label}</Text>
    </View>
  );
}

function InfoChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={styles.infoChip}>
      <Ionicons name={icon} size={12} color={COLORS.textSecondary} />
      <Text style={styles.infoChipText}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  stepRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 16, paddingBottom: 4 },
  stepDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.border },
  stepDotActive: { backgroundColor: COLORS.primary, width: 20 },
  content: { padding: 20, gap: 0 },
  stepContent: { gap: 12 },

  stepTitle: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  stepSub: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 8 },

  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  unitToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: COLORS.primary + '15', borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  unitToggleText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },

  fieldLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 4 },

  segmentRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  segment: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  segmentActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  segmentText: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary },
  segmentTextActive: { color: '#fff' },

  input: {
    height: 48, backgroundColor: COLORS.surface, borderRadius: 10,
    paddingHorizontal: 14, fontSize: 16, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border,
  },
  inputWithUnit: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputUnit: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary, width: 30 },
  twoInputRow: { flexDirection: 'row', gap: 12 },
  twoInputField: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },

  activityList: { gap: 10 },
  activityCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14,
    backgroundColor: COLORS.surface, borderRadius: 14,
    borderWidth: 1.5, borderColor: COLORS.border,
  },
  activityCardActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  activityIcon: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: COLORS.primary + '15', justifyContent: 'center', alignItems: 'center',
  },
  activityIconActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  activityLabel: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  activityLabelActive: { color: '#fff' },
  activityDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  activityDescActive: { color: 'rgba(255,255,255,0.8)' },

  goalCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14,
    backgroundColor: COLORS.surface, borderRadius: 14,
    borderWidth: 1.5, borderColor: COLORS.border, marginBottom: 10,
  },
  goalIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  goalLabel: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  goalDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },

  paceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paceChip: {
    paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  paceChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  paceChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  paceChipTextActive: { color: '#fff' },
  paceHint: { fontSize: 12, color: COLORS.textLight, marginTop: 6, lineHeight: 17 },

  resultCard: {
    backgroundColor: COLORS.primary, borderRadius: 20, padding: 28,
    alignItems: 'center', gap: 4, marginBottom: 16,
  },
  resultCalorieNum: { fontSize: 52, fontWeight: '900', color: '#fff', letterSpacing: -2 },
  resultCalorieLabel: { fontSize: 15, color: 'rgba(255,255,255,0.8)', fontWeight: '500' },
  resultDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.3)', width: '100%', marginVertical: 12 },
  resultTDEE: { fontSize: 13, color: 'rgba(255,255,255,0.75)' },

  macroRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  macroPill: {
    flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14,
    backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1.5,
  },
  macroPillValue: { fontSize: 20, fontWeight: '800' },
  macroPillLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },

  timelineCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, marginBottom: 12,
  },
  timelineTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  timelineSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 3 },

  infoChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  infoChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: COLORS.surface, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: COLORS.border,
  },
  infoChipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16,
    ...SHADOWS.md,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, gap: 12 },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 12, paddingHorizontal: 16,
    backgroundColor: COLORS.surface, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  backBtnText: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '600' },
  nextBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 14,
    ...SHADOWS.sm,
  },
  nextBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
