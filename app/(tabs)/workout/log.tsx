import React, { useEffect, useState } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { useAuth } from '@/src/hooks/useAuth';
import { useWorkouts } from '@/src/hooks/useWorkouts';
import { getDb } from '@/src/services/firebase';
import { makeDayKey } from '@/src/utils/programDay';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Exercise, ExerciseSet } from '@/src/models';

// ─── Workout categories ───────────────────────────────────────────────────────

type WorkoutCategory = 'strength' | 'cardio' | 'flexibility' | 'sports' | 'other';

const CATEGORIES: { id: WorkoutCategory; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string }[] = [
  { id: 'strength',    label: 'Strength',    icon: 'barbell-outline',    color: '#7C3AED' },
  { id: 'cardio',      label: 'Cardio',      icon: 'bicycle-outline',    color: '#0EA5E9' },
  { id: 'flexibility', label: 'Flexibility', icon: 'body-outline',       color: '#F59E0B' },
  { id: 'sports',      label: 'Sports',      icon: 'football-outline',   color: '#059669' },
  { id: 'other',       label: 'Other',       icon: 'fitness-outline',    color: '#F97316' },
];

// Cardio templates (distance + duration based)
const CARDIO_TEMPLATES = [
  { name: 'Running', unit: 'miles' },
  { name: 'Cycling', unit: 'miles' },
  { name: 'Walking', unit: 'miles' },
  { name: 'Rowing', unit: 'meters' },
  { name: 'Swimming', unit: 'laps' },
  { name: 'Jump Rope', unit: 'min' },
  { name: 'Elliptical', unit: 'min' },
  { name: 'Stair Climber', unit: 'min' },
];

// ─── Types ────────────────────────────────────────────────────────────────────

type EditableSet = {
  reps: string;
  weight: string;
  duration: string; // seconds for cardio
  completed: boolean;
};

type EditableExercise = {
  name: string;
  sets: EditableSet[];
};

const DEFAULT_SET: EditableSet = { reps: '', weight: '', duration: '', completed: false };
const isCardio = (cat: WorkoutCategory) => cat === 'cardio';

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function LogWorkoutScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { logWorkout } = useWorkouts(user?.id ?? '');

  const {
    prefill,
    programId,
    assignmentId,
    weekNum,
    dayNum,
  } = useLocalSearchParams<{
    prefill?: string;
    programId?: string;
    assignmentId?: string;
    weekNum?: string;
    dayNum?: string;
  }>();
  const isPrefill = prefill === 'true';

  const [category, setCategory] = useState<WorkoutCategory>('strength');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<EditableExercise[]>([
    { name: '', sets: [{ ...DEFAULT_SET }] },
  ]);
  const [saving, setSaving] = useState(false);
  const [prefillLoaded, setPrefillLoaded] = useState(false);

  useEffect(() => {
    if (!isPrefill || prefillLoaded || !programId || !weekNum || !dayNum) return;
    const db = getDb();
    getDoc(doc(db, 'programs', programId))
      .then((snap) => {
        if (!snap.exists()) {
          setPrefillLoaded(true);
          return;
        }
        const program = snap.data() as any;
        const wNum = Number(weekNum);
        const dNum = Number(dayNum);
        const week = program.weeks?.find((w: any) => w.weekNumber === wNum);
        const day = week?.days?.find((d: any) => d.dayNumber === dNum);
        if (day?.exercises?.length) {
          const prefilled: EditableExercise[] = day.exercises.map((ex: any) => ({
            name: ex.name,
            sets: Array.from({ length: ex.sets }, () => ({
              ...DEFAULT_SET,
              reps: ex.reps != null ? String(ex.reps) : '',
              weight: ex.weightKg != null ? String(ex.weightKg) : '',
            })),
          }));
          setExercises(prefilled);
          if (day.label) setTitle(day.label);
        }
        setPrefillLoaded(true);
      })
      .catch((err) => {
        console.error('prefill program day error:', err);
        setPrefillLoaded(true);
      });
  }, [isPrefill, prefillLoaded, programId, weekNum, dayNum]);

  // When category changes, reset exercise list with appropriate defaults
  function handleCategoryChange(cat: WorkoutCategory) {
    setCategory(cat);
    setExercises([{ name: '', sets: [{ ...DEFAULT_SET }] }]);
  }

  function addExercise() {
    setExercises((prev) => [...prev, { name: '', sets: [{ ...DEFAULT_SET }] }]);
  }

  function removeExercise(i: number) {
    setExercises((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateExerciseName(i: number, name: string) {
    setExercises((prev) => prev.map((ex, idx) => idx === i ? { ...ex, name } : ex));
  }

  function addSet(ei: number) {
    setExercises((prev) =>
      prev.map((ex, i) => i === ei ? { ...ex, sets: [...ex.sets, { ...DEFAULT_SET }] } : ex)
    );
  }

  function removeSet(ei: number, si: number) {
    setExercises((prev) =>
      prev.map((ex, i) => i === ei ? { ...ex, sets: ex.sets.filter((_, idx) => idx !== si) } : ex)
    );
  }

  function updateSet(ei: number, si: number, field: keyof EditableSet, value: string | boolean) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === ei ? { ...ex, sets: ex.sets.map((s, idx) => idx === si ? { ...s, [field]: value } : s) } : ex
      )
    );
  }

  function toggleComplete(ei: number, si: number) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === ei ? {
          ...ex,
          sets: ex.sets.map((s, idx) => idx === si ? { ...s, completed: !s.completed } : s),
        } : ex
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
          .filter((s) => s.reps || s.weight || s.duration)
          .map((s): ExerciseSet => ({
            reps: s.reps ? parseInt(s.reps, 10) : undefined,
            weight: s.weight ? parseFloat(s.weight) : undefined,
            duration: s.duration ? parseFloat(s.duration) : undefined,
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
      console.error('logWorkout error:', err);
      Alert.alert('Error', 'Failed to save workout. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkComplete() {
    if (!assignmentId || !weekNum || !dayNum) return;
    if (!user?.id) return;

    const parsedExercises: Exercise[] = exercises
      .filter((ex) => ex.name.trim())
      .map((ex) => ({
        name: ex.name.trim(),
        sets: ex.sets
          .filter((s) => s.reps || s.weight || s.duration)
          .map((s): ExerciseSet => ({
            reps: s.reps ? parseInt(s.reps, 10) : undefined,
            weight: s.weight ? parseFloat(s.weight) : undefined,
            duration: s.duration ? parseFloat(s.duration) : undefined,
            completed: s.completed,
          })),
      }));

    setSaving(true);
    try {
      const db = getDb();
      const dayKey = makeDayKey(Number(weekNum), Number(dayNum));

      await logWorkout({
        athleteId: user.id,
        title: title.trim() || 'Workout',
        exercises: parsedExercises,
        notes: notes.trim(),
        durationMinutes: duration ? parseInt(duration, 10) : 0,
        date: new Date(),
        programDayRef: dayKey,
      });

      await updateDoc(doc(db, 'programAssignments', assignmentId), {
        completedDays: arrayUnion(dayKey),
      });

      router.back();
    } catch (err) {
      console.error('handleMarkComplete error:', err);
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const cardioMode = isCardio(category);
  const catConfig = CATEGORIES.find((c) => c.id === category)!;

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
        {/* Category picker */}
        <View style={[styles.card, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>Workout Type</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.catChip, active && { backgroundColor: cat.color, borderColor: cat.color }]}
                  onPress={() => handleCategoryChange(cat.id)}
                  activeOpacity={0.7}
                >
                  <Ionicons name={cat.icon} size={16} color={active ? '#fff' : cat.color} />
                  <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{cat.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Workout details */}
        <View style={[styles.card, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>Workout Details</Text>
          <TextInput
            style={styles.input}
            placeholder={cardioMode ? 'e.g. Morning Run' : 'e.g. Push Day — Chest & Triceps'}
            placeholderTextColor={COLORS.textLight}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={[styles.input, { marginTop: 10 }]}
            placeholder="Total duration (minutes)"
            placeholderTextColor={COLORS.textLight}
            value={duration}
            onChangeText={setDuration}
            keyboardType="numeric"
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

        {/* Quick templates for cardio */}
        {cardioMode && (
          <View style={[styles.card, SHADOWS.sm]}>
            <Text style={styles.sectionTitle}>Quick Add Activity</Text>
            <View style={styles.templateGrid}>
              {CARDIO_TEMPLATES.map((t) => (
                <TouchableOpacity
                  key={t.name}
                  style={styles.templateChip}
                  onPress={() => {
                    if (!title) setTitle(t.name);
                    setExercises([{ name: t.name, sets: [{ ...DEFAULT_SET }] }]);
                  }}
                >
                  <Text style={styles.templateChipText}>{t.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Exercises */}
        {exercises.map((exercise, ei) => (
          <View key={ei} style={[styles.card, SHADOWS.sm]}>
            {/* Exercise name row */}
            <View style={styles.exerciseHeader}>
              <View style={[styles.exerciseNum, { backgroundColor: catConfig.color }]}>
                <Text style={styles.exerciseNumText}>{ei + 1}</Text>
              </View>
              <TextInput
                style={styles.exerciseNameInput}
                placeholder={cardioMode ? 'Activity (e.g. Running)' : 'Exercise name (e.g. Bench Press)'}
                placeholderTextColor={COLORS.textLight}
                value={exercise.name}
                onChangeText={(v) => updateExerciseName(ei, v)}
              />
              {exercises.length > 1 && (
                <TouchableOpacity onPress={() => removeExercise(ei)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </TouchableOpacity>
              )}
            </View>

            {/* Sets header */}
            <View style={styles.setsHeader}>
              <View style={styles.colCheck} />
              <Text style={[styles.colHeaderText, styles.colSet]}>SET</Text>
              {cardioMode ? (
                <>
                  <Text style={[styles.colHeaderText, styles.colDist]}>DISTANCE</Text>
                  <Text style={[styles.colHeaderText, styles.colTime]}>TIME (min)</Text>
                </>
              ) : (
                <>
                  <Text style={[styles.colHeaderText, styles.colReps]}>REPS</Text>
                  <Text style={[styles.colHeaderText, styles.colWeight]}>KG</Text>
                </>
              )}
            </View>

            {exercise.sets.map((set, si) => (
              <View key={si} style={[styles.setRow, set.completed && styles.setRowDone]}>
                <TouchableOpacity
                  style={[styles.colCheck, styles.setCheck, set.completed && styles.setCheckDone]}
                  onPress={() => toggleComplete(ei, si)}
                >
                  {set.completed && <Ionicons name="checkmark" size={12} color="#fff" />}
                </TouchableOpacity>
                <Text style={[styles.colSet, styles.setNumText]}>{si + 1}</Text>
                {cardioMode ? (
                  <>
                    <TextInput
                      style={[styles.colDist, styles.setInput]}
                      placeholder="0.0"
                      placeholderTextColor={COLORS.textLight}
                      value={set.weight} // reuse weight field for distance
                      onChangeText={(v) => updateSet(ei, si, 'weight', v)}
                      keyboardType="decimal-pad"
                    />
                    <TextInput
                      style={[styles.colTime, styles.setInput]}
                      placeholder="0"
                      placeholderTextColor={COLORS.textLight}
                      value={set.reps} // reuse reps field for duration in minutes
                      onChangeText={(v) => updateSet(ei, si, 'reps', v)}
                      keyboardType="decimal-pad"
                    />
                  </>
                ) : (
                  <>
                    <TextInput
                      style={[styles.colReps, styles.setInput]}
                      placeholder="—"
                      placeholderTextColor={COLORS.textLight}
                      value={set.reps}
                      onChangeText={(v) => updateSet(ei, si, 'reps', v)}
                      keyboardType="numeric"
                    />
                    <TextInput
                      style={[styles.colWeight, styles.setInput]}
                      placeholder="—"
                      placeholderTextColor={COLORS.textLight}
                      value={set.weight}
                      onChangeText={(v) => updateSet(ei, si, 'weight', v)}
                      keyboardType="decimal-pad"
                    />
                  </>
                )}
                {exercise.sets.length > 1 && (
                  <TouchableOpacity
                    onPress={() => removeSet(ei, si)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.removeSetBtn}
                  >
                    <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <TouchableOpacity style={styles.addSetButton} onPress={() => addSet(ei)}>
              <Ionicons name="add" size={16} color={catConfig.color} />
              <Text style={[styles.addSetText, { color: catConfig.color }]}>
                {cardioMode ? 'Add Interval' : 'Add Set'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* Add exercise */}
        <TouchableOpacity style={[styles.addExerciseButton, { borderColor: catConfig.color }]} onPress={addExercise}>
          <Ionicons name="add-circle-outline" size={20} color={catConfig.color} />
          <Text style={[styles.addExerciseText, { color: catConfig.color }]}>
            {cardioMode ? 'Add Activity' : 'Add Exercise'}
          </Text>
        </TouchableOpacity>

        {/* Save */}
        {isPrefill && assignmentId ? (
          <View style={styles.dualButtonRow}>
            <TouchableOpacity
              style={[styles.saveButtonSecondary, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              <Text style={styles.saveButtonSecondaryText}>Save Only</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, { flex: 1, backgroundColor: catConfig.color }, saving && styles.saveButtonDisabled]}
              onPress={handleMarkComplete}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <>
                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                    <Text style={styles.saveButtonText}>Mark Complete</Text>
                  </>
              }
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.saveButton, { backgroundColor: catConfig.color }, saving && styles.saveButtonDisabled]}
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
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Column widths (shared between header and rows for alignment) ─────────────
const COL_CHECK = 32;
const COL_SET   = 36;
const COL_DATA  = 72;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 16, gap: 12 },

  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 12 },

  input: {
    height: 48, backgroundColor: COLORS.background, borderRadius: 10,
    paddingHorizontal: 14, fontSize: 15, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border,
  },
  notesInput: { height: 80, paddingTop: 12 },

  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.background,
  },
  catChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  catChipTextActive: { color: '#fff' },

  templateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  templateChip: {
    backgroundColor: COLORS.primary + '15', borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  templateChipText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },

  exerciseHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  exerciseNum: {
    width: 30, height: 30, borderRadius: 15,
    justifyContent: 'center', alignItems: 'center',
  },
  exerciseNumText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  exerciseNameInput: {
    flex: 1, height: 40, backgroundColor: COLORS.background, borderRadius: 10,
    paddingHorizontal: 12, fontSize: 15, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border,
  },

  // Column layout — shared widths for header + rows
  colCheck:      { width: COL_CHECK, alignItems: 'center', justifyContent: 'center' },
  colSet:        { width: COL_SET,   textAlign: 'center' },
  colReps:       { width: COL_DATA,  textAlign: 'center' },
  colWeight:     { width: COL_DATA,  textAlign: 'center' },
  colDist:       { width: COL_DATA,  textAlign: 'center' },
  colTime:       { width: COL_DATA,  textAlign: 'center' },

  setsHeader: {
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 4, paddingHorizontal: 0,
  },
  colHeaderText: {
    fontSize: 10, fontWeight: '700', color: COLORS.textLight,
    letterSpacing: 0.5, textAlign: 'center',
  },

  setRow: {
    flexDirection: 'row', alignItems: 'center',
    marginBottom: 6, paddingVertical: 5, borderRadius: 8,
  },
  setRowDone: { backgroundColor: COLORS.primary + '10' },
  setNumText: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '600', textAlign: 'center' },

  setCheck: {
    width: COL_CHECK, height: 26, borderRadius: 13,
    borderWidth: 1.5, borderColor: COLORS.border,
    justifyContent: 'center', alignItems: 'center',
  },
  setCheckDone: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },

  setInput: {
    height: 36, backgroundColor: COLORS.background, borderRadius: 8,
    paddingHorizontal: 4, fontSize: 15, color: COLORS.text,
    textAlign: 'center', borderWidth: 1, borderColor: COLORS.border,
  },
  removeSetBtn: { marginLeft: 8 },

  addSetButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10,
    paddingVertical: 6, alignSelf: 'flex-start',
  },
  addSetText: { fontSize: 14, fontWeight: '600' },

  addExerciseButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: 14, paddingVertical: 16,
    borderWidth: 1.5, borderStyle: 'dashed',
  },
  addExerciseText: { fontSize: 15, fontWeight: '600' },

  saveButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, paddingVertical: 16, marginTop: 4, ...SHADOWS.md,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { fontSize: 17, fontWeight: '700', color: '#fff' },

  dualButtonRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  saveButtonSecondary: {
    paddingVertical: 16, paddingHorizontal: 20, borderRadius: 14,
    borderWidth: 1.5, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center',
  },
  saveButtonSecondaryText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
});
