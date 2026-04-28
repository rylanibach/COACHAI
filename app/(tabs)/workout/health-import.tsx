import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useWorkouts } from '@/src/hooks/useWorkouts';
import { useHealthData } from '@/src/hooks/useHealthData';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { HealthWorkout } from '@/src/models';

const HEALTH_RED = '#EF4444';

const ACTIVITY_ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  'Running': 'walk',
  'Running (Treadmill)': 'walk',
  'Walking': 'walk',
  'Cycling': 'bicycle',
  'Biking': 'bicycle',
  'Swimming (Pool)': 'water',
  'Swimming (Open Water)': 'water',
  'Strength Training': 'barbell',
  'Weightlifting': 'barbell',
  'Yoga': 'body',
  'Stretching': 'body',
};

const ACTIVITY_EMOJI: Record<string, string> = {
  'Running': '🏃',
  'Running (Treadmill)': '🏃',
  'Walking': '🚶',
  'Cycling': '🚴',
  'Biking': '🚴',
  'Swimming (Pool)': '🏊',
  'Swimming (Open Water)': '🏊',
  'Strength Training': '🏋️',
  'Weightlifting': '🏋️',
  'Yoga': '🧘',
};

function getIcon(type: string): React.ComponentProps<typeof Ionicons>['name'] {
  return ACTIVITY_ICON[type] ?? 'fitness';
}

function getEmoji(type: string): string {
  return ACTIVITY_EMOJI[type] ?? '💪';
}

function formatDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (today.getTime() - d.getTime()) / 86400000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function HealthImportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { logWorkout } = useWorkouts(user?.id ?? '');
  const {
    permissionStatus,
    recentWorkouts,
    loading,
    error,
    requestPermissions,
    fetchRecentWorkouts,
  } = useHealthData(user?.id);

  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const granted = await requestPermissions();
      if (granted) {
        await fetchRecentWorkouts(7);
      }
    }
    void init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImport = useCallback(async (workout: HealthWorkout) => {
    if (!user?.id) return;
    if (saving !== null) return;
    setSaving(workout.id);
    try {
      const sourceLabel = workout.source === 'healthkit' ? 'Apple Health' : 'Google Health';
      const emoji = getEmoji(workout.type);
      await logWorkout({
        athleteId: user.id,
        title: workout.type,
        exercises: [{ name: `${emoji} ${workout.type} · ${sourceLabel}`, sets: [] }],
        notes: '',
        durationMinutes: workout.durationMinutes,
        date: workout.startDate,
        healthSource: workout.source,
        ...(workout.caloriesBurned !== undefined && { caloriesBurned: workout.caloriesBurned }),
        ...(workout.avgHeartRate !== undefined && { avgHeartRate: workout.avgHeartRate }),
      });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save workout. Please try again.');
    } finally {
      setSaving(null);
    }
  }, [user, saving, logWorkout, router]);

  const renderWorkout = useCallback(({ item }: { item: HealthWorkout }) => {
    const isSaving = saving === item.id;
    return (
      <TouchableOpacity
        style={[styles.row, SHADOWS.sm]}
        onPress={() => handleImport(item)}
        disabled={saving !== null}
        activeOpacity={0.75}
      >
        <View style={styles.rowIcon}>
          <Ionicons name={getIcon(item.type)} size={22} color={HEALTH_RED} />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{item.type}</Text>
          <Text style={styles.rowMeta}>
            {formatDate(item.startDate)}
            {' · '}{item.durationMinutes} min
            {item.caloriesBurned ? ` · ${item.caloriesBurned} cal` : ''}
            {item.avgHeartRate ? ` · ${item.avgHeartRate} bpm` : ''}
          </Text>
        </View>
        {isSaving
          ? <ActivityIndicator size="small" color={COLORS.primary} />
          : <Ionicons name="add-circle" size={24} color={COLORS.primary} />
        }
      </TouchableOpacity>
    );
  }, [saving, handleImport]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.heading}>Import from Health</Text>
      <Text style={styles.subheading}>
        Last 7 days — tap a workout to add it to your log
      </Text>

      {permissionStatus === 'denied' && (
        <TouchableOpacity
          style={styles.banner}
          onPress={() => Linking.openSettings()}
          activeOpacity={0.8}
        >
          <Ionicons name="warning" size={18} color="#92400E" />
          <Text style={styles.bannerText}>
            Health access denied. Tap to open Settings.
          </Text>
        </TouchableOpacity>
      )}

      {error && permissionStatus !== 'denied' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading && (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={HEALTH_RED} />
          <Text style={styles.loadingText}>Reading health data…</Text>
        </View>
      )}

      {!loading && permissionStatus === 'granted' && (
        <FlatList
          data={recentWorkouts}
          keyExtractor={(item) => item.id}
          renderItem={renderWorkout}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons name="heart-dislike-outline" size={48} color={COLORS.textLight} />
              <Text style={styles.emptyTitle}>No workouts found</Text>
              <Text style={styles.emptySubtitle}>
                No workouts recorded in the last 7 days.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    paddingHorizontal: 20,
  },
  subheading: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  bannerText: { color: '#92400E', fontSize: 14, flex: 1, lineHeight: 20 },
  errorBox: {
    backgroundColor: '#FEE2E2',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  errorText: { color: '#991B1B', fontSize: 14 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: { color: COLORS.textSecondary, fontSize: 15, marginTop: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  row: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HEALTH_RED + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  rowMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 32,
  },
});
