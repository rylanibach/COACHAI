import React, { useState, useEffect } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { useCoachCheckIns } from '@/src/hooks/useCoachCheckIns';
import { COLORS, SHADOWS } from '@/src/utils/constants';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function CheckInDetailScreen() {
  const { checkInId } = useLocalSearchParams<{ checkInId: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { checkIns, loading, replyToCheckIn } = useCoachCheckIns(user?.id ?? '');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const checkIn = checkIns.find((c) => c.id === checkInId) ?? null;

  useEffect(() => {
    if (checkIn?.coachReply && reply === '') {
      setReply(checkIn.coachReply);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkIn?.coachReply]);

  async function handleSendReply() {
    if (!reply.trim() || !checkInId) return;
    setSending(true);
    try {
      await replyToCheckIn(checkInId, reply.trim());
      Alert.alert('Reply Sent', 'Your reply has been saved.');
    } catch {
      Alert.alert('Error', 'Failed to send reply. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!checkIn) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Check-in not found.</Text>
      </View>
    );
  }

  const weekLabel = checkIn.weekStart.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.weekLabel}>Week of {weekLabel}</Text>

        <View style={[styles.card, SHADOWS.sm]}>
          {checkIn.weightKg !== null && <DetailRow label="Weight" value={`${checkIn.weightKg} kg`} />}
          {checkIn.sleepHours !== null && <DetailRow label="Sleep" value={`${checkIn.sleepHours} hours`} />}
          {checkIn.energyLevel !== null && <DetailRow label="Energy" value={`${checkIn.energyLevel}/10`} />}
          {checkIn.stressLevel !== null && <DetailRow label="Stress" value={`${checkIn.stressLevel}/10`} />}
          {checkIn.notes ? <DetailRow label="Notes" value={checkIn.notes} /> : null}
        </View>

        <Text style={styles.replyHeader}>Coach Reply</Text>
        <TextInput
          style={styles.replyInput}
          value={reply}
          onChangeText={setReply}
          multiline
          placeholder="Type your reply…"
          placeholderTextColor={COLORS.textLight}
        />

        <TouchableOpacity
          style={[styles.sendBtn, (!reply.trim() || sending) && styles.sendBtnDisabled]}
          onPress={handleSendReply}
          disabled={!reply.trim() || sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="send" size={16} color="#fff" />
              <Text style={styles.sendBtnText}>Send Reply</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, gap: 16 },
  notFound: { fontSize: 16, color: COLORS.textSecondary },
  weekLabel: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  detailLabel: { fontSize: 15, color: COLORS.textSecondary },
  detailValue: { fontSize: 15, fontWeight: '600', color: COLORS.text, flex: 1, textAlign: 'right' },
  replyHeader: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  replyInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  sendBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
