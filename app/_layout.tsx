// app/_layout.tsx
import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { AuthProvider, useAuth } from '@/src/hooks/useAuth';
import { usePushNotifications } from '@/src/hooks/usePushNotifications';
import { initializeStripe } from '@/src/services/stripe';
import { COLORS } from '@/src/utils/constants';

function RootLayoutInner() {
  const { user, loading } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();

  usePushNotifications(user?.id);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboardingGroup = segments[0] === '(onboarding)';

    if (!user) {
      if (!inAuthGroup) router.replace('/(auth)/sign-in');
    } else if (!user.onboardingComplete) {
      if (!inOnboardingGroup) router.replace('/(onboarding)/welcome');
    } else {
      if (inAuthGroup || inOnboardingGroup) router.replace('/(tabs)');
    }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashLogo}>FitCoach</Text>
        <ActivityIndicator size="large" color="#fff" style={{ marginTop: 32 }} />
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  initializeStripe();

  return (
    <AuthProvider>
      <RootLayoutInner />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
  },
  splashLogo: {
    fontSize: 48,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
  },
});
