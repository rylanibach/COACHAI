import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDiscoverCoaches } from '@/src/hooks/useDiscoverCoaches';
import { useCoachReviews } from '@/src/hooks/useReviews';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { User } from '@/src/models';

const AVATAR_COLORS = [
  '#059669', '#0EA5E9', '#8B5CF6', '#F97316', '#EF4444', '#EC4899',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function initials(name: string): string {
  return name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();
}

export default function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState('');
  const { coaches, loading } = useDiscoverCoaches(submitted);

  const specialtyFilters = ['Strength', 'Weight Loss', 'Yoga', 'Nutrition', 'Running', 'HIIT'];
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const filtered = activeFilter
    ? coaches.filter((c) =>
        c.specialties?.some((s) => s.toLowerCase().includes(activeFilter.toLowerCase()))
      )
    : coaches;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>Find a Coach</Text>
        <Text style={styles.headerSub}>Connect with certified FitCoach trainers</Text>

        {/* Search */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={COLORS.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Name, location, specialty…"
            placeholderTextColor={COLORS.textLight}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => setSubmitted(search)}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => { setSearch(''); setSubmitted(''); }}>
              <Ionicons name="close-circle" size={16} color={COLORS.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Specialty filters */}
      <View style={styles.filtersRow}>
        <FlatList
          horizontal
          data={specialtyFilters}
          keyExtractor={(item) => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                activeFilter === item && styles.filterChipActive,
              ]}
              onPress={() => setActiveFilter(activeFilter === item ? null : item)}
            >
              <Text style={[
                styles.filterChipText,
                activeFilter === item && styles.filterChipTextActive,
              ]}>
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            filtered.length === 0 ? styles.emptyContainer : styles.listContent
          }
          renderItem={({ item }) => <CoachCard coach={item} router={router} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="search-outline" size={48} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No coaches found</Text>
              <Text style={styles.emptySubtitle}>
                Try a different search or check back later as more coaches join.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function CoachCard({ coach, router }: { coach: User; router: ReturnType<typeof useRouter> }) {
  const color = avatarColor(coach.displayName);
  const { reviews, avgRating } = useCoachReviews(coach.id);
  return (
    <TouchableOpacity
      style={[styles.coachCard, SHADOWS.sm]}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onPress={() => router.push(`/(tabs)/discover/${coach.id}` as any)}
      activeOpacity={0.85}
    >
      <View style={[styles.coachAvatar, { backgroundColor: color }]}>
        <Text style={styles.coachAvatarText}>{initials(coach.displayName)}</Text>
      </View>
      <View style={styles.coachBody}>
        <View style={styles.coachTop}>
          <Text style={styles.coachName}>{coach.displayName}</Text>
          {coach.hourlyRate && (
            <Text style={styles.coachRate}>${coach.hourlyRate}/hr</Text>
          )}
        </View>
        {coach.location && (
          <View style={styles.coachLocation}>
            <Ionicons name="location-outline" size={12} color={COLORS.textSecondary} />
            <Text style={styles.coachLocationText}>{coach.location}</Text>
          </View>
        )}
        {reviews.length > 0 && (
          <View style={styles.coachRating}>
            <Ionicons name="star" size={12} color="#F59E0B" />
            <Text style={styles.coachRatingText}>{avgRating.toFixed(1)} ({reviews.length})</Text>
          </View>
        )}
        {coach.bio && (
          <Text style={styles.coachBio} numberOfLines={2}>{coach.bio}</Text>
        )}
        {coach.specialties && coach.specialties.length > 0 && (
          <View style={styles.specialtyRow}>
            {coach.specialties.slice(0, 3).map((s) => (
              <View key={s} style={styles.specialtyChip}>
                <Text style={styles.specialtyText}>{s}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2, marginBottom: 16 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    padding: 0,
  },
  filtersRow: { backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  filtersContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  filterChipTextActive: { color: '#fff' },

  listContent: { padding: 16, gap: 12, paddingBottom: 100 },
  emptyContainer: { flexGrow: 1 },
  coachCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coachAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coachAvatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  coachBody: { flex: 1 },
  coachTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  coachName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  coachRate: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  coachLocation: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  coachLocationText: { fontSize: 12, color: COLORS.textSecondary },
  coachRating: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  coachRatingText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  coachBio: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6, lineHeight: 18 },
  specialtyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  specialtyChip: {
    backgroundColor: COLORS.primary + '15',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  specialtyText: { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 60,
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
});
