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
      <Stack.Screen name="programs/index" options={{ title: 'Programs', headerBackTitle: 'Clients' }} />
      <Stack.Screen name="programs/new" options={{ title: 'New Program', headerBackTitle: 'Programs' }} />
      <Stack.Screen name="programs/[id]" options={{ title: 'Program', headerBackTitle: 'Programs' }} />
      <Stack.Screen name="programs/[id]/day" options={{ title: 'Edit Day', headerBackTitle: 'Program' }} />
      <Stack.Screen name="check-in-detail" options={{ title: 'Check-in', headerBackTitle: 'Client' }} />
    </Stack>
  );
}
