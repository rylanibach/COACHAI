import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function DiscoverLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.surface },
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
        headerTintColor: COLORS.primary,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[coachId]" options={{ title: 'Coach Profile', headerBackTitle: 'Discover' }} />
    </Stack>
  );
}
