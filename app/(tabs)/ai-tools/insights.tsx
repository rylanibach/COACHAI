import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '@/src/hooks/useAI';
import { useClients } from '@/src/hooks/useClients';
import { useSessions } from '@/src/hooks/useSessions';
import { AIOutputCard } from '@/src/components/AIOutputCard';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { formatDate } from '@/src/utils/formatters';

export default function AIInsightsScreen() {
  const { clients } = useClients();
  const { generateClientInsights, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [generatedInsights, setGeneratedInsights] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);
  const { sessions } = useSessions(selectedClientId || '');

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (sessions.length < 2) {
      Alert.alert('Not Enough Data', 'At least 2 sessions are needed to generate insights.');
      return;
    }
    try {
      const result = await generateClientInsights({
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        sessions: sessions.map((s) => ({
          date: formatDate(s.date),
          notes: s.aiNotes || s.rawNotes,
          actionItems: s.actionItems,
          mood: s.mood,
        })),
      });
      setGeneratedInsights(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate insights');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Client Insights</Text>
      <Text style={styles.description}>
        Analyze session history to uncover patterns, progress, and areas of focus.
      </Text>

      <Text style={styles.label}>Select Client</Text>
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

      {selectedClient && (
        <View style={styles.clientInfo}>
          <Text style={styles.clientInfoText}>Sessions: {sessions.length}</Text>
          <Text style={styles.clientInfoText}>Goals: {selectedClient.goals || 'Not set'}</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.generateButton}
        onPress={handleGenerate}
        disabled={loading || !selectedClient}
      >
        <Text style={styles.generateButtonText}>
          {loading ? 'Analyzing...' : 'Generate Insights'}
        </Text>
      </TouchableOpacity>

      {generatedInsights && (
        <AIOutputCard title="Client Insights Report" content={generatedInsights} />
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
  clientInfo: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
    ...SHADOWS.sm,
  },
  clientInfoText: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 4 },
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
