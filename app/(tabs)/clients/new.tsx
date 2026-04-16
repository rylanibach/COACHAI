import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useClients } from '@/src/hooks/useClients';
import { COLORS, SHADOWS } from '@/src/utils/constants';

export default function NewClientScreen() {
  const router = useRouter();
  const { addClient } = useClients();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [coachingType, setCoachingType] = useState('');
  const [goals, setGoals] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter the client\'s name.');
      return;
    }

    setSaving(true);
    try {
      await addClient({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        photo: null,
        goals: goals.trim(),
        tags: [],
        coachingType: coachingType.trim(),
        status: 'active',
        startDate: new Date(),
        notes: '',
      });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to add client. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionTitle}>Client Details</Text>

        <View style={styles.formCard}>
          <Text style={styles.label}>Name *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Full name"
            placeholderTextColor={COLORS.textLight}
            autoCapitalize="words"
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="email@example.com"
            placeholderTextColor={COLORS.textLight}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            placeholderTextColor={COLORS.textLight}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Coaching Type</Text>
          <TextInput
            style={styles.input}
            value={coachingType}
            onChangeText={setCoachingType}
            placeholder="e.g. Executive, Life, Career"
            placeholderTextColor={COLORS.textLight}
          />

          <Text style={styles.label}>Goals</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={goals}
            onChangeText={setGoals}
            placeholder="What does this client want to achieve?"
            placeholderTextColor={COLORS.textLight}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Add Client'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 0,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  multiline: {
    height: 100,
    paddingTop: 14,
  },
  saveButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
    ...SHADOWS.md,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
