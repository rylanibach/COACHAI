// app/(onboarding)/athlete-coach.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { ProgressDots } from './_layout';

interface CoachPreview {
  coachId: string;
  coachName: string;
}

export default function AthleteCoachScreen() {
  const router = useRouter();
  const { user, patchUser } = useAuth();

  const [code, setCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [coach, setCoach] = useState<CoachPreview | null>(null);
  const [codeError, setCodeError] = useState('');
  const [saving, setSaving] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    setCoach(null);
    setCodeError('');
    if (code.length < 8) {
      setValidating(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    setValidating(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const db = getDb();
        const snap = await getDoc(doc(db, 'inviteCodes', code));
        if (snap.exists()) {
          const { coachId, coachName } = snap.data();
          setCoach({ coachId, coachName: coachName || 'Your Coach' });
          setCodeError('');
        } else {
          setCoach(null);
          setCodeError('Code not found. Check and try again.');
        }
      } catch {
        setCodeError('Could not look up code. Check your connection.');
      } finally {
        setValidating(false);
      }
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [code]);

  async function finishOnboarding(coachId?: string) {
    if (!user?.id || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const db = getDb();
      const update: Record<string, unknown> = { onboardingComplete: true };
      if (coachId) update.coachId = coachId;
      await updateDoc(doc(db, 'users', user.id), update);
      patchUser({ onboardingComplete: true, ...(coachId ? { coachId } : {}) });
      router.replace('/(tabs)');
    } catch (err) {
      console.error('Onboarding complete error:', err);
      Alert.alert('Error', 'Failed to finish setup. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <LinearGradient colors={['#1e293b', '#334155']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>🤝</Text>
          <Text style={styles.title}>Connect with a Coach</Text>
          <Text style={styles.subtitle}>
            Have an invite code? Enter it below, or find a coach in Discover.
          </Text>

          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase())}
              placeholder="e.g. FCAB3X7Z"
              placeholderTextColor="rgba(255,255,255,0.35)"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
            />
            {validating && (
              <ActivityIndicator
                size="small"
                color="rgba(255,255,255,0.6)"
                style={styles.inputSpinner}
              />
            )}
          </View>

          {!!codeError && <Text style={styles.errorText}>{codeError}</Text>}

          {coach && (
            <View style={styles.coachCard}>
              <View style={styles.coachAvatar}>
                <Text style={{ fontSize: 22 }}>👤</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.coachName}>{coach.coachName}</Text>
                <Text style={styles.coachSub}>Ready to connect</Text>
              </View>
            </View>
          )}

          <TouchableOpacity
            style={styles.discoverCard}
            onPress={() => finishOnboarding()}
            disabled={saving}
            activeOpacity={0.75}
          >
            <View style={styles.coachAvatar}>
              <Text style={{ fontSize: 22 }}>🔍</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.coachName}>Browse Discover →</Text>
              <Text style={styles.coachSub}>Find certified coaches near you</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          <ProgressDots total={6} current={5} style={styles.dots} />

          {coach && (
            <TouchableOpacity
              style={[styles.btn, saving && styles.btnDisabled]}
              onPress={() => finishOnboarding(coach.coachId)}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving
                ? <ActivityIndicator color="#1e293b" />
                : <Text style={styles.btnText}>Connect with {coach.coachName} →</Text>
              }
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => finishOnboarding()}
            disabled={saving}
            activeOpacity={0.6}
          >
            <Text style={styles.skipText}>Skip — I'll do this later</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const INPUT_BG = 'rgba(255,255,255,0.10)';

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingTop: 40, paddingBottom: 16 },

  emoji: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: 28, lineHeight: 22 },

  inputWrapper: { position: 'relative', marginBottom: 8 },
  input: {
    backgroundColor: INPUT_BG, borderRadius: 14,
    paddingHorizontal: 18, paddingVertical: 16,
    fontSize: 20, color: '#fff', fontWeight: '700', letterSpacing: 2,
    textAlign: 'center',
  },
  inputSpinner: { position: 'absolute', right: 16, top: 16 },
  errorText: { color: '#FCA5A5', fontSize: 13, textAlign: 'center', marginBottom: 12, fontWeight: '500' },

  coachCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14,
    padding: 16, marginTop: 12, marginBottom: 4,
  },
  discoverCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: INPUT_BG, borderRadius: 14,
    padding: 16, marginTop: 12,
  },
  coachAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  coachName: { fontSize: 15, fontWeight: '700', color: '#fff', marginBottom: 2 },
  coachSub: { fontSize: 13, color: 'rgba(255,255,255,0.55)' },

  footer: { paddingBottom: 40 },
  dots: { marginBottom: 20 },
  btn: {
    backgroundColor: '#fff', borderRadius: 16,
    paddingVertical: 18, alignItems: 'center', marginBottom: 14,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#1e293b', fontSize: 17, fontWeight: '800' },
  skipBtn: { alignItems: 'center', paddingVertical: 8 },
  skipText: { color: 'rgba(255,255,255,0.55)', fontSize: 14, fontWeight: '600' },
});
