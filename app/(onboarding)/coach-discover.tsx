// app/(onboarding)/coach-discover.tsx
import React, { useRef, useState } from 'react';
import {
  View, Text, Switch, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, setDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { generateInviteCode } from '@/src/utils/coachData';
import { useOnboarding, ProgressDots } from './_layout';

export default function CoachDiscoverScreen() {
  const router = useRouter();
  const { user, patchUser } = useAuth();
  const { data } = useOnboarding();

  const inviteCode = user?.id ? generateInviteCode(user.id) : '';

  const [isDiscoverable, setIsDiscoverable] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function handleToggle(value: boolean) {
    setIsDiscoverable(value);
    if (value && user?.id && inviteCode) {
      try {
        const db = getDb();
        await setDoc(
          doc(db, 'inviteCodes', inviteCode),
          { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
          { merge: true },
        );
      } catch (err) {
        console.error('Invite code write error:', err);
        // Non-fatal — will be written again on final save
      }
    }
  }

  async function handleSave() {
    if (!user?.id || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const db = getDb();

      await setDoc(
        doc(db, 'users', user.id),
        {
          bio: data.bio ?? '',
          specialties: data.specialties ?? [],
          hourlyRate: data.hourlyRate ?? null,
          isDiscoverable,
          onboardingComplete: true,
        },
        { merge: true },
      );

      if (inviteCode) {
        await setDoc(
          doc(db, 'inviteCodes', inviteCode),
          { coachId: user.id, coachName: user.displayName, createdAt: new Date() },
          { merge: true },
        );
      }

      patchUser({ onboardingComplete: true });
      router.replace('/(tabs)');
    } catch (err) {
      console.error('Coach discover save error:', err);
      Alert.alert('Error', 'Failed to save your profile. Check your connection and try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <LinearGradient colors={['#059669', '#0d9488']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.emoji}>🌍</Text>
          <Text style={styles.title}>Get Discovered</Text>
          <Text style={styles.subtitle}>
            Let athletes searching for coaches find your profile.
          </Text>

          <View style={styles.toggleCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Appear in Discover</Text>
              <Text style={styles.toggleDesc}>
                Athletes searching for coaches will be able to find your profile and send you a connection request.
              </Text>
            </View>
            <Switch
              value={isDiscoverable}
              onValueChange={handleToggle}
              trackColor={{ false: 'rgba(255,255,255,0.2)', true: 'rgba(255,255,255,0.6)' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>Your Invite Code</Text>
            <Text style={styles.codeValue}>{inviteCode || '—'}</Text>
            <Text style={styles.codeHint}>
              Share this code directly with athletes. They enter it on their final onboarding screen.
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={3} current={2} style={styles.dots} />
          <TouchableOpacity
            style={[styles.btn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color="#059669" />
              : <Text style={styles.btnText}>Save & Start Coaching →</Text>
            }
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  toggleCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16,
    padding: 20, marginBottom: 16,
  },
  toggleLabel: { fontSize: 17, fontWeight: '700', color: '#fff', marginBottom: 4 },
  toggleDesc: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 19 },

  codeCard: {
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16,
    padding: 20, alignItems: 'center',
  },
  codeLabel: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  codeValue: { fontSize: 28, fontWeight: '900', color: '#fff', letterSpacing: 3, marginBottom: 10 },
  codeHint: { fontSize: 13, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 19 },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
