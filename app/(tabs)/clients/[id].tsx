import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClients } from '@/src/hooks/useClients';
import { useSessions } from '@/src/hooks/useSessions';
import { SessionCard } from '@/src/components/SessionCard';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { formatDate } from '@/src/utils/formatters';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
import { useProgressData } from '@/src/hooks/useProgressData';
import { ProgressChartCard } from '@/src/components/ProgressChartCard';
import { ProgressPhotoGrid } from '@/src/components/ProgressPhotoGrid';

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { clients, loading: clientsLoading, deleteClient } = useClients();
  const { sessions, loading: sessionsLoading } = useSessions(id);
  const { user } = useAuth();
  const { programs, getAssignment } = usePrograms(user?.id ?? '');
  const { getClientCheckIns } = useCoachCheckIns(user?.id ?? '');
  const client = clients.find((c) => c.id === id);
  const { bodyweight, calories, volume, steps } = useProgressData(client?.userId ?? '');
  const clientCheckIns = getClientCheckIns(client?.userId ?? '');
  const [showAllCheckIns, setShowAllCheckIns] = useState(false);
  const visibleCheckIns = showAllCheckIns ? clientCheckIns : clientCheckIns.slice(0, 2);
  const activeAssignment = getAssignment(client?.userId ?? '');
  const activeProgram = activeAssignment
    ? programs.find((p) => p.id === activeAssignment.programId)
    : null;

  const totalProgramDays = activeProgram?.weeks.reduce(
    (acc, w) => acc + w.days.length, 0
  ) ?? 0;
  const completedPercent = totalProgramDays > 0
    ? Math.round((activeAssignment?.completedDays.length ?? 0) / totalProgramDays * 100)
    : 0;
  const elapsedWeeks = activeAssignment
    ? Math.min(
        Math.floor((Date.now() - new Date(activeAssignment.startDate).getTime()) / (7 * 86400000)) + 1,
        activeProgram?.durationWeeks ?? 1
      )
    : 0;

  if (clientsLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!client) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Client not found</Text>
      </View>
    );
  }

  const initial = client.name.charAt(0).toUpperCase();

  const handleDelete = () => {
    Alert.alert(
      'Delete Client',
      `Are you sure you want to delete ${client.name}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteClient(client.id);
            router.back();
          },
        },
      ]
    );
  };

  const completedSessions = sessions.length;
  const statusLabel = client.status.charAt(0).toUpperCase() + client.status.slice(1);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header with primary background */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>{initial}</Text>
        </View>
        <Text style={styles.headerName}>{client.name}</Text>
        {client.coachingType ? (
          <Text style={styles.headerCoachingType}>{client.coachingType}</Text>
        ) : null}
        <View style={styles.headerStatusBadge}>
          <Text style={styles.headerStatusText}>{statusLabel}</Text>
        </View>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{completedSessions}</Text>
          <Text style={styles.statLabel}>Sessions</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{client.tags.length}</Text>
          <Text style={styles.statLabel}>Tags</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{formatDate(client.startDate)}</Text>
          <Text style={styles.statLabel}>Started</Text>
        </View>
      </View>

      {/* Active Program */}
      <View style={styles.programSection}>
        <Text style={styles.programSectionTitle}>Active Program</Text>
        {activeProgram && activeAssignment ? (
          <View style={[styles.programCard, SHADOWS.sm]}>
            <View style={styles.programCardHeader}>
              <Ionicons name="calendar" size={20} color={COLORS.primary} />
              <View style={styles.programCardInfo}>
                <Text style={styles.programName}>{activeProgram.name}</Text>
                <Text style={styles.programMeta}>
                  Week {elapsedWeeks} of {activeProgram.durationWeeks}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push(`/(tabs)/clients/programs/${activeProgram.id}` as any)}
              >
                <Text style={styles.viewLink}>View</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${completedPercent}%` as any }]} />
            </View>
            <Text style={styles.progressLabel}>
              {completedPercent}% complete · {activeAssignment.completedDays.length}/{totalProgramDays} days
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.assignProgramBtn, SHADOWS.sm]}
            onPress={() => router.push('/(tabs)/clients/programs/index' as any)}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.assignProgramText}>Assign a Program</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Check-ins Section */}
      {clientCheckIns.length > 0 && (
        <View style={styles.checkInsSection}>
          <Text style={styles.sectionTitle}>Check-ins</Text>
          <View style={styles.checkInsCard}>
            {visibleCheckIns.map((ci) => (
              <TouchableOpacity
                key={ci.id}
                style={styles.checkInRow}
                onPress={() =>
                  router.push(
                    `/(tabs)/clients/check-in-detail?checkInId=${ci.id}` as any
                  )
                }
              >
                <View style={styles.checkInRowLeft}>
                  <Text style={styles.checkInRowDate}>
                    {ci.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                  <Text style={styles.checkInRowMeta}>
                    {[
                      ci.energyLevel !== null ? `Energy ${ci.energyLevel}` : null,
                      ci.stressLevel !== null ? `Stress ${ci.stressLevel}` : null,
                      ci.weightKg !== null ? `${ci.weightKg}kg` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Notes only'}
                  </Text>
                </View>
                <View style={styles.checkInRowRight}>
                  {ci.status === 'submitted' && (
                    <View style={styles.checkInNewBadge}>
                      <Text style={styles.checkInNewBadgeText}>New</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
                </View>
              </TouchableOpacity>
            ))}
            {clientCheckIns.length > 2 && (
              <TouchableOpacity
                style={styles.viewAllRow}
                onPress={() => setShowAllCheckIns((v) => !v)}
              >
                <Text style={styles.viewAllText}>
                  {showAllCheckIns ? 'Show less' : `View all ${clientCheckIns.length}`}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Progress charts — only shown for athletes with an app account */}
      {client?.userId ? (
        <View style={styles.progressSection}>
          <Text style={styles.sectionTitle}>Progress</Text>
          <ProgressChartCard
            title="Bodyweight"
            subtitle="from weekly check-ins"
            data={bodyweight}
            color="#059669"
            unit="kg"
            chartId={`bodyweight_${client.userId}`}
          />
          <ProgressChartCard
            title="Daily Calories"
            subtitle="from nutrition logs"
            data={calories}
            color="#F97316"
            unit="kcal"
            chartId={`calories_${client.userId}`}
          />
          <ProgressChartCard
            title="Workout Volume"
            subtitle="weekly sets × reps × weight"
            data={volume}
            color="#7C3AED"
            chartId={`volume_${client.userId}`}
          />
          <ProgressChartCard
            title="Daily Steps"
            subtitle="from Apple Health / Health Connect"
            data={steps}
            color="#0EA5E9"
            chartId={`steps_${client.userId}`}
          />
        </View>
      ) : null}

      {/* Progress photos */}
      {client?.userId && (
        <View style={styles.progressSection}>
          <ProgressPhotoGrid athleteId={client.userId} readOnly />
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push(`/(tabs)/clients/${id}/new-session`)}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#EFF6FF' }]}>
            <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.actionLabel}>New Session</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => {
            if (client.email) {
              // could link to email
            }
          }}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#F0FDF4' }]}>
            <Ionicons name="mail-outline" size={22} color={COLORS.success} />
          </View>
          <Text style={styles.actionLabel}>Email</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => {
            if (client.phone) {
              // could link to phone
            }
          }}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="call-outline" size={22} color={COLORS.warning} />
          </View>
          <Text style={styles.actionLabel}>Call</Text>
        </TouchableOpacity>
      </View>

      {/* Contact Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact</Text>
        <View style={styles.sectionCard}>
          {client.email ? (
            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.infoText}>{client.email}</Text>
            </View>
          ) : null}
          {client.phone ? (
            <View style={styles.infoRow}>
              <Ionicons name="call-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.infoText}>{client.phone}</Text>
            </View>
          ) : null}
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
            <Text style={styles.infoText}>Started {formatDate(client.startDate)}</Text>
          </View>
        </View>
      </View>

      {/* Goals */}
      {client.goals ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Goals</Text>
          <View style={styles.sectionCard}>
            <Text style={styles.goalsText}>{client.goals}</Text>
          </View>
        </View>
      ) : null}

      {/* Tags */}
      {client.tags.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tags</Text>
          <View style={styles.tagsRow}>
            {client.tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Sessions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Sessions</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push(`/(tabs)/clients/${id}/new-session`)}
          >
            <Ionicons name="add" size={18} color={COLORS.textOnPrimary} />
            <Text style={styles.addButtonText}>Add</Text>
          </TouchableOpacity>
        </View>

        {sessionsLoading ? (
          <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 8 }} />
        ) : sessions.length === 0 ? (
          <View style={styles.sectionCard}>
            <Text style={styles.emptyText}>No sessions yet. Tap Add to start one.</Text>
          </View>
        ) : (
          sessions.map((session) => (
            <SessionCard key={session.id} session={session} />
          ))
        )}
      </View>

      {/* Delete */}
      <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
        <Ionicons name="trash-outline" size={18} color={COLORS.error} />
        <Text style={styles.deleteText}>Delete Client</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  notFound: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },

  // Header
  header: {
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    paddingBottom: 28,
    paddingHorizontal: 24,
  },
  headerAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: 'bold',
  },
  headerName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerCoachingType: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  headerStatusBadge: {
    marginTop: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  headerStatusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Stats row
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: -16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  statNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  // Action buttons
  actionsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    gap: 10,
  },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },

  // Sections
  section: {
    marginTop: 20,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    ...SHADOWS.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  infoText: {
    fontSize: 15,
    color: COLORS.text,
  },
  goalsText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    ...SHADOWS.sm,
  },
  tagText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
  },
  addButtonText: {
    fontSize: 14,
    color: COLORS.textOnPrimary,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.errorLight,
  },
  deleteText: {
    fontSize: 15,
    color: COLORS.error,
    fontWeight: '600',
  },

  // Active Program
  programSection: { paddingHorizontal: 16, marginBottom: 20 },
  programSectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  programCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, gap: 10 },
  programCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  programCardInfo: { flex: 1 },
  programName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  programMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  viewLink: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  progressBarBg: { height: 6, backgroundColor: COLORS.border, borderRadius: 3 },
  progressBarFill: { height: 6, backgroundColor: COLORS.primary, borderRadius: 3 },
  progressLabel: { fontSize: 11, color: COLORS.textSecondary },
  assignProgramBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed',
  },
  assignProgramText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },

  checkInsSection: { paddingHorizontal: 16, marginBottom: 20 },
  progressSection: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  checkInsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  checkInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 12,
  },
  checkInRowLeft: { flex: 1 },
  checkInRowDate: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  checkInRowMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  checkInRowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkInNewBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  checkInNewBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  viewAllRow: { paddingVertical: 14, alignItems: 'center' },
  viewAllText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
});
