import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import { makeConversationId } from '@/src/hooks/useMessages';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { User } from '@/src/models';

function avatarColor(name: string): string {
  const palette = ['#059669', '#0EA5E9', '#8B5CF6', '#F97316', '#EF4444', '#EC4899'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return palette[Math.abs(hash) % palette.length];
}

function initials(name: string): string {
  return name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();
}

export default function CoachProfileScreen() {
  const { coachId } = useLocalSearchParams<{ coachId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [coach, setCoach] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const isAlreadyConnected = user?.coachId === coachId;

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();
    getDoc(doc(db, 'users', coachId)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCoach({ id: snap.id, ...data, createdAt: data.createdAt?.toDate?.() || new Date() } as User);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [coachId]);

  async function handleConnect() {
    if (!user?.id || !coachId) return;
    if (isAlreadyConnected) {
      Alert.alert('Already Connected', 'You are already connected to this coach.');
      return;
    }
    Alert.alert(
      `Connect with ${coach?.displayName}?`,
      'This will set them as your coach. You can always change this later in settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Connect',
          onPress: async () => {
            setConnecting(true);
            try {
              const db = getDb();
              await updateDoc(doc(db, 'users', user.id), { coachId });
              Alert.alert(
                '🎉 Connected!',
                `You're now connected with ${coach?.displayName}. They can see your progress and message you.`,
                [{ text: 'Great!', onPress: () => router.back() }]
              );
            } catch {
              Alert.alert('Error', 'Failed to connect. Please try again.');
            } finally {
              setConnecting(false);
            }
          },
        },
      ]
    );
  }

  function handleMessage() {
    if (!user?.id || !coachId) return;
    const conversationId = makeConversationId(coachId, user.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/(tabs)/messages/${conversationId}` as any);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!coach) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Coach not found.</Text>
      </View>
    );
  }

  const color = avatarColor(coach.displayName);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Profile header */}
      <View style={[styles.heroCard, SHADOWS.lg]}>
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.avatarText}>{initials(coach.displayName)}</Text>
        </View>
        <Text style={styles.name}>{coach.displayName}</Text>
        {coach.location && (
          <View style={styles.locationRow}>
            <Ionicons name="location" size={14} color={COLORS.textSecondary} />
            <Text style={styles.location}>{coach.location}</Text>
          </View>
        )}
        {coach.hourlyRate && (
          <View style={styles.rateBadge}>
            <Text style={styles.rateText}>${coach.hourlyRate} / hour</Text>
          </View>
        )}
      </View>

      {/* Action buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.connectBtn, (isAlreadyConnected || connecting) && styles.btnDisabled]}
          onPress={handleConnect}
          disabled={isAlreadyConnected || connecting}
        >
          {connecting
            ? <ActivityIndicator color="#fff" size="small" />
            : <Ionicons name={isAlreadyConnected ? 'checkmark-circle' : 'person-add'} size={18} color="#fff" />
          }
          <Text style={styles.actionBtnText}>
            {isAlreadyConnected ? 'Connected' : 'Connect'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionBtn, styles.messageBtn]} onPress={handleMessage}>
          <Ionicons name="chatbubble-outline" size={18} color={COLORS.primary} />
          <Text style={[styles.actionBtnText, styles.messageBtnText]}>Message</Text>
        </TouchableOpacity>
      </View>

      {/* Bio */}
      {coach.bio && (
        <View style={[styles.section, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.bioText}>{coach.bio}</Text>
        </View>
      )}

      {/* Specialties */}
      {coach.specialties && coach.specialties.length > 0 && (
        <View style={[styles.section, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>Specialties</Text>
          <View style={styles.specialtyGrid}>
            {coach.specialties.map((s) => (
              <View key={s} style={styles.specialtyChip}>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.primary} />
                <Text style={styles.specialtyText}>{s}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Pricing info */}
      {coach.hourlyRate && (
        <View style={[styles.section, SHADOWS.sm]}>
          <Text style={styles.sectionTitle}>Pricing</Text>
          <View style={styles.pricingRow}>
            <View style={styles.pricingCard}>
              <Text style={styles.pricingAmount}>${coach.hourlyRate}</Text>
              <Text style={styles.pricingLabel}>Per session (1 hr)</Text>
            </View>
            <View style={styles.pricingCard}>
              <Text style={styles.pricingAmount}>${(coach.hourlyRate * 4).toLocaleString()}</Text>
              <Text style={styles.pricingLabel}>Monthly (4 sessions)</Text>
            </View>
          </View>
          <Text style={styles.pricingNote}>
            💳 Pay securely through FitCoach. Payments are processed after each confirmed session.
          </Text>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { fontSize: 16, color: COLORS.textSecondary },

  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarText: { color: '#fff', fontSize: 32, fontWeight: '800' },
  name: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 10 },
  location: { fontSize: 14, color: COLORS.textSecondary },
  rateBadge: {
    backgroundColor: COLORS.primary + '15',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  rateText: { fontSize: 15, fontWeight: '700', color: COLORS.primary },

  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    ...SHADOWS.sm,
  },
  connectBtn: { backgroundColor: COLORS.primary },
  messageBtn: { backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.primary },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  messageBtnText: { color: COLORS.primary },

  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  bioText: { fontSize: 15, color: COLORS.textSecondary, lineHeight: 22 },

  specialtyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  specialtyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary + '12',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  specialtyText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },

  pricingRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  pricingCard: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  pricingAmount: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  pricingLabel: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },
  pricingNote: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
});
