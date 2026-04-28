import React, { useState, useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ClientCard } from '@/src/components/ClientCard';
import { useClients } from '@/src/hooks/useClients';
import { useAuth } from '@/src/hooks/useAuth';
import { useCoachIncomingRequests, useSendCoachRequest } from '@/src/hooks/useCoachRequests';
import { useConnectedAthletes } from '@/src/hooks/useConnectedAthletes';
import { makeConversationId } from '@/src/hooks/useMessages';
import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Client, CoachRequest, User } from '@/src/models';

const AVATAR_COLORS = ['#059669', '#0EA5E9', '#8B5CF6', '#F97316', '#EF4444', '#EC4899'];
function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

type Tab = 'all' | 'requests';

export default function ClientsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { clients, loading: clientsLoading } = useClients();
  const { requests, loading: requestsLoading } = useCoachIncomingRequests(user?.id ?? '');
  const { athletes, loading: athletesLoading } = useConnectedAthletes(user?.id ?? '');
  const { respondToRequest } = useSendCoachRequest();
  const { unreviewedCountForClient } = useCoachCheckIns(user?.id ?? '');
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>('all');

  const loading = clientsLoading || requestsLoading || athletesLoading;

  // Build one merged list: app-connected athletes first, then manual clients
  const totalCount = athletes.length + clients.length;

  async function handleRespond(req: CoachRequest, accept: boolean) {
    Alert.alert(
      accept ? `Accept ${req.athleteName}?` : `Decline ${req.athleteName}?`,
      accept
        ? 'They will be connected to you and can see your profile.'
        : 'Their request will be declined.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: accept ? 'Accept' : 'Decline',
          style: accept ? 'default' : 'destructive',
          onPress: async () => {
            try {
              await respondToRequest(req.id, req.athleteId, user?.id ?? '', accept, req.athleteName, req.athleteEmail);
              if (accept) Alert.alert('Connected! 🎉', `${req.athleteName} is now your athlete.`);
            } catch {
              Alert.alert('Error', 'Failed to respond. Please try again.');
            }
          },
        },
      ],
    );
  }

  function messageAthlete(athlete: User) {
    if (!user?.id) return;
    const convId = makeConversationId(user.id, athlete.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/(tabs)/messages/${convId}` as any);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.headerTitle}>My Clients</Text>
          <Text style={styles.headerSub}>
            {totalCount === 0
              ? 'Add clients or turn on Discovery'
              : `${totalCount} client${totalCount !== 1 ? 's' : ''} total`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.push('/(tabs)/clients/new')}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TabButton label="All Clients" active={activeTab === 'all'} onPress={() => setActiveTab('all')} />
        <TabButton
          label="Requests"
          active={activeTab === 'requests'}
          onPress={() => setActiveTab('requests')}
          badge={requests.length}
        />
      </View>

      {/* ── All Clients tab ── */}
      {activeTab === 'all' && (
        <ScrollView
          contentContainerStyle={totalCount === 0 ? styles.emptyContainer : styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {totalCount === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="people-outline" size={48} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No clients yet</Text>
              <Text style={styles.emptySubtitle}>
                Manually add clients below, or turn on Discovery in Settings so athletes can find and request you.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/(tabs)/clients/new')}>
                <Ionicons name="add-circle" size={18} color="#fff" />
                <Text style={styles.emptyButtonText}>Add First Client</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* App-connected athletes */}
              {athletes.length > 0 && (
                <>
                  <SectionHeader
                    icon="phone-portrait-outline"
                    label="App Users"
                    count={athletes.length}
                    hint="Connected via the FitConnect app"
                  />
                  {athletes.map((athlete) => (
                    <View key={athlete.id} style={[styles.athleteCard, SHADOWS.sm]}>
                      <View style={[styles.athleteAvatar, { backgroundColor: avatarColor(athlete.displayName) }]}>
                        <Text style={styles.athleteAvatarText}>{athlete.displayName.charAt(0).toUpperCase()}</Text>
                      </View>
                      <View style={styles.athleteInfo}>
                        <View style={styles.athleteNameRow}>
                          <Text style={styles.athleteName}>{athlete.displayName}</Text>
                          <View style={styles.appBadge}>
                            <Ionicons name="checkmark-circle" size={11} color={COLORS.primary} />
                            <Text style={styles.appBadgeText}>App</Text>
                          </View>
                          {(() => {
                            const unreviewed = unreviewedCountForClient(athlete.id);
                            return unreviewed > 0 ? (
                              <View style={styles.checkInBadge}>
                                <Text style={styles.checkInBadgeText}>{unreviewed} new</Text>
                              </View>
                            ) : null;
                          })()}
                        </View>
                        <Text style={styles.athleteEmail}>{athlete.email}</Text>
                        {Array.isArray(athlete.fitnessGoals) && (athlete.fitnessGoals as string[]).length > 0 && (
                          <Text style={styles.athleteGoals} numberOfLines={1}>
                            🎯 {(athlete.fitnessGoals as string[]).join(', ')}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.messageButton}
                        onPress={() => messageAthlete(athlete)}
                      >
                        <Ionicons name="chatbubble-outline" size={18} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </>
              )}

              {/* Manual clients */}
              {clients.length > 0 && (
                <>
                  <SectionHeader
                    icon="person-add-outline"
                    label="Manual Clients"
                    count={clients.length}
                    hint="Added by you, no app account"
                  />
                  {clients.map((client) => (
                    <ClientCard
                      key={client.id}
                      client={client}
                      onPress={(id) => router.push(`/(tabs)/clients/${id}`)}
                    />
                  ))}
                </>
              )}
            </>
          )}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      {/* ── Requests tab ── */}
      {activeTab === 'requests' && (
        <ScrollView
          contentContainerStyle={requests.length === 0 ? styles.emptyContainer : styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {requests.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="mail-outline" size={48} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No pending requests</Text>
              <Text style={styles.emptySubtitle}>
                When athletes request to work with you, they'll appear here.
              </Text>
            </View>
          ) : (
            requests.map((req) => (
              <View key={req.id} style={[styles.requestCard, SHADOWS.sm]}>
                <View style={[styles.requestAvatar, { backgroundColor: avatarColor(req.athleteName) }]}>
                  <Text style={styles.requestAvatarText}>{req.athleteName.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.requestBody}>
                  <Text style={styles.requestName}>{req.athleteName}</Text>
                  <Text style={styles.requestEmail}>{req.athleteEmail}</Text>
                  {req.message ? (
                    <Text style={styles.requestMessage} numberOfLines={2}>"{req.message}"</Text>
                  ) : null}
                  <View style={styles.requestActions}>
                    <TouchableOpacity style={styles.declineBtn} onPress={() => handleRespond(req, false)}>
                      <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.acceptBtn} onPress={() => handleRespond(req, true)}>
                      <Text style={styles.acceptBtnText}>Accept</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}
    </View>
  );
}

function SectionHeader({ icon, label, count, hint }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  count: number;
  hint: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Ionicons name={icon} size={14} color={COLORS.textSecondary} />
      <Text style={styles.sectionLabel}>{label}</Text>
      <View style={styles.sectionCount}>
        <Text style={styles.sectionCountText}>{count}</Text>
      </View>
      <Text style={styles.sectionHint}>{hint}</Text>
    </View>
  );
}

function TabButton({
  label, active, onPress, badge,
}: { label: string; active: boolean; onPress: () => void; badge?: number }) {
  return (
    <TouchableOpacity style={[styles.tabBtn, active && styles.tabBtnActive]} onPress={onPress}>
      <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>{label}</Text>
      {badge != null && badge > 0 && (
        <View style={styles.tabBadge}>
          <Text style={styles.tabBadgeText}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  headerButton: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 12,
  },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, gap: 6,
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabBtnActive: { borderBottomColor: COLORS.primary },
  tabBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  tabBtnTextActive: { color: COLORS.primary },
  tabBadge: {
    backgroundColor: COLORS.error, borderRadius: 8, minWidth: 16, height: 16,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  tabBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  listContent: { paddingTop: 12, paddingBottom: 100, paddingHorizontal: 16, gap: 10 },
  emptyContainer: { flexGrow: 1 },
  emptyState: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32, marginTop: 60,
  },
  emptyIconCircle: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: COLORS.text },
  emptySubtitle: {
    fontSize: 15, color: COLORS.textSecondary,
    marginTop: 8, textAlign: 'center', lineHeight: 22,
  },
  emptyButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 14,
    borderRadius: 14, marginTop: 24, ...SHADOWS.md,
  },
  emptyButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 8, marginBottom: 6, paddingHorizontal: 2,
  },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionCount: {
    backgroundColor: COLORS.primary + '20', borderRadius: 10,
    paddingHorizontal: 7, paddingVertical: 1,
  },
  sectionCountText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  sectionHint: { fontSize: 11, color: COLORS.textLight, flex: 1 },

  athleteCard: {
    backgroundColor: COLORS.surface, borderRadius: 16,
    padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  athleteAvatar: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  athleteAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  athleteInfo: { flex: 1 },
  athleteNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  athleteName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  appBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: COLORS.primary + '15', borderRadius: 10,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  appBadgeText: { fontSize: 10, fontWeight: '700', color: COLORS.primary },
  checkInBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  checkInBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  athleteEmail: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  athleteGoals: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  messageButton: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.primary + '15',
    justifyContent: 'center', alignItems: 'center',
  },

  requestCard: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12,
  },
  requestAvatar: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
  },
  requestAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  requestBody: { flex: 1 },
  requestName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  requestEmail: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1, marginBottom: 4 },
  requestMessage: { fontSize: 13, color: COLORS.textSecondary, fontStyle: 'italic', marginBottom: 10, lineHeight: 18 },
  requestActions: { flexDirection: 'row', gap: 8 },
  declineBtn: {
    flex: 1, paddingVertical: 9, borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center',
  },
  declineBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  acceptBtn: {
    flex: 1, paddingVertical: 9, borderRadius: 10,
    backgroundColor: COLORS.primary, alignItems: 'center',
  },
  acceptBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
});
