import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const WEEK_OPTIONS = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24];

export default function NewProgramScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { createProgram } = usePrograms(user?.id ?? '');
  const [name, setName] = useState('');
  const [durationWeeks, setDurationWeeks] = useState(8);
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter a program name.');
      return;
    }
    setSaving(true);
    try {
      const programId = await createProgram(name.trim(), durationWeeks);
      router.replace(`/(tabs)/clients/programs/${programId}` as any);
    } catch {
      Alert.alert('Error', 'Failed to create program. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.heading}>New Program</Text>
      <Text style={styles.sub}>Give it a name and set the duration.</Text>

      <Text style={styles.label}>Program Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. 8-Week Beginner Strength"
        placeholderTextColor={COLORS.textLight}
        returnKeyType="done"
      />

      <Text style={styles.label}>Duration</Text>
      <View style={styles.weekGrid}>
        {WEEK_OPTIONS.map((w) => (
          <TouchableOpacity
            key={w}
            style={[styles.weekChip, durationWeeks === w && styles.weekChipSelected]}
            onPress={() => setDurationWeeks(w)}
          >
            <Text style={[styles.weekChipText, durationWeeks === w && styles.weekChipTextSelected]}>
              {w}w
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.createButton, SHADOWS.md, (!name.trim() || saving) && styles.disabled]}
        onPress={handleCreate}
        disabled={!name.trim() || saving}
        activeOpacity={0.8}
      >
        {saving
          ? <ActivityIndicator color="#fff" />
          : <>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.createButtonText}>Create Program</Text>
            </>
        }
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: 20 },
  heading: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  sub: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 28 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    fontSize: 16, color: COLORS.text, marginBottom: 24,
  },
  weekGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 40 },
  weekChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border,
  },
  weekChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  weekChipText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  weekChipTextSelected: { color: '#fff' },
  createButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.primary, borderRadius: 14,
    paddingVertical: 16,
  },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
