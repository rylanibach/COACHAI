import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useWorkouts } from '@/src/hooks/useWorkouts';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { WorkoutLog } from '@/src/models';
import { useHealthData } from '@/src/hooks/useHealthData';
import { useTodayWorkout } from '@/src/hooks/useTodayWorkout';

function formatDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (today.getTime() - d.getTime()) / 86400000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function totalVolume(workout: WorkoutLog): number {
  return workout.exercises.reduce((acc, ex) =>
    acc + ex.sets.reduce((s, set) => s + (set.reps ?? 0) * (set.weight ?? 0), 0), 0
  );
}

export default function WorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { workouts, loading, deleteWorkout } = useWorkouts(user?.id ?? '');
  const { permissionStatus, todaySteps, todayActiveCalories } = useHealthData(user?.id);
  const showHealthBanner = permissionStatus === 'granted' && (todaySteps > 0 || todayActiveCalories > 0);

  const { assignment: programAssignment, program: activeProgram, loading: programLoading } = useTodayWorkout(user?.id ?? '');
  const showProgramBanner = !programLoading && programAssignment?.status === 'active' && !!activeProgram;

  const totalDays = activeProgram?.weeks.reduce((acc, w) => acc + w.days.length, 0) ?? 0;
  const completedDays = programAssignment?.completedDays.length ?? 0;
  const progressPercent = totalDays > 0 ? Math.round(completedDays / totalDays * 100) : 0;
  const currentWeek = programAssignment
    ? Math.min(
        Math.floor((Date.now() - new Date(programAssignment.startDate).getTime()) / (7 * 86400000)) + 1,
        activeProgram?.durationWeeks ?? 1
      )
    : 1;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.headerTitle}>My Workouts</Text>
          <Text style={styles.headerSub}>
            {workouts.length === 0
              ? 'Log your first workout below'
              : `${workouts.length} workout${workouts.length !== 1 ? 's' : ''} logged`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/workout/add' as any)}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {showHealthBanner && (
        <View style={styles.healthBanner}>
          <View style={styles.healthStat}>
            <Ionicons name="footsteps" size={16} color={COLORS.primary} />
            <Text style={styles.healthStatValue}>{todaySteps.toLocaleString()}</Text>
            <Text style={styles.healthStatLabel}>steps</Text>
          </View>
          <View style={styles.healthDivider} />
          <View style={styles.healthStat}>
            <Ionicons name="flame" size={16} color="#EF4444" />
            <Text style={styles.healthStatValue}>{todayActiveCalories.toLocaleString()}</Text>
            <Text style={styles.healthStatLabel}>cal burned</Text>
          </View>
        </View>
      )}

      {showProgramBanner && activeProgram && (
        <View style={styles.programBanner}>
          <Text style={styles.programBannerText}>
            {activeProgram.name} · Week {currentWeek} of {activeProgram.durationWeeks}
          </Text>
          <View style={styles.programProgressRow}>
            <View style={styles.programProgressBg}>
              <View style={[styles.programProgressFill, { width: `${progressPercent}%` as any }]} />
            </View>
            <Text style={styles.programProgressPct}>{progressPercent}%</Text>
          </View>
        </View>
      )}

      <FlatList
        data={workouts}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          workouts.length === 0 ? styles.emptyContainer : styles.listContent
        }
        renderItem={({ item }) => {
          const vol = totalVolume(item);
          const isHealthImport = !!item.healthSource;
          return (
            <View style={[styles.card, SHADOWS.sm]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconCircle}>
                  <Ionicons
                    name={isHealthImport ? 'heart' : 'barbell'}
                    size={20}
                    color={isHealthImport ? '#EF4444' : COLORS.primary}
                  />
                </View>
                <View style={styles.cardTitleGroup}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDate}>{formatDate(item.date)}</Text>
                </View>
                <View style={styles.cardBadge}>
                  <Text style={styles.cardBadgeText}>{item.durationMinutes} min</Text>
                </View>
              </View>

              {isHealthImport ? (
                <View style={styles.cardStats}>
                  {item.caloriesBurned != null && (
                    <StatChip icon="flame" label={`${item.caloriesBurned} cal`} />
                  )}
                  {item.avgHeartRate != null && (
                    <StatChip icon="heart-outline" label={`${item.avgHeartRate} bpm`} />
                  )}
                </View>
              ) : (
                <View style={styles.cardStats}>
                  <StatChip icon="list" label={`${item.exercises.length} exercises`} />
                  {vol > 0 && <StatChip icon="trending-up" label={`${vol.toLocaleString()} kg vol`} />}
                </View>
              )}

              {item.notes ? (
                <Text style={styles.cardNotes} numberOfLines={2}>{item.notes}</Text>
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="barbell-outline" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No workouts yet</Text>
            <Text style={styles.emptySubtitle}>
              Log your first workout to start tracking your progress.
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              onPress={() => router.push('/(tabs)/workout/add' as any)}
            >
              <Ionicons name="add-circle" size={18} color="#fff" />
              <Text style={styles.emptyButtonText}>Log First Workout</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

function StatChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={styles.statChip}>
      <Ionicons name={icon} size={12} color={COLORS.textSecondary} />
      <Text style={styles.statChipText}>{label}</Text>
    </View>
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: { paddingTop: 16, paddingBottom: 100, paddingHorizontal: 16, gap: 12 },
  emptyContainer: { flexGrow: 1 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  cardIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitleGroup: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  cardDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  cardBadge: {
    backgroundColor: COLORS.primary + '18',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardBadgeText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  cardStats: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  cardNotes: { fontSize: 13, color: COLORS.textSecondary, marginTop: 8, lineHeight: 18 },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statChipText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 80,
  },
  emptyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: COLORS.text },
  emptySubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 24,
    ...SHADOWS.md,
  },
  emptyButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  healthBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    ...SHADOWS.sm,
  },
  healthStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  healthDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.border,
  },
  healthStatValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  healthStatLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  programBanner: {
    backgroundColor: COLORS.surface,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    ...SHADOWS.sm,
  },
  programBannerText: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  programProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  programProgressBg: { flex: 1, height: 5, backgroundColor: COLORS.border, borderRadius: 3 },
  programProgressFill: { height: 5, backgroundColor: COLORS.primary, borderRadius: 3 },
  programProgressPct: { fontSize: 11, fontWeight: '700', color: COLORS.primary, width: 30, textAlign: 'right' },
});
