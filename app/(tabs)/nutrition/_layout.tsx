import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function NutritionLayout() {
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
      <Stack.Screen name="log" options={{ title: 'Log Meal', headerBackTitle: 'Nutrition' }} />
      <Stack.Screen name="food-search" options={{ headerShown: false }} />
    </Stack>
  );
}
