import { ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';

const tools = [
  {
    route: '/(tabs)/ai-tools/notes' as const,
    icon: 'document-text-outline' as const,
    title: 'Session Notes',
    description: 'Transform raw notes into structured documentation',
    tier: 'Pro',
  },
  {
    route: '/(tabs)/ai-tools/follow-up' as const,
    icon: 'mail-outline' as const,
    title: 'Follow-Up Email',
    description: 'Generate personalized post-session emails',
    tier: 'Pro',
  },
  {
    route: '/(tabs)/ai-tools/insights' as const,
    icon: 'analytics-outline' as const,
    title: 'Client Insights',
    description: 'Analyze session history for patterns and progress',
    tier: 'Premium',
  },
  {
    route: '/(tabs)/ai-tools/content' as const,
    icon: 'create-outline' as const,
    title: 'Content Generator',
    description: 'Create worksheets, homework, and action plans',
    tier: 'Premium',
  },
];

export default function AIToolsScreen() {
  const router = useRouter();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Tools</Text>
      <Text style={styles.description}>
        AI-powered tools to supercharge your coaching practice
      </Text>

      {tools.map((tool) => (
        <TouchableOpacity
          key={tool.route}
          style={styles.toolCard}
          onPress={() => router.push(tool.route)}
        >
          <Ionicons name={tool.icon} size={28} color={COLORS.primary} />
          <View style={styles.toolInfo}>
            <View style={styles.toolHeader}>
              <Text style={styles.toolTitle}>{tool.title}</Text>
              <View style={styles.tierBadge}>
                <Text style={styles.tierText}>{tool.tier}</Text>
              </View>
            </View>
            <Text style={styles.toolDescription}>{tool.description}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  toolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toolInfo: { flex: 1, marginLeft: 16 },
  toolHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  tierBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tierText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  toolDescription: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
});
