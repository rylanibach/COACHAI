import React, { useState, useMemo } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useAthleteCheckIn } from '@/src/hooks/useAthleteCheckIn';
import { COLORS, SHADOWS } from '@/src/utils/constants';

function ScaleRow({
  value,
  onChange,
  disabled,
}: {
  value: number | null;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.scaleRow}>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <TouchableOpacity
          key={n}
          style={[styles.scaleBtn, value === n && styles.scaleBtnActive]}
          onPress={() => !disabled && onChange(n)}
          disabled={disabled}
        >
          <Text style={[styles.scaleBtnText, value === n && styles.scaleBtnTextActive]}>{n}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function ReadRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.readRow}>
      <Text style={styles.readLabel}>{label}</Text>
      <Text style={styles.readValue}>{value}</Text>
    </View>
  );
}

export default function CheckInScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { thisWeekCheckIn, loading, submitCheckIn } = useAthleteCheckIn(user?.id ?? '');

  const [weightInput, setWeightInput] = useState('');
  const [sleepInput, setSleepInput] = useState('');
  const [energy, setEnergy] = useState<number | null>(null);
  const [stress, setStress] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hasData = useMemo(
    () =>
      weightInput.trim() !== '' ||
      sleepInput.trim() !== '' ||
      energy !== null ||
      stress !== null ||
      notes.trim() !== '',
    [weightInput, sleepInput, energy, stress, notes]
  );

  async function handleSubmit() {
    if (!hasData || !user?.coachId) return;
    setSubmitting(true);
    try {
      await submitCheckIn(
        {
          weightKg: weightInput ? parseFloat(weightInput) : undefined,
          sleepHours: sleepInput ? parseFloat(sleepInput) : undefined,
          energyLevel: energy ?? undefined,
          stressLevel: stress ?? undefined,
          notes: notes.trim() || undefined,
        },
        user.coachId
      );
      Alert.alert('Submitted! ✅', 'Your check-in has been sent to your coach.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert('Error', 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!user?.coachId) {
    return (
      <View style={styles.centered}>
        <Text style={{ fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', padding: 24 }}>
          Connect with a coach to submit weekly check-ins.
        </Text>
      </View>
    );
  }

  // Read-only view — already submitted this week
  if (thisWeekCheckIn) {
    const w = thisWeekCheckIn;
    const weekLabel = w.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        <View style={[styles.submittedBanner, SHADOWS.sm]}>
          <Ionicons name="checkmark-circle" size={28} color={COLORS.success} />
          <Text style={styles.submittedTitle}>Check-in Submitted</Text>
          <Text style={styles.submittedSub}>Week of {weekLabel}</Text>
        </View>

        <View style={[styles.card, SHADOWS.sm]}>
          {w.weightKg !== null && <ReadRow label="Weight" value={`${w.weightKg} kg`} />}
          {w.sleepHours !== null && <ReadRow label="Sleep" value={`${w.sleepHours} hours`} />}
          {w.energyLevel !== null && <ReadRow label="Energy" value={`${w.energyLevel}/10`} />}
          {w.stressLevel !== null && <ReadRow label="Stress" value={`${w.stressLevel}/10`} />}
          {w.notes ? <ReadRow label="Notes" value={w.notes} /> : null}
        </View>

        {w.coachReply ? (
          <View style={styles.replyCard}>
            <Text style={styles.replyLabel}>COACH REPLY</Text>
            <Text style={styles.replyText}>{w.coachReply}</Text>
          </View>
        ) : (
          <Text style={styles.awaitingReply}>Awaiting coach reply…</Text>
        )}
      </ScrollView>
    );
  }

  // Form view
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>All fields are optional — fill in what you can.</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Weight (kg)</Text>
          <TextInput
            style={styles.textInput}
            value={weightInput}
            onChangeText={setWeightInput}
            keyboardType="decimal-pad"
            placeholder="e.g. 82.5"
            placeholderTextColor={COLORS.textLight}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Sleep last night (hours)</Text>
          <TextInput
            style={styles.textInput}
            value={sleepInput}
            onChangeText={setSleepInput}
            keyboardType="decimal-pad"
            placeholder="e.g. 7.5"
            placeholderTextColor={COLORS.textLight}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Energy this week (1–10)</Text>
          <ScaleRow value={energy} onChange={setEnergy} />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Stress this week (1–10)</Text>
          <ScaleRow value={stress} onChange={setStress} />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Notes</Text>
          <TextInput
            style={[styles.textInput, styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="How was your week?"
            placeholderTextColor={COLORS.textLight}
          />
        </View>

        {!hasData && (
          <Text style={styles.validationMsg}>Please fill in at least one field to submit.</Text>
        )}

        <TouchableOpacity
          style={[styles.submitBtn, (!hasData || submitting) && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={!hasData || submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Submit Check-in</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, gap: 16 },
  intro: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 4 },

  submittedBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  submittedTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  submittedSub: { fontSize: 14, color: COLORS.textSecondary },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  readRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  readLabel: { fontSize: 15, color: COLORS.textSecondary },
  readValue: { fontSize: 15, fontWeight: '600', color: COLORS.text },

  replyCard: {
    backgroundColor: COLORS.successLight,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.success,
    letterSpacing: 0.5,
  },
  replyText: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  awaitingReply: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', marginTop: 8 },

  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  textInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notesInput: { minHeight: 100, textAlignVertical: 'top' },

  scaleRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  scaleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scaleBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  scaleBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  scaleBtnTextActive: { color: '#fff' },

  validationMsg: { fontSize: 13, color: '#EF4444', textAlign: 'center' },

  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnDisabled: { opacity: 0.4 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
