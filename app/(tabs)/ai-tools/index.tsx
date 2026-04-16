import { ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const TOOL_ICON_COLORS: Record<string, string> = {
  'document-text-outline': '#2563EB',
  'mail-outline': '#10B981',
  'analytics-outline': '#F59E0B',
  'create-outline': '#7C3AED',
};

const TOOL_ICON_BG: Record<string, string> = {
  'document-text-outline': '#EFF6FF',
  'mail-outline': '#D1FAE5',
  'analytics-outline': '#FEF3C7',
  'create-outline': '#F3E8FF',
};

const TIER_COLORS: Record<string, { bg: string; text: string }> = {
  Pro: { bg: '#2563EB', text: '#FFFFFF' },
  Premium: { bg: '#7C3AED', text: '#FFFFFF' },
};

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

      {tools.map((tool) => {
        const iconColor = TOOL_ICON_COLORS[tool.icon] || COLORS.primary;
        const iconBg = TOOL_ICON_BG[tool.icon] || '#EFF6FF';
        const tierColor = TIER_COLORS[tool.tier] || TIER_COLORS.Pro;

        return (
          <TouchableOpacity
            key={tool.route}
            style={styles.toolCard}
            onPress={() => router.push(tool.route)}
            activeOpacity={0.7}
          >
            <View style={[styles.toolIconCircle, { backgroundColor: iconBg }]}>
              <Ionicons name={tool.icon} size={24} color={iconColor} />
            </View>
            <View style={styles.toolInfo}>
              <View style={styles.toolHeader}>
                <Text style={styles.toolTitle}>{tool.title}</Text>
                <View style={[styles.tierBadge, { backgroundColor: tierColor.bg }]}>
                  <Text style={[styles.tierText, { color: tierColor.text }]}>{tool.tier}</Text>
                </View>
              </View>
              <Text style={styles.toolDescription}>{tool.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
          </TouchableOpacity>
        );
      })}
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
    ...SHADOWS.sm,
  },
  toolIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolInfo: { flex: 1, marginLeft: 14 },
  toolHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  tierBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tierText: { fontSize: 11, fontWeight: '700' },
  toolDescription: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
});
