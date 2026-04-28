import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function WorkoutLayout() {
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
      <Stack.Screen name="log" options={{ title: 'Log Workout', headerBackTitle: 'Workouts' }} />
      <Stack.Screen name="add" options={{ title: 'Add Workout', headerBackTitle: 'Workouts' }} />
      <Stack.Screen name="health-import" options={{ title: 'Import from Health', headerBackTitle: 'Add Workout' }} />
      <Stack.Screen name="check-in" options={{ title: 'Weekly Check-in', headerBackTitle: 'Home' }} />
    </Stack>
  );
}
