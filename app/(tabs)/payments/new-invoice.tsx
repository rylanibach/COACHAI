import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConnectedAthletes } from '@/src/hooks/useConnectedAthletes';
import { useAuth } from '@/src/hooks/useAuth';
import { useCreateInvoice } from '@/src/hooks/usePayments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { User } from '@/src/models';

export default function NewInvoiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { athletes } = useConnectedAthletes(user?.id ?? '');
  const { createInvoice } = useCreateInvoice();

  const [selectedAthlete, setSelectedAthlete] = useState<User | null>(null);
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [showClientPicker, setShowClientPicker] = useState(false);

  const amountCents = Math.round(parseFloat(amountStr || '0') * 100);
  const canSend =
    selectedAthlete && description.trim().length > 0 && amountCents > 0;

  async function handleSend() {
    if (!canSend || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await createInvoice({
        clientId: selectedAthlete!.id,
        clientName: selectedAthlete!.displayName,
        description: description.trim(),
        amountCents,
      });
      router.back();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send invoice.';
      Alert.alert('Error', message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Invoice</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Client picker */}
          <Text style={styles.label}>Client</Text>
          <TouchableOpacity
            style={[styles.input, styles.pickerBtn, SHADOWS.sm]}
            onPress={() => setShowClientPicker((v) => !v)}
            activeOpacity={0.8}
          >
            <Text style={selectedAthlete ? styles.pickerValue : styles.pickerPlaceholder}>
              {selectedAthlete ? selectedAthlete.displayName : 'Select a client'}
            </Text>
            <Ionicons name={showClientPicker ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.textLight} />
          </TouchableOpacity>

          {showClientPicker && (
            <View style={[styles.pickerDropdown, SHADOWS.sm]}>
              {athletes.length === 0 ? (
                <Text style={styles.pickerEmpty}>No connected clients yet.</Text>
              ) : (
                athletes.map((a) => (
                  <TouchableOpacity
                    key={a.id}
                    style={styles.pickerItem}
                    onPress={() => {
                      setSelectedAthlete(a);
                      setShowClientPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.pickerItemText}>{a.displayName}</Text>
                    {selectedAthlete?.id === a.id && (
                      <Ionicons name="checkmark" size={16} color={COLORS.primary} />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          {/* Description */}
          <Text style={[styles.label, { marginTop: 16 }]}>Description</Text>
          <TextInput
            style={[styles.input, SHADOWS.sm]}
            placeholder="e.g. Monthly coaching package"
            placeholderTextColor={COLORS.textLight}
            value={description}
            onChangeText={setDescription}
            maxLength={100}
          />

          {/* Amount */}
          <Text style={[styles.label, { marginTop: 16 }]}>Amount (USD)</Text>
          <View style={[styles.amountRow, SHADOWS.sm]}>
            <Text style={styles.dollarSign}>$</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor={COLORS.textLight}
              keyboardType="decimal-pad"
              value={amountStr}
              onChangeText={(t) => {
                const cleaned = t.replace(/[^0-9.]/g, '').replace(/^(\d*\.?\d{0,2}).*/, '$1');
                setAmountStr(cleaned);
              }}
            />
          </View>

          {amountCents > 0 && (
            <Text style={styles.feeNote}>
              Coach receives ~${((amountCents * 0.95) / 100).toFixed(2)} after 5% platform fee
            </Text>
          )}
        </ScrollView>

        {/* Send button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            style={[styles.sendBtn, (!canSend || saving) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!canSend || saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.sendBtnText}>
                Send Invoice{amountCents > 0 ? ` — $${(amountCents / 100).toFixed(2)}` : ''}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  content: { padding: 20, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  input: {
    backgroundColor: COLORS.surface, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: COLORS.text,
  },
  pickerBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pickerValue: { fontSize: 16, color: COLORS.text },
  pickerPlaceholder: { fontSize: 16, color: COLORS.textLight },
  pickerDropdown: {
    backgroundColor: COLORS.surface, borderRadius: 12, marginTop: 4, overflow: 'hidden',
  },
  pickerItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  pickerItemText: { fontSize: 16, color: COLORS.text },
  pickerEmpty: { padding: 16, color: COLORS.textSecondary, fontSize: 14 },
  amountRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.surface, borderRadius: 12,
    paddingHorizontal: 16,
  },
  dollarSign: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginRight: 4 },
  amountInput: { flex: 1, fontSize: 24, fontWeight: '700', color: COLORS.text, paddingVertical: 14 },
  feeNote: { fontSize: 12, color: COLORS.textSecondary, marginTop: 6, marginLeft: 4 },
  footer: { padding: 16, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
  sendBtn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
