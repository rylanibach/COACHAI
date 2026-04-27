import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { ProgramExercise } from '@/src/models';

type EditableExercise = {
  name: string;
  sets: string;
  reps: string;
  weightKg: string;
};

function toEditable(ex: ProgramExercise): EditableExercise {
  return { name: ex.name, sets: String(ex.sets), reps: String(ex.reps), weightKg: String(ex.weightKg) };
}

const EMPTY_EX: EditableExercise = { name: '', sets: '3', reps: '10', weightKg: '0' };

export default function DayEditorScreen() {
  const { id, weekNum, dayNum } = useLocalSearchParams<{ id: string; weekNum: string; dayNum: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { programs, updateProgram } = usePrograms(user?.id ?? '');
  const [exercises, setExercises] = useState<EditableExercise[]>([{ ...EMPTY_EX }]);
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const program = programs.find((p) => p.id === id);
  const wNum = Number(weekNum);
  const dNum = Number(dayNum);

  // Initialize from existing program data
  useEffect(() => {
    if (program && !initialized) {
      const week = program.weeks.find((w) => w.weekNumber === wNum);
      const day = week?.days.find((d) => d.dayNumber === dNum);
      if (day) {
        setLabel(day.label);
        setExercises(day.exercises.length > 0 ? day.exercises.map(toEditable) : [{ ...EMPTY_EX }]);
      }
      setInitialized(true);
    }
  }, [program, initialized, wNum, dNum]);

  async function handleSave() {
    if (!program) return;
    const parsed: ProgramExercise[] = exercises
      .filter((e) => e.name.trim())
      .map((e) => ({
        name: e.name.trim(),
        sets: Math.max(1, parseInt(e.sets) || 1),
        reps: Math.max(1, parseInt(e.reps) || 1),
        weightKg: parseFloat(e.weightKg) || 0,
      }));

    setSaving(true);
    try {
      const newWeeks = program.weeks.map((w) =>
        w.weekNumber === wNum
          ? {
              ...w,
              days: w.days.map((d) =>
                d.dayNumber === dNum
                  ? { ...d, label: label.trim() || `Day ${dNum}`, exercises: parsed }
                  : d
              ),
            }
          : w
      );
      await updateProgram(program.id, { weeks: newWeeks });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function updateExercise(idx: number, field: keyof EditableExercise, value: string) {
    setExercises((prev) => prev.map((e, i) => i === idx ? { ...e, [field]: value } : e));
  }

  function addExercise() {
    setExercises((prev) => [...prev, { ...EMPTY_EX }]);
  }

  function removeExercise(idx: number) {
    if (exercises.length === 1) return;
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  }

  if (!program) {
    return <View style={styles.centered}><ActivityIndicator color={COLORS.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.sectionLabel}>Day Label</Text>
        <TextInput
          style={styles.labelInput}
          value={label}
          onChangeText={setLabel}
          placeholder={`Day ${dNum}`}
          placeholderTextColor={COLORS.textLight}
        />

        <Text style={styles.sectionLabel}>Exercises</Text>
        {exercises.map((ex, idx) => (
          <View key={idx} style={[styles.exCard, SHADOWS.sm]}>
            <View style={styles.exHeader}>
              <Text style={styles.exNum}>#{idx + 1}</Text>
              {exercises.length > 1 && (
                <TouchableOpacity onPress={() => removeExercise(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              )}
            </View>
            <TextInput
              style={styles.nameInput}
              value={ex.name}
              onChangeText={(v) => updateExercise(idx, 'name', v)}
              placeholder="Exercise name (e.g. Bench Press)"
              placeholderTextColor={COLORS.textLight}
            />
            <View style={styles.metaRow}>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Sets</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.sets}
                  onChangeText={(v) => updateExercise(idx, 'sets', v)}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Reps</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.reps}
                  onChangeText={(v) => updateExercise(idx, 'reps', v)}
                  keyboardType="number-pad"
                  maxLength={3}
                />
              </View>
              <View style={styles.metaField}>
                <Text style={styles.metaLabel}>Weight (kg)</Text>
                <TextInput
                  style={styles.metaInput}
                  value={ex.weightKg}
                  onChangeText={(v) => updateExercise(idx, 'weightKg', v)}
                  keyboardType="decimal-pad"
                  maxLength={6}
                />
              </View>
            </View>
          </View>
        ))}

        <TouchableOpacity style={styles.addExBtn} onPress={addExercise}>
          <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
          <Text style={styles.addExText}>Add Exercise</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, SHADOWS.md, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>Save Day</Text>
          }
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 120, gap: 12 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  labelInput: { backgroundColor: COLORS.surface, borderRadius: 10, padding: 12, fontSize: 15, color: COLORS.text, marginBottom: 8 },
  exCard: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, gap: 10 },
  exHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exNum: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  nameInput: { backgroundColor: COLORS.background, borderRadius: 8, padding: 10, fontSize: 14, color: COLORS.text },
  metaRow: { flexDirection: 'row', gap: 10 },
  metaField: { flex: 1 },
  metaLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  metaInput: { backgroundColor: COLORS.background, borderRadius: 8, padding: 8, fontSize: 14, color: COLORS.text, textAlign: 'center' },
  addExBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', padding: 8 },
  addExText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  footer: { padding: 16, paddingBottom: 32, backgroundColor: COLORS.background },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 14, padding: 16, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
