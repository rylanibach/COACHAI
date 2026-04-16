import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function AIToolsLayout() {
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
      <Stack.Screen name="notes" options={{ title: 'Session Notes', headerBackTitle: 'AI Tools' }} />
      <Stack.Screen name="follow-up" options={{ title: 'Follow-Up Email', headerBackTitle: 'AI Tools' }} />
      <Stack.Screen name="insights" options={{ title: 'Client Insights', headerBackTitle: 'AI Tools' }} />
      <Stack.Screen name="content" options={{ title: 'Content Generator', headerBackTitle: 'AI Tools' }} />
    </Stack>
  );
}
