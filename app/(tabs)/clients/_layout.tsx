import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function ClientsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.background },
        headerTintColor: COLORS.primary,
        headerTitleStyle: { fontWeight: '600', color: COLORS.text },
        headerBackTitle: 'Back',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="new" options={{ title: 'New Client', headerBackTitle: 'Clients' }} />
      <Stack.Screen name="[id]" options={{ title: 'Client Detail', headerBackTitle: 'Clients' }} />
      <Stack.Screen name="[id]/new-session" options={{ title: 'New Session', headerBackTitle: 'Back' }} />
    </Stack>
  );
}
