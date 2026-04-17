import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { useState } from 'react';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function generateCode(uid: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'FC-';
  for (let i = 0; i < 6; i++) {
    const idx = (uid.charCodeAt(i % uid.length) + i * 7) % chars.length;
    code += chars[idx];
  }
  return code;
}

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const isCoach = user?.role === 'coach';
  const [discoverable, setDiscoverable] = useState(user?.isDiscoverable ?? false);
  const [inviteCode] = useState(() => user?.id ? generateCode(user.id) : '');
  const [togglingDiscovery, setTogglingDiscovery] = useState(false);

  async function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch {
            Alert.alert('Error', 'Failed to sign out. Please try again.');
          }
        },
      },
    ]);
  }

  async function toggleDiscoverable(val: boolean) {
    if (!user?.id) return;
    setDiscoverable(val);
    setTogglingDiscovery(true);
    try {
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id), { isDiscoverable: val });
      if (val) {
        // Ensure invite code is saved
        await setDoc(
          doc(db, 'inviteCodes', inviteCode),
          { coachId: user.id, createdAt: new Date() },
          { merge: true }
        );
      }
    } catch {
      setDiscoverable(!val); // revert on error
      Alert.alert('Error', 'Failed to update discovery settings.');
    } finally {
      setTogglingDiscovery(false);
    }
  }

  function copyInviteCode() {
    Alert.alert('Invite Code', `Your code is: ${inviteCode}\n\nShare this with athletes so they can connect to you when signing up.`);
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
                {isCoach ? 'Coach' : 'Athlete'}
              </Text>
            </View>
            <View style={styles.tierBadge}>
              <Ionicons name={tierLabel === 'FREE' ? 'star-outline' : 'star'} size={12} color={COLORS.primary} />
              <Text style={styles.tierText}>{tierLabel} plan</Text>
            </View>
          </View>
        </View>

        {/* Coach-only: Discovery & Invite Code */}
        {isCoach && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Coach Profile</Text>
            <View style={[styles.sectionCard, SHADOWS.sm]}>

              {/* Discoverable toggle */}
              <View style={styles.switchRow}>
                <View style={styles.switchLeft}>
                  <Ionicons name="search" size={20} color={COLORS.textSecondary} />
                  <View>
                    <Text style={styles.switchLabel}>Appear in Discovery</Text>
                    <Text style={styles.switchSub}>Athletes can find and contact you</Text>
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

              <View style={styles.menuItemBorder} />

              {/* Invite code */}
              <TouchableOpacity style={styles.menuItem} onPress={copyInviteCode} activeOpacity={0.6}>
                <View style={styles.menuItemLeft}>
                  <Ionicons name="qr-code-outline" size={20} color={COLORS.textSecondary} />
                  <View>
                    <Text style={styles.menuItemLabel}>Invite Code</Text>
                    <Text style={styles.inviteCodeValue}>{inviteCode}</Text>
                  </View>
                </View>
                <Ionicons name="copy-outline" size={18} color={COLORS.textLight} />
              </TouchableOpacity>

            </View>
          </View>
        )}

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={[styles.sectionCard, SHADOWS.sm]}>
            {[
              { icon: 'person-outline' as IoniconsName, label: 'Edit Profile' },
              { icon: 'lock-closed-outline' as IoniconsName, label: 'Change Password' },
              { icon: 'notifications-outline' as IoniconsName, label: 'Notifications' },
            ].map((item, index, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[styles.menuItem, index < arr.length - 1 && styles.menuItemBorder]}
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

        {/* Subscription */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscription</Text>
          <View style={[styles.sectionCard, SHADOWS.sm]}>
            {[
              { icon: 'card-outline' as IoniconsName, label: 'Manage Plan' },
              { icon: 'receipt-outline' as IoniconsName, label: 'Billing History' },
            ].map((item, index, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[styles.menuItem, index < arr.length - 1 && styles.menuItemBorder]}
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

        {/* Support */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>
          <View style={[styles.sectionCard, SHADOWS.sm]}>
            {[
              { icon: 'help-circle-outline' as IoniconsName, label: 'Help Center' },
              { icon: 'chatbubble-outline' as IoniconsName, label: 'Contact Support' },
              { icon: 'document-text-outline' as IoniconsName, label: 'Terms of Service' },
              { icon: 'shield-checkmark-outline' as IoniconsName, label: 'Privacy Policy' },
            ].map((item, index, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[styles.menuItem, index < arr.length - 1 && styles.menuItemBorder]}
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

        {/* Sign Out */}
        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
          activeOpacity={0.6}
        >
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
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
    backgroundColor: COLORS.primary,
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
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
  },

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
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuItemLabel: { fontSize: 15, color: COLORS.text, fontWeight: '500' },
  inviteCodeValue: { fontSize: 13, color: COLORS.primary, fontWeight: '700', marginTop: 1 },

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
