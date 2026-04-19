import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePayouts, usePaymentFunctions, useCoachInvoices } from '@/src/hooks/usePayments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Payout } from '@/src/models';

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function PayoutRow({ payout }: { payout: Payout }) {
  const statusColor = payout.status === 'paid'
    ? COLORS.success
    : payout.status === 'failed'
    ? COLORS.error
    : COLORS.warning;

  return (
    <View style={styles.payoutRow}>
      <View>
        <Text style={styles.payoutAmount}>{formatCents(payout.amount)}</Text>
        <Text style={styles.payoutDate}>{payout.createdAt.toLocaleDateString()}</Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
        <Text style={[styles.statusText, { color: statusColor }]}>
          {payout.status.charAt(0).toUpperCase() + payout.status.slice(1)}
        </Text>
      </View>
    </View>
  );
}

export default function PayoutsScreen() {
  const { payouts, loading: payoutsLoading } = usePayouts();
  const { invoices } = useCoachInvoices();
  const { withdrawToBank } = usePaymentFunctions();
  const [withdrawing, setWithdrawing] = useState(false);

  // Available balance = sum of paid invoices (coach gets 95%) minus withdrawn amounts
  const paidTotal = invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + Math.round(i.amount * 0.95), 0);
  const withdrawnTotal = payouts.reduce((sum, p) => sum + p.amount, 0);
  const availableBalance = Math.max(0, paidTotal - withdrawnTotal);

  const pendingBalance = payouts
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.amount, 0);

  async function handleWithdraw() {
    if (availableBalance <= 0) {
      Alert.alert('No balance', 'You have no available balance to withdraw.');
      return;
    }
    Alert.alert(
      'Withdraw to Bank',
      `Withdraw ${formatCents(availableBalance)} to your connected bank account?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          onPress: async () => {
            setWithdrawing(true);
            try {
              await withdrawToBank(availableBalance);
              Alert.alert('Success', 'Payout initiated! Funds typically arrive in 2 business days.');
            } catch (err: unknown) {
              const message = err instanceof Error ? err.message : 'Withdrawal failed. Try again.';
              Alert.alert('Error', message);
            } finally {
              setWithdrawing(false);
            }
          },
        },
      ],
    );
  }

  if (payoutsLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Balance card */}
      <View style={[styles.balanceCard, SHADOWS.md]}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>{formatCents(availableBalance)}</Text>
        {pendingBalance > 0 && (
          <Text style={styles.pendingText}>+ {formatCents(pendingBalance)} pending</Text>
        )}
        <TouchableOpacity
          style={[styles.withdrawBtn, (withdrawing || availableBalance === 0) && styles.withdrawBtnDisabled]}
          onPress={handleWithdraw}
          disabled={withdrawing || availableBalance === 0}
          activeOpacity={0.85}
        >
          {withdrawing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="arrow-down-circle-outline" size={18} color="#fff" />
              <Text style={styles.withdrawBtnText}>Withdraw to Bank</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Payout history */}
      <Text style={styles.sectionTitle}>Payout History</Text>
      {payouts.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="wallet-outline" size={36} color={COLORS.textLight} />
          <Text style={styles.emptyText}>No payouts yet</Text>
        </View>
      ) : (
        <View style={[styles.payoutList, SHADOWS.sm]}>
          {payouts.map((p, i) => (
            <View key={p.id}>
              <PayoutRow payout={p} />
              {i < payouts.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  balanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 4,
  },
  balanceLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: 1 },
  balanceAmount: { fontSize: 40, fontWeight: '900', color: '#fff' },
  pendingText: { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  withdrawBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12,
    marginTop: 8,
  },
  withdrawBtnDisabled: { opacity: 0.5 },
  withdrawBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: COLORS.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8, marginLeft: 4,
  },
  payoutList: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  payoutRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  payoutAmount: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  payoutDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 16 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  emptyText: { fontSize: 14, color: COLORS.textSecondary },
});
