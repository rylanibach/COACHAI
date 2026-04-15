import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/src/utils/constants';
import { formatDate, formatCurrency } from '@/src/utils/formatters';
import type { Invoice } from '@/src/models';

const STATUS_CONFIG: Record<Invoice['status'], { label: string; bg: string; text: string }> = {
  draft: { label: 'Draft', bg: '#F1F5F9', text: COLORS.textSecondary },
  sent: { label: 'Sent', bg: '#EFF6FF', text: COLORS.secondary },
  paid: { label: 'Paid', bg: '#F0FDF4', text: COLORS.success },
  overdue: { label: 'Overdue', bg: '#FEF2F2', text: COLORS.error },
};

interface InvoiceCardProps {
  invoice: Invoice;
}

export function InvoiceCard({ invoice }: InvoiceCardProps) {
  const statusConfig = STATUS_CONFIG[invoice.status];

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.info}>
          <Text style={styles.description}>{invoice.description}</Text>
          <Text style={styles.dueDate}>Due {formatDate(invoice.dueDate)}</Text>
        </View>
        <View style={styles.right}>
          <Text style={styles.amount}>{formatCurrency(invoice.amount)}</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
            <Text style={[styles.statusText, { color: statusConfig.text }]}>
              {statusConfig.label}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  description: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  dueDate: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  right: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
