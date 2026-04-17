import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useClients } from '@/src/hooks/useClients';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import AthleteHomeScreen from './athlete-home';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface QuickAction {
  icon: IoniconsName;
  label: string;
  route: string;
  color: string;
  bgColor: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    icon: 'person-add',
    label: 'Add Client',
    route: '/(tabs)/clients/new',
    color: COLORS.primary,
    bgColor: COLORS.primary + '15',
  },
  {
    icon: 'sparkles',
    label: 'AI Notes',
    route: '/(tabs)/ai-tools/notes',
    color: '#7C3AED',
    bgColor: '#7C3AED' + '15',
  },
  {
    icon: 'mail',
    label: 'Follow-Up',
    route: '/(tabs)/ai-tools/follow-up',
    color: COLORS.secondary,
    bgColor: COLORS.secondary + '15',
  },
  {
    icon: 'people',
    label: 'View Clients',
    route: '/(tabs)/clients',
    color: COLORS.success,
    bgColor: COLORS.success + '15',
  },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const { clients } = useClients();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  if (user?.role === 'athlete') return <AthleteHomeScreen />;

  const activeClients = clients.filter((c) => c.status === 'active');
  const firstName = user?.displayName?.split(' ')[0] || 'Coach';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.greeting}>Hello, {firstName}</Text>
        <Text style={styles.subtitle}>Here's your coaching overview</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stats Cards */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, SHADOWS.md]}>
            <View style={[styles.statIconCircle, { backgroundColor: COLORS.primary + '15' }]}>
              <Ionicons name="people" size={20} color={COLORS.primary} />
            </View>
            <Text style={styles.statNumber}>{activeClients.length}</Text>
            <Text style={styles.statLabel}>Active Clients</Text>
          </View>
          <View style={[styles.statCard, SHADOWS.md]}>
            <View style={[styles.statIconCircle, { backgroundColor: COLORS.secondary + '15' }]}>
              <Ionicons name="person" size={20} color={COLORS.secondary} />
            </View>
            <Text style={styles.statNumber}>{clients.length}</Text>
            <Text style={styles.statLabel}>Total Clients</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.label}
              style={[styles.actionCard, SHADOWS.sm]}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: action.bgColor }]}>
                <Ionicons name={action.icon} size={22} color={action.color} />
              </View>
              <Text style={styles.actionText}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Clients */}
        {activeClients.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recent Clients</Text>
            <View style={[styles.recentCard, SHADOWS.sm]}>
              {activeClients.slice(0, 4).map((client, index) => (
                <TouchableOpacity
                  key={client.id}
                  style={[
                    styles.recentClient,
                    index < Math.min(activeClients.length, 4) - 1 && styles.recentClientBorder,
                  ]}
                  onPress={() => router.push(`/(tabs)/clients/${client.id}` as any)}
                  activeOpacity={0.6}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {client.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.recentInfo}>
                    <Text style={styles.recentName}>{client.name}</Text>
                    <Text style={styles.recentType}>{client.coachingType}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          client.status === 'active' ? COLORS.success : COLORS.textLight,
                      },
                    ]}
                  />
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Bottom spacer for tab bar */}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textOnPrimary,
    opacity: 0.85,
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
    marginTop: -0, // stats sit right below header
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  statIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statNumber: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 28,
  },
  actionCard: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  actionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  recentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
  },
  recentClient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  recentClientBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: COLORS.textOnPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  recentInfo: {
    flex: 1,
  },
  recentName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  recentType: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
