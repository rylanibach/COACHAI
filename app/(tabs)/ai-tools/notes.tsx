import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '@/src/hooks/useAI';
import { useClients } from '@/src/hooks/useClients';
import { AIOutputCard } from '@/src/components/AIOutputCard';
import { COLORS, SHADOWS } from '@/src/utils/constants';

export default function AINotesScreen() {
  const { clients } = useClients();
  const { generateSessionNotes, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [rawNotes, setRawNotes] = useState('');
  const [duration, setDuration] = useState('60');
  const [mood] = useState<string>('positive');
  const [generatedNotes, setGeneratedNotes] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (!rawNotes.trim()) {
      Alert.alert('Error', 'Please enter session notes');
      return;
    }
    try {
      const result = await generateSessionNotes({
        rawNotes: rawNotes.trim(),
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        sessionDuration: Number(duration) || 60,
        mood,
      });
      setGeneratedNotes(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate notes');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Session Notes</Text>
      <Text style={styles.description}>
        Enter your raw notes and let AI create structured, professional session documentation.
      </Text>

      <Text style={styles.label}>Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clientPicker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.clientChip, selectedClientId === client.id && styles.clientChipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text
              style={[
                styles.clientChipText,
                selectedClientId === client.id && styles.clientChipTextActive,
              ]}
            >
              {client.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.formCard}>
        <Text style={styles.label}>Session Notes *</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={rawNotes}
          onChangeText={setRawNotes}
          placeholder="Type your raw session notes, bullet points, or key observations..."
          multiline
          numberOfLines={8}
          placeholderTextColor={COLORS.textLight}
        />

        <View style={styles.row}>
          <View style={styles.halfField}>
            <Text style={styles.label}>Duration (min)</Text>
            <TextInput
              style={styles.input}
              value={duration}
              onChangeText={setDuration}
              keyboardType="numeric"
              placeholderTextColor={COLORS.textLight}
            />
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading}>
        <Text style={styles.generateButtonText}>{loading ? 'Generating...' : 'Generate Notes'}</Text>
      </TouchableOpacity>

      {generatedNotes && <AIOutputCard title="Generated Session Notes" content={generatedNotes} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 8, marginTop: 18 },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.sm,
  },
  input: {
    height: 50,
    borderWidth: 0,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  textArea: { height: 180, paddingTop: 14, textAlignVertical: 'top' },
  clientPicker: { flexDirection: 'row', marginBottom: 8 },
  clientChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    marginRight: 8,
    ...SHADOWS.sm,
  },
  clientChipActive: { backgroundColor: COLORS.primaryDark },
  clientChipText: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
  clientChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  generateButton: {
    height: 54,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    ...SHADOWS.md,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
