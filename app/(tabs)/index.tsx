import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useClients } from '@/src/hooks/useClients';
import { COLORS } from '@/src/utils/constants';

export default function HomeScreen() {
  const { user } = useAuth();
  const { clients } = useClients();
  const router = useRouter();

  const activeClients = clients.filter((c) => c.status === 'active');
  const firstName = user?.displayName?.split(' ')[0] || 'Coach';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>Welcome back, {firstName}</Text>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{activeClients.length}</Text>
          <Text style={styles.statLabel}>Active Clients</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{clients.length}</Text>
          <Text style={styles.statLabel}>Total Clients</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/clients/new')}
        >
          <Ionicons name="person-add-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>Add Client</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/ai-tools/notes')}
        >
          <Ionicons name="sparkles-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>AI Notes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/ai-tools/follow-up')}
        >
          <Ionicons name="mail-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>Follow-Up</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/clients')}
        >
          <Ionicons name="people-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>View Clients</Text>
        </TouchableOpacity>
      </View>

      {activeClients.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Recent Clients</Text>
          {activeClients.slice(0, 3).map((client) => (
            <TouchableOpacity
              key={client.id}
              style={styles.recentClient}
              onPress={() => router.push(`/(tabs)/clients/${client.id}`)}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{client.name.charAt(0)}</Text>
              </View>
              <View>
                <Text style={styles.recentName}>{client.name}</Text>
                <Text style={styles.recentType}>{client.coachingType}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  greeting: { fontSize: 28, fontWeight: '700', color: COLORS.text, marginBottom: 24 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNumber: { fontSize: 32, fontWeight: '700', color: COLORS.primary },
  statLabel: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  actionCard: {
    width: '47%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  actionText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  recentClient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  recentName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  recentType: { fontSize: 13, color: COLORS.textSecondary },
});
