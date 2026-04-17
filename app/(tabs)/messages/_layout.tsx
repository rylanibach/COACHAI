import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function MessagesLayout() {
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
      <Stack.Screen
        name="[conversationId]"
        options={{ title: 'Message', headerBackTitle: 'Messages' }}
      />
    </Stack>
  );
}
