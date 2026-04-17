import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { COLORS, SHADOWS } from '@/src/utils/constants';

type Plan = { id: string; name: string; price: string; period: string; features: string[]; highlight?: boolean };

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: 'forever',
    features: ['Up to 3 clients', 'Basic scheduling', 'Messaging', 'Workout & nutrition logging'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$19',
    period: 'per month',
    highlight: true,
    features: [
      'Unlimited clients',
      'AI session notes & insights',
      'AI content generator',
      'Invoice management',
      'Priority support',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: '$49',
    period: 'per month',
    features: [
      'Everything in Pro',
      'White-label client portal',
      'Custom branding',
      'Advanced analytics',
      'Dedicated account manager',
    ],
  },
];

export default function ManagePlanScreen() {
  const { user } = useAuth();
  const currentTier = user?.subscriptionTier ?? 'free';

  function handleUpgrade(plan: Plan) {
    if (plan.id === currentTier) return;
    Alert.alert(
      `Upgrade to ${plan.name}`,
      `In-app purchases are coming soon. ${plan.name} will be ${plan.price}/${plan.period}.`,
      [{ text: 'OK' }],
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Your Plan</Text>
      <Text style={styles.sub}>You are currently on the <Text style={styles.bold}>{currentTier.toUpperCase()}</Text> plan.</Text>

      {PLANS.map((plan) => {
        const isCurrent = plan.id === currentTier;
        return (
          <View key={plan.id} style={[styles.card, plan.highlight && styles.cardHighlight, SHADOWS.sm]}>
            {plan.highlight && (
              <View style={styles.popularBadge}>
                <Text style={styles.popularText}>MOST POPULAR</Text>
              </View>
            )}
            <View style={styles.planHeader}>
              <View>
                <Text style={[styles.planName, plan.highlight && styles.planNameHighlight]}>{plan.name}</Text>
                <Text style={styles.planPrice}>
                  <Text style={styles.planPriceNum}>{plan.price}</Text>
                  <Text style={styles.planPricePeriod}> / {plan.period}</Text>
                </Text>
              </View>
              {isCurrent && (
                <View style={styles.currentBadge}>
                  <Ionicons name="checkmark-circle" size={14} color={COLORS.primary} />
                  <Text style={styles.currentText}>Current</Text>
                </View>
              )}
            </View>
            {plan.features.map((f) => (
              <View key={f} style={styles.featureRow}>
                <Ionicons name="checkmark" size={14} color={plan.highlight ? '#fff' : COLORS.primary} />
                <Text style={[styles.featureText, plan.highlight && styles.featureTextHighlight]}>{f}</Text>
              </View>
            ))}
            {!isCurrent && (
              <TouchableOpacity
                style={[styles.upgradeBtn, plan.highlight && styles.upgradeBtnHighlight]}
                onPress={() => handleUpgrade(plan)}
              >
                <Text style={[styles.upgradeBtnText, plan.highlight && styles.upgradeBtnTextHighlight]}>
                  {plan.id === 'free' ? 'Downgrade' : 'Upgrade'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      <Text style={styles.footer}>Plans renew automatically. Cancel anytime. Payment processing coming soon.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 14, color: COLORS.textSecondary },
  bold: { fontWeight: '700', color: COLORS.text },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 20, gap: 8 },
  cardHighlight: { backgroundColor: COLORS.primary },
  popularBadge: {
    backgroundColor: COLORS.secondary, borderRadius: 20, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, marginBottom: 4,
  },
  popularText: { fontSize: 10, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  planName: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  planNameHighlight: { color: '#fff' },
  planPrice: {},
  planPriceNum: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  planPricePeriod: { fontSize: 14, color: COLORS.textSecondary },
  currentBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.primary + '18', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  currentText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { fontSize: 14, color: COLORS.textSecondary },
  featureTextHighlight: { color: 'rgba(255,255,255,0.9)' },
  upgradeBtn: {
    marginTop: 8, borderWidth: 1.5, borderColor: COLORS.primary,
    borderRadius: 12, paddingVertical: 12, alignItems: 'center',
  },
  upgradeBtnHighlight: { backgroundColor: '#fff', borderColor: '#fff' },
  upgradeBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  upgradeBtnTextHighlight: { color: COLORS.primary },
  footer: { fontSize: 12, color: COLORS.textLight, textAlign: 'center', marginTop: 8, lineHeight: 18 },
});
