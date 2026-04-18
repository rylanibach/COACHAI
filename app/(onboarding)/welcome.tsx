// app/(onboarding)/welcome.tsx
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/src/hooks/useAuth';
import { ProgressDots } from './_layout';

export default function WelcomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  // Use first name only for the greeting
  const firstName = user?.displayName?.split(' ')[0] ?? 'there';

  const totalDots = isCoach ? 3 : 6;

  return (
    <LinearGradient colors={['#059669', '#0EA5E9']} style={styles.gradient}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <Text style={styles.emoji}>👋</Text>
          <Text style={styles.title}>Hey, {firstName}!</Text>
          <Text style={styles.subtitle}>
            {isCoach
              ? "Let's set up your coaching profile so athletes can find and connect with you."
              : "Let's build your personalized fitness plan. It only takes 2 minutes."}
          </Text>
        </View>

        <View style={styles.footer}>
          <ProgressDots total={totalDots} current={0} style={styles.dots} />
          <TouchableOpacity
            style={styles.btn}
            onPress={() =>
              router.push(
                isCoach
                  ? '/(onboarding)/coach-profile' as any
                  : '/(onboarding)/athlete-stats' as any
              )
            }
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>
              {isCoach ? 'Set Up Profile →' : "Let's go →"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 32 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emoji: { fontSize: 64, marginBottom: 24 },
  title: {
    fontSize: 34, fontWeight: '800', color: '#fff',
    textAlign: 'center', marginBottom: 16, letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 17, color: 'rgba(255,255,255,0.85)',
    textAlign: 'center', lineHeight: 26,
  },
  footer: { paddingBottom: 48 },
  dots: { marginBottom: 24 },
  btn: {
    backgroundColor: '#fff', borderRadius: 16,
    paddingVertical: 18, alignItems: 'center',
  },
  btnText: { color: '#059669', fontSize: 18, fontWeight: '800' },
});
