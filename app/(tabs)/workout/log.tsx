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
import { useAuth } from '@/src/hooks/useAuth';
import { useWorkouts } from '@/src/hooks/useWorkouts';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Exercise, ExerciseSet } from '@/src/models';

type EditableSet = {
  reps: string;
  weight: string;
  completed: boolean;
};

type EditableExercise = {
  name: string;
  sets: EditableSet[];
};

const DEFAULT_SET: EditableSet = { reps: '', weight: '', completed: false };

export default function LogWorkoutScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { logWorkout } = useWorkouts(user?.id ?? '');

  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<EditableExercise[]>([
    { name: '', sets: [{ ...DEFAULT_SET }] },
  ]);
  const [saving, setSaving] = useState(false);

  function addExercise() {
    setExercises((prev) => [...prev, { name: '', sets: [{ ...DEFAULT_SET }] }]);
  }

  function removeExercise(i: number) {
    setExercises((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateExerciseName(i: number, name: string) {
    setExercises((prev) => prev.map((ex, idx) => idx === i ? { ...ex, name } : ex));
  }

  function addSet(exerciseIdx: number) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === exerciseIdx ? { ...ex, sets: [...ex.sets, { ...DEFAULT_SET }] } : ex
      )
    );
  }

  function removeSet(exerciseIdx: number, setIdx: number) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === exerciseIdx ? { ...ex, sets: ex.sets.filter((_, si) => si !== setIdx) } : ex
      )
    );
  }

  function updateSet(exerciseIdx: number, setIdx: number, field: keyof EditableSet, value: string | boolean) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === exerciseIdx
          ? {
              ...ex,
              sets: ex.sets.map((s, si) =>
                si === setIdx ? { ...s, [field]: value } : s
              ),
            }
          : ex
      )
    );
  }

  function toggleSetComplete(exerciseIdx: number, setIdx: number) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === exerciseIdx
          ? {
              ...ex,
              sets: ex.sets.map((s, si) =>
                si === setIdx ? { ...s, completed: !s.completed } : s
              ),
            }
          : ex
      )
    );
  }

  async function handleSave() {
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please give your workout a name.');
      return;
    }
    if (!user?.id) return;

    const parsedExercises: Exercise[] = exercises
      .filter((ex) => ex.name.trim())
      .map((ex) => ({
        name: ex.name.trim(),
        sets: ex.sets
          .filter((s) => s.reps || s.weight)
          .map((s): ExerciseSet => ({
            reps: s.reps ? parseInt(s.reps, 10) : undefined,
            weight: s.weight ? parseFloat(s.weight) : undefined,
            completed: s.completed,
          })),
      }));

    if (parsedExercises.length === 0) {
      Alert.alert('No Exercises', 'Add at least one exercise with a name.');
      return;
    }

    setSaving(true);
    try {
      await logWorkout({
        athleteId: user.id,
        title: title.trim(),
        exercises: parsedExercises,
        notes: notes.trim(),
        durationMinutes: duration ? parseInt(duration, 10) : 0,
        date: new Date(),
      });
      router.back();
    } catch (err) {
      Alert.alert('Error', 'Failed to save workout. Please try again.');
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Workout Details */}
        <View style={[styles.card, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>Workout Details</Text>
          <TextInput
            style={styles.input}
            placeholder="Workout name (e.g. Push Day)"
            placeholderTextColor={COLORS.textLight}
            value={title}
            onChangeText={setTitle}
            returnKeyType="next"
          />
          <TextInput
            style={[styles.input, { marginTop: 10 }]}
            placeholder="Duration (minutes)"
            placeholderTextColor={COLORS.textLight}
            value={duration}
            onChangeText={setDuration}
            keyboardType="numeric"
            returnKeyType="next"
          />
          <TextInput
            style={[styles.input, styles.notesInput, { marginTop: 10 }]}
            placeholder="Notes (optional)"
            placeholderTextColor={COLORS.textLight}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        {/* Exercises */}
        {exercises.map((exercise, exerciseIdx) => (
          <View key={exerciseIdx} style={[styles.card, SHADOWS.sm]}>
            <View style={styles.exerciseHeader}>
              <View style={styles.exerciseIconCircle}>
                <Text style={styles.exerciseNumber}>{exerciseIdx + 1}</Text>
              </View>
              <TextInput
                style={styles.exerciseNameInput}
                placeholder="Exercise name"
                placeholderTextColor={COLORS.textLight}
                value={exercise.name}
                onChangeText={(v) => updateExerciseName(exerciseIdx, v)}
              />
              {exercises.length > 1 && (
                <TouchableOpacity
                  onPress={() => removeExercise(exerciseIdx)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </TouchableOpacity>
              )}
            </View>

            {/* Sets header */}
            <View style={styles.setsHeader}>
              <Text style={[styles.setHeaderCell, { width: 32 }]}>✓</Text>
              <Text style={[styles.setHeaderCell, { flex: 1 }]}>SET</Text>
              <Text style={[styles.setHeaderCell, { width: 70 }]}>REPS</Text>
              <Text style={[styles.setHeaderCell, { width: 70 }]}>KG</Text>
            </View>

            {exercise.sets.map((set, setIdx) => (
              <View key={setIdx} style={[styles.setRow, set.completed && styles.setRowCompleted]}>
                <TouchableOpacity
                  style={[styles.setCheck, set.completed && styles.setCheckDone]}
                  onPress={() => toggleSetComplete(exerciseIdx, setIdx)}
                >
                  {set.completed && <Ionicons name="checkmark" size={13} color="#fff" />}
                </TouchableOpacity>
                <Text style={styles.setNumber}>{setIdx + 1}</Text>
                <TextInput
                  style={styles.setInput}
                  placeholder="—"
                  placeholderTextColor={COLORS.textLight}
                  value={set.reps}
                  onChangeText={(v) => updateSet(exerciseIdx, setIdx, 'reps', v)}
                  keyboardType="numeric"
                  returnKeyType="next"
                />
                <TextInput
                  style={styles.setInput}
                  placeholder="—"
                  placeholderTextColor={COLORS.textLight}
                  value={set.weight}
                  onChangeText={(v) => updateSet(exerciseIdx, setIdx, 'weight', v)}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                />
                {exercise.sets.length > 1 && (
                  <TouchableOpacity
                    onPress={() => removeSet(exerciseIdx, setIdx)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ marginLeft: 4 }}
                  >
                    <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <TouchableOpacity
              style={styles.addSetButton}
              onPress={() => addSet(exerciseIdx)}
            >
              <Ionicons name="add" size={16} color={COLORS.primary} />
              <Text style={styles.addSetText}>Add Set</Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* Add Exercise */}
        <TouchableOpacity style={styles.addExerciseButton} onPress={addExercise}>
          <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
          <Text style={styles.addExerciseText}>Add Exercise</Text>
        </TouchableOpacity>

        {/* Save */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.saveButtonText}>Save Workout</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 16, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  input: {
    height: 48,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notesInput: { height: 80, paddingTop: 12 },

  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  exerciseIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  exerciseNumber: { color: '#fff', fontSize: 14, fontWeight: '700' },
  exerciseNameInput: {
    flex: 1,
    height: 40,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  setsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  setHeaderCell: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textLight,
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  setRowCompleted: { backgroundColor: COLORS.primary + '10' },
  setCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  setCheckDone: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  setNumber: {
    width: 24,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '600',
  },
  setInput: {
    width: 64,
    height: 36,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 15,
    color: COLORS.text,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  addSetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  addSetText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },

  addExerciseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 16,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  addExerciseText: { fontSize: 15, color: COLORS.primary, fontWeight: '600' },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 4,
    ...SHADOWS.md,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#fff' },
});
