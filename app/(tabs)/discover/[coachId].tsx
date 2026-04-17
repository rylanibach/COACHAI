import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import { makeConversationId } from '@/src/hooks/useMessages';
import { useAthleteRequestStatus, useSendCoachRequest } from '@/src/hooks/useCoachRequests';
import { useCoachReviews, useSubmitReview } from '@/src/hooks/useReviews';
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

function StarRating({ value, max = 5, size = 16, onChange }: {
  value: number; max?: number; size?: number; onChange?: (v: number) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {Array.from({ length: max }).map((_, i) => (
        <TouchableOpacity key={i} onPress={() => onChange?.(i + 1)} disabled={!onChange}>
          <Ionicons
            name={i < Math.round(value) ? 'star' : 'star-outline'}
            size={size}
            color="#F59E0B"
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function CoachProfileScreen() {
  const { coachId } = useLocalSearchParams<{ coachId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [coach, setCoach] = useState<User | null>(null);
  const [loadingCoach, setLoadingCoach] = useState(true);

  // Request state
  const { status: requestStatus, requestId, loading: requestLoading } = useAthleteRequestStatus(
    user?.id ?? '', coachId ?? ''
  );
  const { sendRequest } = useSendCoachRequest();
  const [requestMessage, setRequestMessage] = useState('');
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Reviews
  const { reviews, avgRating } = useCoachReviews(coachId ?? '');
  const { submitReview } = useSubmitReview();
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [myRating, setMyRating] = useState(5);
  const [myComment, setMyComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const isConnected = user?.coachId === coachId;
  const isCoachViewing = user?.role === 'coach';

  useEffect(() => {
    if (!coachId) return;
    getDoc(doc(getDb(), 'users', coachId)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCoach({ id: snap.id, ...data, createdAt: data.createdAt?.toDate?.() || new Date() } as User);
      }
      setLoadingCoach(false);
    }).catch(() => setLoadingCoach(false));
  }, [coachId]);

  async function handleSendRequest() {
    if (!user || !coachId) return;
    setSubmittingRequest(true);
    try {
      await sendRequest({
        coachId,
        athleteId: user.id,
        athleteName: user.displayName,
        athleteEmail: user.email,
        message: requestMessage.trim(),
      });
      setShowRequestModal(false);
      Alert.alert('Request Sent! 🎉', `Your request has been sent to ${coach?.displayName}. They'll review it and get back to you.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send request.';
      Alert.alert('Error', msg);
    } finally {
      setSubmittingRequest(false);
    }
  }

  async function handleSubmitReview() {
    if (!user || !coachId) return;
    setSubmittingReview(true);
    try {
      await submitReview({
        coachId,
        athleteId: user.id,
        athleteName: user.displayName,
        rating: myRating,
        comment: myComment.trim(),
      });
      setShowReviewModal(false);
      Alert.alert('Thanks for your review! ⭐');
    } catch {
      Alert.alert('Error', 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  function handleMessage() {
    if (!user?.id || !coachId) return;
    const conversationId = makeConversationId(coachId, user.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/(tabs)/messages/${conversationId}` as any);
  }

  function requestButtonLabel(): string {
    if (isConnected) return 'Connected ✓';
    if (requestLoading) return '…';
    if (requestStatus === 'pending') return 'Request Sent';
    if (requestStatus === 'accepted') return 'Connected ✓';
    if (requestStatus === 'declined') return 'Request Again';
    return 'Request Coach';
  }

  function requestButtonDisabled(): boolean {
    return isConnected || requestStatus === 'pending' || requestStatus === 'accepted';
  }

  if (loadingCoach) {
    return <View style={styles.centered}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }
  if (!coach) {
    return <View style={styles.centered}><Text style={styles.notFound}>Coach not found.</Text></View>;
  }

  const color = avatarColor(coach.displayName);

  return (
    <>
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
          {/* Star rating summary */}
          {reviews.length > 0 && (
            <View style={styles.ratingRow}>
              <StarRating value={avgRating} size={18} />
              <Text style={styles.ratingText}>{avgRating.toFixed(1)} ({reviews.length} review{reviews.length !== 1 ? 's' : ''})</Text>
            </View>
          )}
          {coach.hourlyRate && (
            <View style={styles.rateBadge}>
              <Text style={styles.rateText}>${coach.hourlyRate} / hour</Text>
            </View>
          )}
        </View>

        {/* Action buttons — only shown to athletes */}
        {!isCoachViewing && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.requestBtn, requestButtonDisabled() && styles.btnDisabled]}
              onPress={() => {
                if (requestButtonDisabled()) return;
                setShowRequestModal(true);
              }}
              disabled={requestButtonDisabled()}
            >
              <Ionicons
                name={isConnected || requestStatus === 'accepted' ? 'checkmark-circle' : 'person-add'}
                size={18}
                color="#fff"
              />
              <Text style={styles.actionBtnText}>{requestButtonLabel()}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionBtn, styles.messageBtn]} onPress={handleMessage}>
              <Ionicons name="chatbubble-outline" size={18} color={COLORS.primary} />
              <Text style={[styles.actionBtnText, styles.messageBtnText]}>Message</Text>
            </TouchableOpacity>
          </View>
        )}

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

        {/* Pricing */}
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
              💳 Pay securely through FitCoach. Payments processed after each confirmed session.
            </Text>
          </View>
        )}

        {/* Reviews */}
        <View style={[styles.section, SHADOWS.sm]}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Reviews</Text>
            {!isCoachViewing && isConnected && (
              <TouchableOpacity onPress={() => setShowReviewModal(true)}>
                <Text style={styles.leaveReviewText}>+ Leave Review</Text>
              </TouchableOpacity>
            )}
          </View>
          {reviews.length === 0 ? (
            <Text style={styles.noReviews}>No reviews yet. Be the first!</Text>
          ) : (
            reviews.map((r) => (
              <View key={r.id} style={styles.reviewCard}>
                <View style={styles.reviewTop}>
                  <View style={styles.reviewerAvatar}>
                    <Text style={styles.reviewerAvatarText}>{r.athleteName.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={styles.reviewerInfo}>
                    <Text style={styles.reviewerName}>{r.athleteName}</Text>
                    <StarRating value={r.rating} size={13} />
                  </View>
                  <Text style={styles.reviewDate}>
                    {r.createdAt instanceof Date
                      ? r.createdAt.toLocaleDateString([], { month: 'short', day: 'numeric' })
                      : ''}
                  </Text>
                </View>
                {r.comment ? <Text style={styles.reviewComment}>{r.comment}</Text> : null}
              </View>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Request Modal ── */}
      <Modal visible={showRequestModal} transparent animationType="slide" onRequestClose={() => setShowRequestModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowRequestModal(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Request {coach.displayName}</Text>
          <Text style={styles.modalSubtitle}>
            Send a request to work with this coach. Include a message about your goals!
          </Text>
          <TextInput
            style={styles.modalInput}
            placeholder="Tell them about your fitness goals (optional)…"
            placeholderTextColor={COLORS.textLight}
            value={requestMessage}
            onChangeText={setRequestMessage}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <TouchableOpacity
            style={[styles.modalButton, submittingRequest && styles.btnDisabled]}
            onPress={handleSendRequest}
            disabled={submittingRequest}
          >
            {submittingRequest
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.modalButtonText}>Send Request</Text>
            }
          </TouchableOpacity>
        </View>
      </Modal>

      {/* ── Review Modal ── */}
      <Modal visible={showReviewModal} transparent animationType="slide" onRequestClose={() => setShowReviewModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowReviewModal(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Rate {coach.displayName}</Text>
          <View style={styles.ratingPicker}>
            <StarRating value={myRating} size={36} onChange={setMyRating} />
          </View>
          <TextInput
            style={styles.modalInput}
            placeholder="Share your experience (optional)…"
            placeholderTextColor={COLORS.textLight}
            value={myComment}
            onChangeText={setMyComment}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <TouchableOpacity
            style={[styles.modalButton, submittingReview && styles.btnDisabled]}
            onPress={handleSubmitReview}
            disabled={submittingReview}
          >
            {submittingReview
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.modalButtonText}>Submit Review</Text>
            }
          </TouchableOpacity>
        </View>
      </Modal>
    </>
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
  avatar: { width: 88, height: 88, borderRadius: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  avatarText: { color: '#fff', fontSize: 32, fontWeight: '800' },
  name: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  location: { fontSize: 14, color: COLORS.textSecondary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  ratingText: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '600' },
  rateBadge: { backgroundColor: COLORS.primary + '15', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6 },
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
  requestBtn: { backgroundColor: COLORS.primary },
  messageBtn: { backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.primary },
  btnDisabled: { opacity: 0.5 },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  messageBtnText: { color: COLORS.primary },

  section: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16 },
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
  pricingCard: { flex: 1, backgroundColor: COLORS.background, borderRadius: 12, padding: 14, alignItems: 'center', gap: 4 },
  pricingAmount: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  pricingLabel: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },
  pricingNote: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },

  reviewsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  leaveReviewText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  noReviews: { fontSize: 14, color: COLORS.textLight, textAlign: 'center', paddingVertical: 12 },
  reviewCard: { marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  reviewerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewerAvatarText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  reviewerInfo: { flex: 1, gap: 2 },
  reviewerName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  reviewDate: { fontSize: 11, color: COLORS.textLight },
  reviewComment: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  modalSubtitle: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, marginBottom: 16 },
  modalInput: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: COLORS.text,
    minHeight: 100,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ratingPicker: { alignItems: 'center', paddingVertical: 16, marginBottom: 8 },
  modalButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    ...SHADOWS.md,
  },
  modalButtonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
