import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { getFirebaseAuth } from '@/src/services/firebase';
import { COLORS, SHADOWS } from '@/src/utils/constants';

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleChange() {
    if (!current || !next || !confirm) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (next.length < 6) {
      Alert.alert('Too short', 'Password must be at least 6 characters.');
      return;
    }
    if (next !== confirm) {
      Alert.alert('Mismatch', 'New passwords do not match.');
      return;
    }
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user?.email) return;
    setSaving(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, current);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, next);
      Alert.alert('Done', 'Your password has been updated.');
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message ?? 'Failed to update password.';
      Alert.alert('Error', msg.includes('wrong-password') ? 'Current password is incorrect.' : msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.sm]}>
          <Field label="Current Password">
            <TextInput style={styles.input} value={current} onChangeText={setCurrent}
              secureTextEntry placeholder="Enter current password"
              placeholderTextColor={COLORS.textLight} />
          </Field>
          <Field label="New Password">
            <TextInput style={styles.input} value={next} onChangeText={setNext}
              secureTextEntry placeholder="At least 6 characters"
              placeholderTextColor={COLORS.textLight} />
          </Field>
          <Field label="Confirm New Password">
            <TextInput style={styles.input} value={confirm} onChangeText={setConfirm}
              secureTextEntry placeholder="Repeat new password"
              placeholderTextColor={COLORS.textLight} />
          </Field>
        </View>

        <TouchableOpacity style={[styles.btn, saving && styles.btnDisabled]} onPress={handleChange} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <>
            <Ionicons name="lock-closed" size={18} color="#fff" />
            <Text style={styles.btnText}>Update Password</Text>
          </>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 4 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  input: {
    height: 48, backgroundColor: COLORS.background, borderRadius: 10,
    paddingHorizontal: 14, fontSize: 15, color: COLORS.text,
    borderWidth: 1, borderColor: COLORS.border,
  },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16,
    marginTop: 8, ...SHADOWS.md,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
