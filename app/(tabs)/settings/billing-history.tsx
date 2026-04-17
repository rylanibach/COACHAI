import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';

export default function BillingHistoryScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={[styles.emptyCard, SHADOWS.sm]}>
        <Ionicons name="receipt-outline" size={52} color={COLORS.border} />
        <Text style={styles.emptyTitle}>No billing history yet</Text>
        <Text style={styles.emptyBody}>
          Once you upgrade to a paid plan, your invoices and receipts will appear here.
        </Text>
      </View>
      <Text style={styles.note}>
        Billing is processed securely. For refund requests or billing disputes, contact support.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 16 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20, padding: 40,
    alignItems: 'center', gap: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptyBody: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  note: { fontSize: 12, color: COLORS.textLight, textAlign: 'center', lineHeight: 18 },
});
