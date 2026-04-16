import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '@/src/hooks/useAI';
import { useClients } from '@/src/hooks/useClients';
import { AIOutputCard } from '@/src/components/AIOutputCard';
import { COLORS } from '@/src/utils/constants';

type Tone = 'professional' | 'warm' | 'casual';

export default function AIFollowUpScreen() {
  const { clients } = useClients();
  const { generateFollowUpEmail, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');
  const [actionItems, setActionItems] = useState('');
  const [tone, setTone] = useState<Tone>('warm');
  const [generatedEmail, setGeneratedEmail] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);
  const tones: { value: Tone; label: string }[] = [
    { value: 'professional', label: 'Professional' },
    { value: 'warm', label: 'Warm' },
    { value: 'casual', label: 'Casual' },
  ];

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (!sessionNotes.trim()) {
      Alert.alert('Error', 'Please enter session notes');
      return;
    }
    try {
      const items = actionItems
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const result = await generateFollowUpEmail({
        sessionNotes: sessionNotes.trim(),
        actionItems: items.length > 0 ? items : ['No specific action items'],
        clientName: selectedClient.name,
        tone,
      });
      setGeneratedEmail(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate email');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Follow-Up Email</Text>
      <Text style={styles.description}>
        Generate a personalized follow-up email after a coaching session.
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

      <Text style={styles.label}>Session Notes / Summary *</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={sessionNotes}
        onChangeText={setSessionNotes}
        placeholder="Paste your session notes or write a summary..."
        multiline
        numberOfLines={5}
        placeholderTextColor={COLORS.textSecondary}
      />

      <Text style={styles.label}>Action Items (one per line)</Text>
      <TextInput
        style={[styles.input, styles.textAreaSmall]}
        value={actionItems}
        onChangeText={setActionItems}
        placeholder={'Complete worksheet\nPractice delegation\nRead chapter 5'}
        multiline
        numberOfLines={3}
        placeholderTextColor={COLORS.textSecondary}
      />

      <Text style={styles.label}>Tone</Text>
      <View style={styles.toneRow}>
        {tones.map((t) => (
          <TouchableOpacity
            key={t.value}
            style={[styles.toneButton, tone === t.value && styles.toneButtonActive]}
            onPress={() => setTone(t.value)}
          >
            <Text style={[styles.toneText, tone === t.value && styles.toneTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading}>
        <Text style={styles.generateButtonText}>
          {loading ? 'Generating...' : 'Generate Email'}
        </Text>
      </TouchableOpacity>

      {generatedEmail && <AIOutputCard title="Follow-Up Email Draft" content={generatedEmail} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  textArea: { height: 140, paddingTop: 12, textAlignVertical: 'top' },
  textAreaSmall: { height: 90, paddingTop: 12, textAlignVertical: 'top' },
  clientPicker: { flexDirection: 'row', marginBottom: 8 },
  clientChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  clientChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  clientChipText: { fontSize: 14, color: COLORS.text },
  clientChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  toneRow: { flexDirection: 'row', gap: 8 },
  toneButton: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  toneButtonActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  toneText: { fontSize: 14, color: COLORS.textSecondary },
  toneTextActive: { color: '#FFFFFF', fontWeight: '600' },
  generateButton: {
    height: 54,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
