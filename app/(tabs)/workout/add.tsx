import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const HEALTH_RED = '#EF4444';

export default function AddWorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>Add Workout</Text>
      <Text style={styles.subtitle}>
        How would you like to log this workout?
      </Text>

      <TouchableOpacity
        style={[styles.card, SHADOWS.md]}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onPress={() => router.push('/(tabs)/workout/log' as any)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconCircle, { backgroundColor: COLORS.primary + '18' }]}>
          <Ionicons name="barbell" size={32} color={COLORS.primary} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>Log Manually</Text>
          <Text style={styles.cardSubtitle}>
            Enter exercises, sets, reps, and notes
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.card, SHADOWS.md]}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onPress={() => router.push('/(tabs)/workout/health-import' as any)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconCircle, { backgroundColor: HEALTH_RED + '18' }]}>
          <Ionicons name="heart" size={32} color={HEALTH_RED} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>Import from Health</Text>
          <Text style={styles.cardSubtitle}>
            Pull workouts from Apple Health or Google Health Connect
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 32,
    lineHeight: 22,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardText: { flex: 1 },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
});
