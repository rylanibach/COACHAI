import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import { useAuth } from '@/src/hooks/useAuth';

export default function TabLayout() {
  const { user } = useAuth();
  const isAthlete = user?.role === 'athlete';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textLight,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopWidth: 0,
          ...Platform.select({
            ios: {
              shadowColor: COLORS.shadow,
              shadowOffset: { width: 0, height: -2 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
            },
            android: { elevation: 8 },
          }),
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
        headerStyle: {
          backgroundColor: COLORS.surface,
          ...Platform.select({
            ios: { shadowColor: 'transparent' },
            android: { elevation: 0 },
          }),
        },
        headerTitleStyle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
        headerTintColor: COLORS.primary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={focused ? 26 : 22} color={color} />
          ),
        }}
      />

      {/* Hide client management tabs for athletes */}
      <Tabs.Screen
        name="clients"
        options={{
          title: isAthlete ? 'Progress' : 'Clients',
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={isAthlete ? (focused ? 'fitness' : 'fitness-outline') : (focused ? 'people' : 'people-outline')}
              size={focused ? 26 : 22}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="calendar"
        options={{
          title: isAthlete ? 'Schedule' : 'Calendar',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={focused ? 26 : 22} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="ai-tools"
        options={{
          title: isAthlete ? 'Nutrition' : 'AI Tools',
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={isAthlete ? (focused ? 'nutrition' : 'nutrition-outline') : (focused ? 'sparkles' : 'sparkles-outline')}
              size={focused ? 26 : 22}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'chatbubbles' : 'chatbubbles-outline'} size={focused ? 26 : 22} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'settings' : 'settings-outline'} size={focused ? 26 : 22} color={color} />
          ),
        }}
      />

      {/* Hidden routes — accessed via router.push from within the app */}
      <Tabs.Screen name="athlete-home" options={{ href: null }} />
      <Tabs.Screen name="workout" options={{ href: null }} />
      <Tabs.Screen name="nutrition" options={{ href: null }} />
      <Tabs.Screen name="discover" options={{ href: null }} />
    </Tabs>
  );
}
