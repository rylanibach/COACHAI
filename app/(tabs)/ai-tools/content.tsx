import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '@/src/hooks/useAI';
import { useClients } from '@/src/hooks/useClients';
import { AIOutputCard } from '@/src/components/AIOutputCard';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { ContentType, CoachingFramework } from '@/src/models';

export default function AIContentScreen() {
  const { clients } = useClients();
  const { generateContent, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [contentType, setContentType] = useState<ContentType>('worksheet');
  const [framework, setFramework] = useState<CoachingFramework>('grow');
  const [context, setContext] = useState('');
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  const contentTypes: { value: ContentType; label: string }[] = [
    { value: 'homework', label: 'Homework' },
    { value: 'action-plan', label: 'Action Plan' },
    { value: 'worksheet', label: 'Worksheet' },
  ];

  const frameworks: { value: CoachingFramework; label: string }[] = [
    { value: 'grow', label: 'GROW' },
    { value: 'wheel-of-life', label: 'Wheel of Life' },
    { value: 'smart-goals', label: 'SMART Goals' },
    { value: 'values-clarification', label: 'Values' },
  ];

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    try {
      const result = await generateContent({
        contentType,
        framework: contentType === 'worksheet' ? framework : null,
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        recentSessionNotes: context.trim() || 'No additional context provided',
      });
      setGeneratedContent(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate content');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Content Generator</Text>
      <Text style={styles.description}>
        Create personalized homework, action plans, and worksheets for your clients.
      </Text>

      <Text style={styles.label}>Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.picker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.chip, selectedClientId === client.id && styles.chipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text
              style={[styles.chipText, selectedClientId === client.id && styles.chipTextActive]}
            >
              {client.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.formCard}>
        <Text style={styles.label}>Content Type</Text>
        <View style={styles.row}>
          {contentTypes.map((ct) => (
            <TouchableOpacity
              key={ct.value}
              style={[styles.typeButton, contentType === ct.value && styles.typeButtonActive]}
              onPress={() => setContentType(ct.value)}
            >
              <Text style={[styles.typeText, contentType === ct.value && styles.typeTextActive]}>
                {ct.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {contentType === 'worksheet' && (
          <>
            <Text style={styles.label}>Framework</Text>
            <View style={styles.row}>
              {frameworks.map((f) => (
                <TouchableOpacity
                  key={f.value}
                  style={[styles.typeButton, framework === f.value && styles.typeButtonActive]}
                  onPress={() => setFramework(f.value)}
                >
                  <Text style={[styles.typeText, framework === f.value && styles.typeTextActive]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <Text style={styles.label}>Additional Context (optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={context}
          onChangeText={setContext}
          placeholder="Recent session notes or specific focus areas..."
          multiline
          numberOfLines={4}
          placeholderTextColor={COLORS.textLight}
        />
      </View>

      <TouchableOpacity
        style={styles.generateButton}
        onPress={handleGenerate}
        disabled={loading || !selectedClient}
      >
        <Text style={styles.generateButtonText}>
          {loading ? 'Generating...' : 'Generate Content'}
        </Text>
      </TouchableOpacity>

      {generatedContent && (
        <AIOutputCard
          title={`Generated ${
            contentType === 'action-plan'
              ? 'Action Plan'
              : contentType === 'homework'
              ? 'Homework'
              : 'Worksheet'
          }`}
          content={generatedContent}
        />
      )}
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
  textArea: { height: 120, paddingTop: 14, textAlignVertical: 'top' },
  picker: { flexDirection: 'row', marginBottom: 8 },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    marginRight: 8,
    ...SHADOWS.sm,
  },
  chipActive: { backgroundColor: COLORS.primaryDark },
  chipText: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.background,
  },
  typeButtonActive: { backgroundColor: COLORS.primaryDark },
  typeText: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '500' },
  typeTextActive: { color: '#FFFFFF', fontWeight: '700' },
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
