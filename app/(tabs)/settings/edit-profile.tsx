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

const COACH_SPECIALTIES = [
  'Strength Training', 'Weight Loss', 'Cardio & Endurance', 'HIIT',
  'Yoga & Flexibility', 'Nutrition Coaching', 'Sports Performance',
  'Bodybuilding', 'Rehabilitation', 'Senior Fitness',
  'Youth & Teen Fitness', 'Online Coaching', 'Pilates', 'CrossFit',
  'Marathon Training', 'Powerlifting',
];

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
});
