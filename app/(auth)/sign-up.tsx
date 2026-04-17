import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { UserRole } from '@/src/models';

type RoleOption = { role: UserRole; label: string; subtitle: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string };

const ROLES: RoleOption[] = [
  {
    role: 'coach',
    label: 'Coach / Trainer',
    subtitle: 'Manage clients, track sessions, use AI tools',
    icon: 'trophy',
    color: COLORS.primary,
  },
  {
    role: 'athlete',
    label: 'Athlete / Client',
    subtitle: 'Track workouts, log nutrition, connect with a coach',
    icon: 'barbell',
    color: COLORS.secondary,
  },
];

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const insets = useSafeAreaInsets();
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSignUp() {
    if (!selectedRole) {
      Alert.alert('Choose your role', 'Please select whether you are a Coach or Athlete.');
      return;
    }
    if (!displayName.trim() || !email.trim() || !password) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    try {
      setSubmitting(true);
      await signUp(email.trim(), password, displayName.trim(), selectedRole, inviteCode.trim() || undefined);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Sign-up failed. Please try again.';
      Alert.alert('Sign-up failed', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 32 }]}>
          <Text style={styles.appName}>FitCoach</Text>
          <Text style={styles.headerTagline}>Train smarter. Grow faster.</Text>
        </View>

        {/* Form card */}
        <View style={styles.card}>
          <Text style={styles.formTitle}>Create account</Text>
          <Text style={styles.formSubtitle}>Who are you joining as?</Text>

          {/* Role selector */}
          <View style={styles.roleRow}>
            {ROLES.map((r) => {
              const active = selectedRole === r.role;
              return (
                <TouchableOpacity
                  key={r.role}
                  style={[styles.roleCard, active && { borderColor: r.color, borderWidth: 2, backgroundColor: r.color + '08' }]}
                  onPress={() => setSelectedRole(r.role)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.roleIconCircle, { backgroundColor: r.color + '18' }]}>
                    <Ionicons name={r.icon} size={22} color={r.color} />
                  </View>
                  <Text style={[styles.roleLabel, active && { color: r.color }]}>{r.label}</Text>
                  <Text style={styles.roleSubtitle}>{r.subtitle}</Text>
                  {active && (
                    <View style={[styles.checkCircle, { backgroundColor: r.color }]}>
                      <Ionicons name="checkmark" size={12} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Fields */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Full name</Text>
            <TextInput
              style={styles.input}
              placeholder="Jane Smith"
              placeholderTextColor={COLORS.textLight}
              value={displayName}
              onChangeText={setDisplayName}
              autoCapitalize="words"
              textContentType="name"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.textLight}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="At least 6 characters"
              placeholderTextColor={COLORS.textLight}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="newPassword"
            />
          </View>

          {selectedRole === 'athlete' && (
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>
                Coach invite code{' '}
                <Text style={styles.optional}>(optional)</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. COACH-XK9P"
                placeholderTextColor={COLORS.textLight}
                value={inviteCode}
                onChangeText={setInviteCode}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <Text style={styles.inputHint}>
                Don't have one? You can find a coach after signing up.
              </Text>
            </View>
          )}

          <Pressable
            style={[styles.button, (!selectedRole || submitting) && styles.buttonDisabled]}
            onPress={handleSignUp}
            disabled={!selectedRole || submitting}
          >
            {submitting
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.buttonText}>Create Account</Text>
            }
          </Pressable>

          <Link href="/(auth)/sign-in" asChild>
            <Pressable style={styles.linkContainer}>
              <Text style={styles.linkText}>
                Already have an account?{' '}
                <Text style={styles.linkAccent}>Sign in</Text>
              </Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primary },
  scrollContent: { flexGrow: 1 },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingBottom: 36,
    alignItems: 'center',
  },
  appName: {
    fontSize: 40,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
    marginBottom: 6,
  },
  headerTagline: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '500',
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 48,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 20,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  roleCard: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    position: 'relative',
  },
  roleIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  roleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  roleSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  checkCircle: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: { marginBottom: 16 },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  optional: {
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  input: {
    height: 52,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: COLORS.text,
  },
  inputHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
  button: {
    height: 54,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
    ...SHADOWS.md,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  linkContainer: { alignItems: 'center', paddingVertical: 8 },
  linkText: { fontSize: 15, color: COLORS.textSecondary },
  linkAccent: { color: COLORS.primary, fontWeight: '700' },
});
