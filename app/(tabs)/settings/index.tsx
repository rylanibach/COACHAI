import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { useState } from 'react';
import { generateInviteCode } from '@/src/utils/coachData';
import { usePaymentFunctions } from '@/src/hooks/usePayments';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isCoach = user?.role === 'coach';

  const inviteCode = user?.id ? generateInviteCode(user.id) : '';
  const qrUrl = inviteCode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(inviteCode)}&bgcolor=FFFFFF&color=059669&margin=10`
    : null;

  const [discoverable, setDiscoverable] = useState(user?.isDiscoverable ?? false);
  const [togglingDiscovery, setTogglingDiscovery] = useState(false);
  const [showQR, setShowQR] = useState(false);

  const { startConnectOnboarding } = usePaymentFunctions();
  const [connectingStripe, setConnectingStripe] = useState(false);

  async function handleConnectBank() {
    if (connectingStripe) return;
    setConnectingStripe(true);
    try {
      const { url } = await startConnectOnboarding();
      await WebBrowser.openBrowserAsync(url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not open onboarding. Try again.';
      Alert.alert('Error', message);
    } finally {
      setConnectingStripe(false);
    }
  }

  async function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try { await signOut(); } catch {
            Alert.alert('Error', 'Failed to sign out. Please try again.');
          }
        },
      },
    ]);
  }

  async function toggleDiscoverable(val: boolean) {
    if (!user?.id || !inviteCode) return;
    setDiscoverable(val);
    setTogglingDiscovery(true);
    try {
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id), { isDiscoverable: val });
      await setDoc(
        doc(db, 'inviteCodes', inviteCode),
        { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
        { merge: true },
      );
    } catch (err) {
      console.error('Discovery toggle error:', err);
      setDiscoverable(!val);
      Alert.alert('Error', 'Failed to update. Check your connection and try again.');
    } finally {
      setTogglingDiscovery(false);
    }
  }

  const tierLabel = user?.subscriptionTier?.toUpperCase() ?? 'FREE';

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Profile card — tappable to edit */}
        <TouchableOpacity
          style={[styles.profileCard, SHADOWS.md]}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          onPress={() => router.push('/(tabs)/settings/edit-profile' as any)}
          activeOpacity={0.85}
        >
          <View style={[styles.avatar, { backgroundColor: isCoach ? COLORS.primary : COLORS.secondary }]}>
            <Text style={styles.avatarText}>
              {user?.displayName ? user.displayName.charAt(0).toUpperCase() : '?'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.displayName}>{user?.displayName || 'User'}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            {isCoach && user?.bio ? (
              <Text style={styles.profileBio} numberOfLines={1}>{user.bio}</Text>
            ) : null}
            <View style={styles.badgeRow}>
              <View style={styles.roleBadge}>
                <Ionicons name={isCoach ? 'trophy' : 'barbell'} size={11} color={isCoach ? COLORS.primary : COLORS.secondary} />
                <Text style={[styles.roleText, { color: isCoach ? COLORS.primary : COLORS.secondary }]}>
                  {isCoach ? 'Coach / Trainer' : 'Athlete'}
                </Text>
              </View>
              <View style={styles.tierBadge}>
                <Ionicons name={tierLabel === 'FREE' ? 'star-outline' : 'star'} size={11} color={COLORS.primary} />
                <Text style={styles.tierText}>{tierLabel} plan</Text>
              </View>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} style={{ alignSelf: 'center' }} />
        </TouchableOpacity>

        {/* ── COACH: Discovery & Invite Code ── */}
        {isCoach && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Coach Profile</Text>
            <View style={[styles.sectionCard, SHADOWS.sm]}>
              <View style={styles.switchRow}>
                <View style={styles.switchLeft}>
                  <Ionicons name="compass-outline" size={20} color={COLORS.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Appear in Discover</Text>
                    <Text style={styles.switchSub}>Athletes can find and request you</Text>
                  </View>
                </View>
                <Switch
                  value={discoverable}
                  onValueChange={toggleDiscoverable}
                  trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
                  thumbColor={discoverable ? COLORS.primary : COLORS.textLight}
                  disabled={togglingDiscovery}
                />
              </View>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.menuItem}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onPress={() => router.push('/(tabs)/settings/edit-profile' as any)}
                activeOpacity={0.6}
              >
                <View style={styles.menuItemLeft}>
                  <Ionicons name="create-outline" size={20} color={COLORS.textSecondary} />
                  <View>
                    <Text style={styles.menuItemLabel}>Edit Coach Profile</Text>
                    <Text style={styles.menuItemSub}>Bio, specialties, rate, location</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => Alert.alert('Invite Code', `Your code: ${inviteCode}\n\nShare with athletes when they sign up.`)}
                activeOpacity={0.6}
              >
                <View style={styles.menuItemLeft}>
                  <Ionicons name="key-outline" size={20} color={COLORS.textSecondary} />
                  <View>
                    <Text style={styles.menuItemLabel}>Invite Code</Text>
                    <Text style={styles.inviteCodeValue}>{inviteCode || '—'}</Text>
                  </View>
                </View>
                <Ionicons name="information-circle-outline" size={18} color={COLORS.textLight} />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity style={styles.menuItem} onPress={() => setShowQR((v) => !v)} activeOpacity={0.6}>
                <View style={styles.menuItemLeft}>
                  <Ionicons name="qr-code-outline" size={20} color={COLORS.textSecondary} />
                  <Text style={styles.menuItemLabel}>{showQR ? 'Hide QR Code' : 'Show QR Code'}</Text>
                </View>
                <Ionicons name={showQR ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.textLight} />
              </TouchableOpacity>

              {showQR && qrUrl && (
                <View style={styles.qrContainer}>
                  <Image source={{ uri: qrUrl }} style={styles.qrImage} resizeMode="contain" />
                  <Text style={styles.qrCaption}>Athletes scan this to connect with you instantly</Text>
                  <Text style={styles.qrCode}>{inviteCode}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ── COACH: Payments & Payouts ── */}
        {isCoach && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payments & Payouts</Text>
            <View style={[styles.sectionCard, SHADOWS.sm]}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleConnectBank}
                activeOpacity={0.6}
                disabled={connectingStripe}
              >
                <View style={styles.menuItemLeft}>
                  <Ionicons name="card-outline" size={20} color={COLORS.textSecondary} />
                  <View>
                    <Text style={styles.menuItemLabel}>
                      {user?.stripeOnboardingComplete ? 'Stripe Connected ✓' : 'Connect Bank Account'}
                    </Text>
                    <Text style={styles.menuItemSub}>
                      {user?.stripeOnboardingComplete
                        ? 'Manage your connected Stripe account'
                        : 'Required to receive payments from clients'}
                    </Text>
                  </View>
                </View>
                {connectingStripe ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Account section with My Goal row for athletes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={[styles.sectionCard, SHADOWS.sm]}>
            {!isCoach && (
              <>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => router.push(
                    (user?.calorieGoal
                      ? '/(tabs)/settings/my-goal'
                      : '/(tabs)/settings/goal-setup') as any
                  )}
                  activeOpacity={0.6}
                >
                  <View style={styles.menuItemLeft}>
                    <Ionicons name="trophy-outline" size={20} color={COLORS.secondary} />
                    <View>
                      <Text style={styles.menuItemLabel}>My Goal</Text>
                      <Text style={styles.menuItemSub}>
                        {user?.calorieGoal
                          ? `${user.calorieGoal.toLocaleString()} kcal/day · ${user.goalType === 'lose_weight' ? 'Lose Weight' : user.goalType === 'gain_muscle' ? 'Gain Muscle' : 'Maintain Weight'}`
                          : 'Set up your calorie goal'}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
                </TouchableOpacity>
                <View style={styles.divider} />
              </>
            )}
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/(tabs)/settings/change-password' as any)}
              activeOpacity={0.6}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} />
                <Text style={styles.menuItemLabel}>Change Password</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
            </TouchableOpacity>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/(tabs)/settings/notifications' as any)}
              activeOpacity={0.6}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name="notifications-outline" size={20} color={COLORS.textSecondary} />
                <Text style={styles.menuItemLabel}>Notifications</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        </View>

        <MenuSection title="Subscription" items={[
          { icon: 'card-outline', label: 'Manage Plan', onPress: () => router.push('/(tabs)/settings/manage-plan' as any) },
          { icon: 'receipt-outline', label: 'Billing History', onPress: () => router.push('/(tabs)/settings/billing-history' as any) },
        ]} />

        <MenuSection title="Support" items={[
          { icon: 'help-circle-outline', label: 'Help Center', onPress: () => router.push('/(tabs)/settings/help-center' as any) },
          { icon: 'chatbubble-outline', label: 'Contact Support', onPress: () => router.push('/(tabs)/settings/contact-support' as any) },
          { icon: 'document-text-outline', label: 'Terms of Service', onPress: () => router.push('/(tabs)/settings/terms' as any) },
          { icon: 'shield-checkmark-outline', label: 'Privacy Policy', onPress: () => router.push('/(tabs)/settings/privacy' as any) },
        ]} />

        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut} activeOpacity={0.6}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function MenuSection({ title, items }: {
  title: string;
  items: { icon: IoniconsName; label: string; onPress?: () => void }[];
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={[styles.sectionCard, SHADOWS.sm]}>
        {items.map((item, index) => (
          <TouchableOpacity
            key={item.label}
            style={[styles.menuItem, index < items.length - 1 && styles.divider]}
            onPress={item.onPress}
            activeOpacity={0.6}
          >
            <View style={styles.menuItemLeft}>
              <Ionicons name={item.icon} size={20} color={COLORS.textSecondary} />
              <Text style={styles.menuItemLabel}>{item.label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16 },

  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  profileInfo: { flex: 1 },
  displayName: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  email: { fontSize: 13, color: COLORS.textSecondary, marginTop: 1 },
  profileBio: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3, fontStyle: 'italic' },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  roleBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.background, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  roleText: { fontSize: 11, fontWeight: '700' },
  tierBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.primary + '15', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  tierText: { fontSize: 11, fontWeight: '600', color: COLORS.primary },

  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: COLORS.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginLeft: 4,
  },
  sectionCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },

  switchRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
  },
  switchLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  switchLabel: { fontSize: 15, color: COLORS.text, fontWeight: '500' },
  switchSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },

  menuItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuItemLabel: { fontSize: 15, color: COLORS.text, fontWeight: '500' },
  menuItemSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  inviteCodeValue: { fontSize: 15, color: COLORS.primary, fontWeight: '800', letterSpacing: 1, marginTop: 1 },

  qrContainer: {
    alignItems: 'center', paddingVertical: 20, paddingHorizontal: 24,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  qrImage: { width: 180, height: 180, borderRadius: 12 },
  qrCaption: { fontSize: 13, color: COLORS.textSecondary, marginTop: 12, textAlign: 'center' },
  qrCode: { fontSize: 18, fontWeight: '800', color: COLORS.primary, marginTop: 6, letterSpacing: 2 },

  signOutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: 16, paddingVertical: 16,
    marginTop: 4, marginBottom: 8, ...SHADOWS.sm,
  },
  signOutText: { color: COLORS.error, fontSize: 16, fontWeight: '700' },
});
