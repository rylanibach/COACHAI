import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const CATEGORIES = ['Account & Login', 'Billing & Payments', 'Bug Report', 'Feature Request', 'Coach / Athlete Issue', 'Other'];

export default function ContactSupportScreen() {
  const { user } = useAuth();
  const [category, setCategory] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!category) { Alert.alert('Category', 'Please select a category.'); return; }
    if (message.trim().length < 20) { Alert.alert('Message', 'Please describe your issue in a bit more detail.'); return; }
    setSending(true);
    // Simulate send — in production wire up to email / support ticket API
    await new Promise((r) => setTimeout(r, 1200));
    setSending(false);
    Alert.alert('Sent!', 'We\'ve received your message and will reply to your email within 24 hours.', [
      { text: 'OK', onPress: () => { setCategory(''); setMessage(''); } },
    ]);
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.infoCard, SHADOWS.sm]}>
          <Ionicons name="mail-outline" size={20} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>Reply will be sent to</Text>
            <Text style={styles.infoValue}>{user?.email ?? '—'}</Text>
          </View>
        </View>

        <View style={[styles.card, SHADOWS.sm]}>
          <Text style={styles.sectionLabel}>Category</Text>
          <View style={styles.chipGrid}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, category === c && styles.chipActive]}
                onPress={() => setCategory(c)}
              >
                <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.sectionLabel, { marginTop: 16 }]}>Message</Text>
          <TextInput
            style={styles.textarea}
            value={message}
            onChangeText={setMessage}
            placeholder="Describe your issue or question…"
            placeholderTextColor={COLORS.textLight}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            maxLength={1000}
          />
          <Text style={styles.charCount}>{message.length}/1000</Text>
        </View>

        <TouchableOpacity style={[styles.btn, sending && styles.btnDisabled]} onPress={handleSend} disabled={sending}>
          {sending ? <ActivityIndicator color="#fff" /> : <>
            <Ionicons name="send" size={18} color="#fff" />
            <Text style={styles.btnText}>Send Message</Text>
          </>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  infoCard: {
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  infoLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', textTransform: 'uppercase' },
  infoValue: { fontSize: 14, color: COLORS.text, fontWeight: '600', marginTop: 2 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.background,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#fff' },
  textarea: {
    backgroundColor: COLORS.background, borderRadius: 10, padding: 14,
    fontSize: 15, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border,
    minHeight: 120,
  },
  charCount: { fontSize: 11, color: COLORS.textLight, textAlign: 'right', marginTop: 4 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16,
    marginTop: 4, ...SHADOWS.md,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
