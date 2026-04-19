import React from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useCoachInvoices, useAthleteInvoices } from '@/src/hooks/usePayments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Invoice } from '@/src/models';

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function StatusBadge({ status }: { status: Invoice['status'] }) {
  const map: Record<Invoice['status'], { label: string; bg: string; color: string }> = {
    sent:    { label: 'Sent',    bg: COLORS.border,        color: COLORS.textSecondary },
    paid:    { label: 'Paid',    bg: COLORS.successLight,  color: COLORS.success },
    overdue: { label: 'Overdue', bg: COLORS.errorLight,    color: COLORS.error },
  };
  const s = map[status];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
    </View>
  );
}

function InvoiceRow({ invoice, onPress }: { invoice: Invoice; onPress: () => void }) {
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';
  const counterparty = isCoach ? invoice.clientName : invoice.coachName;

  return (
    <TouchableOpacity style={[styles.row, SHADOWS.sm]} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.rowLeft}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{counterparty.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowName} numberOfLines={1}>{counterparty}</Text>
          <Text style={styles.rowDesc} numberOfLines={1}>{invoice.description}</Text>
          <Text style={styles.rowDate}>{invoice.createdAt.toLocaleDateString()}</Text>
        </View>
      </View>
      <View style={styles.rowRight}>
        <Text style={styles.rowAmount}>{formatCents(invoice.amount)}</Text>
        <StatusBadge status={invoice.status} />
      </View>
    </TouchableOpacity>
  );
}

export default function InvoicesScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const isCoach = user?.role === 'coach';

  const { invoices: coachInvoices, loading: coachLoading } = useCoachInvoices();
  const { invoices: athleteInvoices, loading: athleteLoading } = useAthleteInvoices();

  const invoices = isCoach ? coachInvoices : athleteInvoices;
  const loading = isCoach ? coachLoading : athleteLoading;

  // For athletes: unpaid invoices first
  const sorted = isCoach
    ? invoices
    : [
        ...invoices.filter((i) => i.status === 'sent' || i.status === 'overdue'),
        ...invoices.filter((i) => i.status === 'paid'),
      ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {sorted.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="receipt-outline" size={48} color={COLORS.textLight} />
          <Text style={styles.emptyTitle}>No invoices yet</Text>
          <Text style={styles.emptySubtitle}>
            {isCoach ? 'Tap + Invoice above to send your first invoice.' : 'Invoices from your coach will appear here.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <InvoiceRow
              invoice={item}
              onPress={() => router.push(`/(tabs)/payments/invoice/${item.id}` as never)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, gap: 10 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  emptySubtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  row: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  rowName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  rowDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  rowDate: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  rowAmount: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 10, fontWeight: '700' },
});
