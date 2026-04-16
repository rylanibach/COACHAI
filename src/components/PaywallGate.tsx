import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSubscription } from '../hooks/useSubscription';
import { COLORS } from '../utils/constants';

interface PaywallGateProps {
  requiredTier: 'pro' | 'premium';
  children: React.ReactNode;
}

export function PaywallGate({ requiredTier, children }: PaywallGateProps) {
  const { tier, packages, purchase, restore } = useSubscription();

  const hasAccess =
    requiredTier === 'pro' ? tier === 'pro' || tier === 'premium' : tier === 'premium';

  if (hasAccess) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <Ionicons name="lock-closed-outline" size={48} color={COLORS.primary} />
      <Text style={styles.title}>
        Upgrade to {requiredTier === 'pro' ? 'Pro' : 'Premium'}
      </Text>
      <Text style={styles.description}>
        {requiredTier === 'pro'
          ? 'Unlock AI session notes, follow-up emails, and unlimited clients.'
          : 'Unlock AI client insights, content generator, and progress reports.'}
      </Text>
      {packages.map((pkg) => (
        <TouchableOpacity
          key={pkg.identifier}
          style={styles.packageButton}
          onPress={() => purchase(pkg)}
        >
          <Text style={styles.packageText}>
            {pkg.product.title} — {pkg.product.priceString}
          </Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity style={styles.restoreButton} onPress={restore}>
        <Text style={styles.restoreText}>Restore Purchases</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.text, marginTop: 16, marginBottom: 8 },
  description: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  packageButton: {
    width: '100%',
    height: 54,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  packageText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  restoreButton: { marginTop: 8 },
  restoreText: { color: COLORS.primary, fontSize: 14 },
});
