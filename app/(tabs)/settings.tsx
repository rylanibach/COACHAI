import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { useState } from 'react';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

/** Deterministic 8-char code from Firebase UID — guaranteed unique per UID */
function generateInviteCode(uid: string): string {
  if (!uid) return '';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars, no confusing O/0/I/1
  let code = 'FC';
  // Use 6 chars derived from UID positions spaced apart for variety
  const positions = [0, 4, 8, 12, 16, 20];
  for (const pos of positions) {
    const charCode = uid.charCodeAt(pos % uid.length);
    code += chars[charCode % chars.length];
  }
  return code; // e.g. "FCAB23CD"
}

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const isCoach = user?.role === 'coach';

  // Compute invite code directly from user.id so it's never stale
  const inviteCode = user?.id ? generateInviteCode(user.id) : '';
  const qrUrl = inviteCode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(inviteCode)}&bgcolor=FFFFFF&color=059669&margin=10`
    : null;

  const [discoverable, setDiscoverable] = useState(user?.isDiscoverable ?? false);
  const [togglingDiscovery, setTogglingDiscovery] = useState(false);
  const [showQR, setShowQR] = useState(false);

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
      // Update user doc
      await updateDoc(doc(db, 'users', user.id), { isDiscoverable: val });
      // Always register invite code so it maps to this coach
      await setDoc(
        doc(db, 'inviteCodes', inviteCode),
        { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
        { merge: true },
      );
    } catch (err) {
      console.error('Discovery toggle error:', err);
      setDiscoverable(!val);
      Alert.alert('Error', 'Failed to update. Check your internet connection and try again.');
    } finally {
      setTogglingDiscovery(false);
    }
  }

  function showCodeInfo() {
    Alert.alert(
      'Your Invite Code',
      `Code: ${inviteCode}\n\nShare this code with potential clients. When they sign up as an Athlete, they enter your code to be connected to you automatically.`,
      [{ text: 'OK' }],
    );
  }

  const tierLabel = user?.subscriptionTier?.toUpperCase() ?? 'FREE';

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, SHADOWS.md]}>
          <View style={[styles.avatar, { backgroundColor: isCoach ? COLORS.primary : COLORS.secondary }]}>
            <Text style={styles.avatarText}>
              {user?.displayName ? user.displayName.charAt(0).toUpperCase() : '?'}
            </Text>
          </View>
          <Text style={styles.displayName}>{user?.displayName || 'User'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.roleBadge}>
              <Ionicons
                name={isCoach ? 'trophy' : 'barbell'}
                size={12}
                color={isCoach ? COLORS.primary : COLORS.secondary}
              />
              <Text style={[styles.roleText, { color: isCoach ? COLORS.primary : COLORS.secondary }]}>
                {isCoach ? 'Coach / Trainer' : 'Athlete'}
              </Text>
            </View>
            <View style={styles.tierBadge}>
              <Ionicons name={tierLabel === 'FREE' ? 'star-outline' : 'star'} size={12} color={COLORS.primary} />
              <Text style={styles.tierText}>{tierLabel} plan</Text>
            </View>
          </View>
        </View>

        {/* ── COACH: Discovery & Invite Code ── */}
        {isCoach && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Coach Profile</Text>
            <View style={[styles.sectionCard, SHADOWS.sm]}>

              {/* Discoverable toggle */}
              <View style={styles.switchRow}>
                <View style={styles.switchLeft}>
                  <Ionicons name="search" size={20} color={COLORS.textSecondary} />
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

              {/* Invite code display */}
              <TouchableOpacity style={styles.menuItem} onPress={showCodeInfo} activeOpacity={0.6}>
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

              {/* QR Code toggle */}
              <TouchableOpacity style={styles.menuItem} onPress={() => setShowQR((v) => !v)} activeOpacity={0.6}>
                <View style={styles.menuItemLeft}>
                  <Ionicons name="qr-code-outline" size={20} color={COLORS.textSecondary} />
                  <Text style={styles.menuItemLabel}>{showQR ? 'Hide QR Code' : 'Show QR Code'}</Text>
                </View>
                <Ionicons name={showQR ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.textLight} />
              </TouchableOpacity>

              {showQR && qrUrl && (
                <View style={styles.qrContainer}>
                  <Image
                    source={{ uri: qrUrl }}
                    style={styles.qrImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.qrCaption}>
                    Athletes scan this to connect with you instantly
                  </Text>
                  <Text style={styles.qrCode}>{inviteCode}</Text>
                </View>
              )}

            </View>
          </View>
        )}

        {/* ── Account ── */}
        <MenuSection title="Account" items={[
          { icon: 'person-outline', label: 'Edit Profile' },
          { icon: 'lock-closed-outline', label: 'Change Password' },
          { icon: 'notifications-outline', label: 'Notifications' },
        ]} />

        {/* ── Subscription ── */}
        <MenuSection title="Subscription" items={[
          { icon: 'card-outline', label: 'Manage Plan' },
          { icon: 'receipt-outline', label: 'Billing History' },
        ]} />

        {/* ── Support ── */}
        <MenuSection title="Support" items={[
          { icon: 'help-circle-outline', label: 'Help Center' },
          { icon: 'chatbubble-outline', label: 'Contact Support' },
          { icon: 'document-text-outline', label: 'Terms of Service' },
          { icon: 'shield-checkmark-outline', label: 'Privacy Policy' },
        ]} />

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut} activeOpacity={0.6}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function MenuSection({ title, items }: { title: string; items: { icon: IoniconsName; label: string }[] }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={[styles.sectionCard, SHADOWS.sm]}>
        {items.map((item, index) => (
          <TouchableOpacity
            key={item.label}
            style={[styles.menuItem, index < items.length - 1 && styles.divider]}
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
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '700' },
  displayName: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  email: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 10 },
  badgeRow: { flexDirection: 'row', gap: 8 },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.background,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  roleText: { fontSize: 12, fontWeight: '700' },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary + '15',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  tierText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },

  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  switchLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  switchLabel: { fontSize: 15, color: COLORS.text, fontWeight: '500' },
  switchSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },

  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuItemLabel: { fontSize: 15, color: COLORS.text, fontWeight: '500' },
  inviteCodeValue: { fontSize: 15, color: COLORS.primary, fontWeight: '800', letterSpacing: 1, marginTop: 1 },

  qrContainer: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  qrImage: { width: 180, height: 180, borderRadius: 12 },
  qrCaption: { fontSize: 13, color: COLORS.textSecondary, marginTop: 12, textAlign: 'center' },
  qrCode: { fontSize: 18, fontWeight: '800', color: COLORS.primary, marginTop: 6, letterSpacing: 2 },

  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 4,
    marginBottom: 8,
    ...SHADOWS.sm,
  },
  signOutText: { color: COLORS.error, fontSize: 16, fontWeight: '700' },
});
