import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStripe } from '@stripe/stripe-react-native';
import { useAuth } from '@/src/hooks/useAuth';
import { useAthleteInvoices, useCoachInvoices, usePaymentFunctions } from '@/src/hooks/usePayments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Invoice } from '@/src/models';

declare var __DEV__: boolean;

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function LineItem({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.lineItem}>
      <Text style={[styles.lineLabel, bold && styles.lineLabelBold]}>{label}</Text>
      <Text style={[styles.lineValue, bold && styles.lineValueBold]}>{value}</Text>
    </View>
  );
}

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { getPaymentIntent } = usePaymentFunctions();
  const [paying, setPaying] = useState(false);

  const isCoach = user?.role === 'coach';

  const { invoices: coachInvoices } = useCoachInvoices();
  const { invoices: athleteInvoices } = useAthleteInvoices();
  const allInvoices = isCoach ? coachInvoices : athleteInvoices;
  const invoice: Invoice | undefined = allInvoices.find((i) => i.id === id);

  if (!invoice) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const platformFee = Math.round(invoice.amount * 0.05);
  const statusColor =
    invoice.status === 'paid' ? COLORS.success
    : invoice.status === 'overdue' ? COLORS.error
    : COLORS.warning;

  async function handlePay() {
    if (paying) return;
    setPaying(true);
    try {
      // 1. Get client secret from Cloud Function
      const { clientSecret } = await getPaymentIntent(invoice!.id);

      // 2. Init PaymentSheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'CoachAI',
        applePay: { merchantCountryCode: 'US' },
        googlePay: {
          merchantCountryCode: 'US',
          testEnv: __DEV__,
        },
        style: 'alwaysLight',
      });

      if (initError) {
        Alert.alert('Payment Error', initError.message);
        return;
      }

      // 3. Present PaymentSheet
      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment Failed', presentError.message);
        }
        return;
      }

      // 4. Success — webhook will update invoice status
      Alert.alert(
        'Payment Successful! 🎉',
        `Your payment of ${formatCents(invoice!.amount)} has been submitted.`,
        [{ text: 'Done', onPress: () => router.back() }],
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Payment failed. Please try again.';
      Alert.alert('Error', message);
    } finally {
      setPaying(false);
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invoice</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Invoice card */}
        <View style={[styles.card, SHADOWS.md]}>
          {/* Counterparty */}
          <View style={styles.counterparty}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {isCoach ? invoice.clientName.charAt(0) : invoice.coachName.charAt(0)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.counterpartyName}>
                {isCoach ? invoice.clientName : invoice.coachName}
              </Text>
              <Text style={styles.counterpartyRole}>
                {isCoach ? 'Client' : 'Coach'}
              </Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>
                {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
              </Text>
            </View>
          </View>

          {/* Amount */}
          <Text style={styles.amountLarge}>{formatCents(invoice.amount)}</Text>
          <Text style={styles.description}>{invoice.description}</Text>
          {invoice.dueDate && (
            <Text style={styles.dueDate}>Due {invoice.dueDate.toLocaleDateString()}</Text>
          )}

          {/* Breakdown */}
          <View style={styles.breakdown}>
            <LineItem label="Invoice amount" value={formatCents(invoice.amount)} />
            <LineItem label="Platform fee (5%)" value={`-${formatCents(platformFee)}`} />
            <View style={styles.breakdownDivider} />
            <LineItem
              label="Coach receives"
              value={formatCents(invoice.amount - platformFee)}
              bold
            />
          </View>

          <Text style={styles.createdAt}>Sent {invoice.createdAt.toLocaleDateString()}</Text>
        </View>

        {/* Pay button — only shown to athlete on unpaid invoices */}
        {!isCoach && invoice.status !== 'paid' && (
          <TouchableOpacity
            style={[styles.payBtn, paying && styles.payBtnDisabled]}
            onPress={handlePay}
            disabled={paying}
            activeOpacity={0.85}
          >
            {paying ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="card-outline" size={20} color="#fff" />
                <Text style={styles.payBtnText}>Pay {formatCents(invoice.amount)}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {invoice.status === 'paid' && (
          <View style={styles.paidBanner}>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
            <Text style={styles.paidBannerText}>
              Paid on {invoice.paidAt?.toLocaleDateString() ?? '—'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 20, padding: 20, gap: 8,
  },
  counterparty: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: COLORS.primary + '20', justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  counterpartyName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  counterpartyRole: { fontSize: 12, color: COLORS.textSecondary },
  statusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  amountLarge: { fontSize: 40, fontWeight: '900', color: COLORS.text },
  description: { fontSize: 15, color: COLORS.textSecondary },
  dueDate: { fontSize: 13, color: COLORS.warning },
  breakdown: {
    backgroundColor: COLORS.background, borderRadius: 12, padding: 14,
    gap: 8, marginTop: 8,
  },
  lineItem: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontSize: 13, color: COLORS.textSecondary },
  lineLabelBold: { fontWeight: '700', color: COLORS.text },
  lineValue: { fontSize: 13, color: COLORS.text },
  lineValueBold: { fontWeight: '800', fontSize: 14 },
  breakdownDivider: { height: 1, backgroundColor: COLORS.border },
  createdAt: { fontSize: 12, color: COLORS.textLight, marginTop: 4 },
  payBtn: {
    backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  payBtnDisabled: { opacity: 0.6 },
  payBtnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  paidBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.successLight, borderRadius: 14, paddingVertical: 14,
  },
  paidBannerText: { fontSize: 15, fontWeight: '700', color: COLORS.success },
});
