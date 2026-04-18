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
import { doc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { getFirebaseAuth, getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import {
  lbsToKg, kgToLbs, ftInToCm, cmToFtIn,
  buildGoalProfile,
} from '@/src/utils/tdee';
import type { ActivityLevel, GoalType } from '@/src/utils/tdee';
import { COACH_SPECIALTIES } from '@/src/utils/coachData';

const ATHLETE_GOALS = [
  'Lose Weight', 'Build Muscle', 'Improve Endurance', 'Increase Strength',
  'Better Flexibility', 'Sport-Specific Training', 'General Fitness',
  'Stress Relief', 'Rehabilitation', 'Competition Prep',
];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [hourlyRate, setHourlyRate] = useState(user?.hourlyRate ? String(user.hourlyRate) : '');
  const [specialties, setSpecialties] = useState<string[]>(user?.specialties ?? []);
  const [fitnessGoals, setFitnessGoals] = useState<string[]>(
    Array.isArray(user?.fitnessGoals) ? user.fitnessGoals as string[] : []
  );

  // Athlete body stats
  const [sex, setSex] = useState<'male' | 'female' | undefined>(user?.sex);
  const [ageStr, setAgeStr] = useState(user?.age ? String(user.age) : '');
  const [useMetric, setUseMetric] = useState(true); // height/weight unit toggle
  // Height — stored as cm, displayed as ft/in or cm
  const initCm = user?.height ?? 0;
  const initFtIn = initCm ? cmToFtIn(initCm) : { ft: 5, inches: 8 };
  const [heightCm, setHeightCm] = useState(initCm ? String(initCm) : '');
  const [heightFt, setHeightFt] = useState(initCm ? String(initFtIn.ft) : '');
  const [heightIn, setHeightIn] = useState(initCm ? String(initFtIn.inches) : '');
  // Weight — stored as kg
  const initKg = user?.weight ?? 0;
  const [weightKgStr, setWeightKgStr] = useState(initKg ? String(initKg) : '');
  const [weightLbsStr, setWeightLbsStr] = useState(initKg ? String(kgToLbs(initKg)) : '');

  const [saving, setSaving] = useState(false);

  function toggleSpecialty(s: string) {
    setSpecialties((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  function toggleGoal(g: string) {
    setFitnessGoals((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  }

  async function handleSave() {
    if (!displayName.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    if (!user?.id) return;
    setSaving(true);
    try {
      const db = getDb();
      const auth = getFirebaseAuth();

      // Update Firebase Auth display name
      if (auth.currentUser && displayName.trim() !== user.displayName) {
        await updateProfile(auth.currentUser, { displayName: displayName.trim() });
      }

      // Build Firestore update payload
      const update: Record<string, unknown> = {
        displayName: displayName.trim(),
        bio: bio.trim(),
        location: location.trim(),
      };

      if (isCoach) {
        update.specialties = specialties;
        update.hourlyRate = hourlyRate ? parseFloat(hourlyRate) : null;
      } else {
        update.fitnessGoals = fitnessGoals;
        // Athlete body stats
        if (sex) update.sex = sex;
        const age = parseInt(ageStr);
        if (!isNaN(age) && age > 0) update.age = age;

        // Height
        let newHeightCm: number | undefined;
        if (useMetric) {
          const cm = parseFloat(heightCm);
          if (!isNaN(cm) && cm > 0) { update.height = Math.round(cm); newHeightCm = Math.round(cm); }
        } else {
          const ft = parseInt(heightFt);
          const inches = parseInt(heightIn);
          if (!isNaN(ft) && !isNaN(inches)) { const cm = ftInToCm(ft, inches); update.height = cm; newHeightCm = cm; }
        }

        // Weight
        let newWeightKg: number | undefined;
        if (useMetric) {
          const kg = parseFloat(weightKgStr);
          if (!isNaN(kg) && kg > 0) { update.weight = kg; newWeightKg = kg; }
        } else {
          const lbs = parseFloat(weightLbsStr);
          if (!isNaN(lbs) && lbs > 0) { const kg = lbsToKg(lbs); update.weight = kg; newWeightKg = kg; }
        }

        // Auto-recalculate goals if body stats changed and a goal already exists
        if (user.calorieGoal && user.activityLevel && user.goalType) {
          const weightForCalc = newWeightKg ?? user.weight;
          const heightForCalc = newHeightCm ?? user.height;
          const ageForCalc = !isNaN(age) ? age : user.age;
          const sexForCalc = sex ?? user.sex;
          if (weightForCalc && heightForCalc && ageForCalc && sexForCalc) {
            const profile = buildGoalProfile({
              weight_kg: weightForCalc,
              height_cm: heightForCalc,
              age: ageForCalc,
              sex: sexForCalc,
              activityLevel: user.activityLevel as ActivityLevel,
              goalType: user.goalType as GoalType,
              weeklyGoalKg: user.weeklyGoalKg ?? 0,
            });
            update.calorieGoal = profile.calorieGoal;
            update.proteinGoal = profile.protein;
            update.carbsGoal = profile.carbs;
            update.fatGoal = profile.fat;
          }
        }
      }

      await updateDoc(doc(db, 'users', user.id), update);
      Alert.alert('Saved!', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      console.error('Profile save error:', err);
      Alert.alert('Error', 'Failed to save. Please try again.');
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
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar preview */}
        <View style={styles.avatarSection}>
          <View style={[styles.avatar, { backgroundColor: isCoach ? COLORS.primary : COLORS.secondary }]}>
            <Text style={styles.avatarText}>
              {(displayName || user?.displayName || '?').charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.avatarHint}>
            {isCoach ? 'Coach / Trainer' : 'Athlete'} profile
          </Text>
        </View>

        {/* Basic Info */}
        <View style={[styles.card, SHADOWS.sm]}>
          <Text style={styles.cardTitle}>Basic Info</Text>

          <Field label="Full Name" required>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your full name"
              placeholderTextColor={COLORS.textLight}
              autoCapitalize="words"
            />
          </Field>

          <Field label="Bio" hint={isCoach ? 'Tell athletes about your experience and approach' : 'Share a bit about yourself'}>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={bio}
              onChangeText={setBio}
              placeholder={isCoach
                ? 'e.g. 10+ years helping clients transform their lives through personalized fitness...'
                : 'e.g. Training for my first marathon and working on building strength...'
              }
              placeholderTextColor={COLORS.textLight}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </Field>

          <Field label="Location" hint="City or region (shown on your profile)">
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={setLocation}
              placeholder="e.g. Austin, TX"
              placeholderTextColor={COLORS.textLight}
            />
          </Field>
        </View>

        {/* Coach-only fields */}
        {isCoach && (
          <>
            <View style={[styles.card, SHADOWS.sm]}>
              <Text style={styles.cardTitle}>Pricing</Text>
              <Field label="Hourly Rate (USD)" hint="What you charge per session hour">
                <View style={styles.rateRow}>
                  <Text style={styles.rateCurrency}>$</Text>
                  <TextInput
                    style={[styles.input, styles.rateInput]}
                    value={hourlyRate}
                    onChangeText={setHourlyRate}
                    placeholder="75"
                    placeholderTextColor={COLORS.textLight}
                    keyboardType="numeric"
                  />
                  <Text style={styles.rateUnit}>/hr</Text>
                </View>
              </Field>
            </View>

            <View style={[styles.card, SHADOWS.sm]}>
              <Text style={styles.cardTitle}>Specialties</Text>
              <Text style={styles.cardHint}>Select all that apply — shown in Discover</Text>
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
                      {active && <Ionicons name="checkmark" size={12} color="#fff" />}
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {/* Athlete-only fields */}
        {!isCoach && (
          <>
            {/* Body Stats */}
            <View style={[styles.card, SHADOWS.sm]}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>Body Stats</Text>
                {/* Unit toggle */}
                <View style={styles.unitToggle}>
                  <TouchableOpacity
                    style={[styles.unitBtn, useMetric && styles.unitBtnActive]}
                    onPress={() => setUseMetric(true)}
                  >
                    <Text style={[styles.unitBtnText, useMetric && styles.unitBtnTextActive]}>Metric</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.unitBtn, !useMetric && styles.unitBtnActive]}
                    onPress={() => setUseMetric(false)}
                  >
                    <Text style={[styles.unitBtnText, !useMetric && styles.unitBtnTextActive]}>Imperial</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Sex */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Biological Sex</Text>
                <View style={styles.segmentRow}>
                  {(['male', 'female'] as const).map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.segmentBtn, sex === s && styles.segmentBtnActive]}
                      onPress={() => setSex(s)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={s === 'male' ? 'man-outline' : 'woman-outline'}
                        size={16}
                        color={sex === s ? '#fff' : COLORS.textSecondary}
                      />
                      <Text style={[styles.segmentBtnText, sex === s && styles.segmentBtnTextActive]}>
                        {s === 'male' ? 'Male' : 'Female'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Age */}
              <Field label="Age">
                <TextInput
                  style={styles.input}
                  value={ageStr}
                  onChangeText={setAgeStr}
                  placeholder="e.g. 28"
                  placeholderTextColor={COLORS.textLight}
                  keyboardType="number-pad"
                />
              </Field>

              {/* Height */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Height</Text>
                {useMetric ? (
                  <View style={styles.unitInputRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={heightCm}
                      onChangeText={setHeightCm}
                      placeholder="e.g. 178"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.unitSuffix}>cm</Text>
                  </View>
                ) : (
                  <View style={styles.unitInputRow}>
                    <TextInput
                      style={[styles.input, styles.smallInput]}
                      value={heightFt}
                      onChangeText={setHeightFt}
                      placeholder="5"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="number-pad"
                    />
                    <Text style={styles.unitSuffix}>ft</Text>
                    <TextInput
                      style={[styles.input, styles.smallInput]}
                      value={heightIn}
                      onChangeText={setHeightIn}
                      placeholder="10"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="number-pad"
                    />
                    <Text style={styles.unitSuffix}>in</Text>
                  </View>
                )}
              </View>

              {/* Weight */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Weight</Text>
                {useMetric ? (
                  <View style={styles.unitInputRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={weightKgStr}
                      onChangeText={setWeightKgStr}
                      placeholder="e.g. 75.0"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.unitSuffix}>kg</Text>
                  </View>
                ) : (
                  <View style={styles.unitInputRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={weightLbsStr}
                      onChangeText={setWeightLbsStr}
                      placeholder="e.g. 165.0"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="decimal-pad"
                    />
                    <Text style={styles.unitSuffix}>lbs</Text>
                  </View>
                )}
              </View>

              {user?.calorieGoal && (
                <View style={styles.recalcHint}>
                  <Ionicons name="information-circle-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.recalcHintText}>
                    Saving will automatically recalculate your calorie &amp; macro goals
                  </Text>
                </View>
              )}
            </View>

            <View style={[styles.card, SHADOWS.sm]}>
              <Text style={styles.cardTitle}>Fitness Goals</Text>
              <Text style={styles.cardHint}>What are you working towards?</Text>
              <View style={styles.chipGrid}>
                {ATHLETE_GOALS.map((g) => {
                  const active = fitnessGoals.includes(g);
                  return (
                    <TouchableOpacity
                      key={g}
                      style={[styles.chip, styles.chipAthlete, active && styles.chipAthleteActive]}
                      onPress={() => toggleGoal(g)}
                      activeOpacity={0.7}
                    >
                      {active && <Ionicons name="checkmark" size={12} color="#fff" />}
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{g}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Profile</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label, required, hint, children,
}: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required && <Text style={styles.fieldRequired}> *</Text>}
      </Text>
      {hint && <Text style={styles.fieldHint}>{hint}</Text>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },

  avatarSection: { alignItems: 'center', paddingVertical: 8 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '700' },
  avatarHint: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },

  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  cardHint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 },

  field: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  fieldRequired: { color: COLORS.error },
  fieldHint: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 6 },

  input: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textArea: { height: 100, textAlignVertical: 'top' },

  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rateCurrency: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  rateInput: { flex: 1 },
  rateUnit: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '500' },

  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: COLORS.background,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1.5, borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipAthlete: { borderColor: COLORS.border },
  chipAthleteActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.secondary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#fff' },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16,
    marginTop: 8, ...SHADOWS.md,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  // Body stats
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  unitToggle: {
    flexDirection: 'row', backgroundColor: COLORS.background,
    borderRadius: 8, padding: 2,
  },
  unitBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  unitBtnActive: { backgroundColor: COLORS.surface, ...SHADOWS.sm },
  unitBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  unitBtnTextActive: { color: COLORS.primary },

  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: COLORS.background, borderRadius: 10, paddingVertical: 12,
    borderWidth: 1.5, borderColor: COLORS.border,
  },
  segmentBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  segmentBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  segmentBtnTextActive: { color: '#fff' },

  unitInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  smallInput: { width: 64 },
  unitSuffix: { fontSize: 15, fontWeight: '600', color: COLORS.textSecondary, minWidth: 24 },

  recalcHint: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: COLORS.primary + '10', borderRadius: 8,
    padding: 10, marginTop: 4,
  },
  recalcHintText: { flex: 1, fontSize: 12, color: COLORS.primary, fontWeight: '500', lineHeight: 17 },
});
