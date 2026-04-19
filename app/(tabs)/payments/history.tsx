import React from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useCoachInvoices, useAthleteInvoices } from '@/src/hooks/usePayments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Invoice } from '@/src/models';

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function HistoryRow({ invoice }: { invoice: Invoice }) {
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';
  const counterparty = isCoach ? invoice.clientName : invoice.coachName;

  return (
    <View style={[styles.row, SHADOWS.sm]}>
      <View style={styles.iconWrap}>
        <Ionicons name="checkmark-circle" size={22} color={COLORS.success} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{counterparty}</Text>
        <Text style={styles.desc} numberOfLines={1}>{invoice.description}</Text>
        <Text style={styles.date}>
          {invoice.paidAt ? invoice.paidAt.toLocaleDateString() : invoice.createdAt.toLocaleDateString()}
        </Text>
      </View>
      <Text style={styles.amount}>{formatCents(invoice.amount)}</Text>
    </View>
  );
}

export default function HistoryScreen() {
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  const { invoices: coachInvoices, loading: coachLoading } = useCoachInvoices();
  const { invoices: athleteInvoices, loading: athleteLoading } = useAthleteInvoices();

  const allInvoices = isCoach ? coachInvoices : athleteInvoices;
  const loading = isCoach ? coachLoading : athleteLoading;

  const paidInvoices = allInvoices.filter((i) => i.status === 'paid');
  const lifetimeCents = paidInvoices.reduce((sum, i) => sum + i.amount, 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {paidInvoices.length > 0 && (
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>
            {isCoach ? 'Lifetime Earnings' : 'Total Paid'}
          </Text>
          <Text style={styles.summaryAmount}>{formatCents(lifetimeCents)}</Text>
          <Text style={styles.summaryCount}>{paidInvoices.length} payment{paidInvoices.length !== 1 ? 's' : ''}</Text>
        </View>
      )}

      {paidInvoices.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="time-outline" size={48} color={COLORS.textLight} />
          <Text style={styles.emptyTitle}>No payment history</Text>
          <Text style={styles.emptySubtitle}>Completed payments will appear here.</Text>
        </View>
      ) : (
        <FlatList
          data={paidInvoices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <HistoryRow invoice={item} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  summary: {
    backgroundColor: COLORS.surface,
    margin: 16,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.8 },
  summaryAmount: { fontSize: 36, fontWeight: '900', color: COLORS.text, marginTop: 4 },
  summaryCount: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  row: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.successLight, justifyContent: 'center', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  desc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  date: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '800', color: COLORS.success },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySubtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center' },
});
