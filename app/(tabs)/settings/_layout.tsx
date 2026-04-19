import { Stack } from 'expo-router';
import { COLORS } from '@/src/utils/constants';

export default function SettingsLayout() {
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
      <Stack.Screen name="edit-profile" options={{ title: 'Edit Profile', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="change-password" options={{ title: 'Change Password', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="manage-plan" options={{ title: 'Manage Plan', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="billing-history" options={{ title: 'Billing History', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="help-center" options={{ title: 'Help Center', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="contact-support" options={{ title: 'Contact Support', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="terms" options={{ title: 'Terms of Service', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy Policy', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="goal-setup" options={{ title: 'Goal Setup', headerBackTitle: 'Settings' }} />
      <Stack.Screen name="my-goal" options={{ title: 'My Goal', headerBackTitle: 'Settings' }} />
    </Stack>
  );
}
