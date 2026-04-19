import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { withLayoutContext } from 'expo-router';
import { useAuth } from '@/src/hooks/useAuth';
import { COLORS } from '@/src/utils/constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const { Navigator } = createMaterialTopTabNavigator();
const MaterialTopTabs = withLayoutContext(Navigator);

export default function PaymentsLayout() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isCoach = user?.role === 'coach';

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payments</Text>
        {isCoach && (
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/payments/new-invoice' as never)}
            style={styles.newBtn}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.newBtnText}>Invoice</Text>
          </TouchableOpacity>
        )}
      </View>

      <MaterialTopTabs
        screenOptions={{
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textLight,
          tabBarIndicatorStyle: { backgroundColor: COLORS.primary, height: 2 },
          tabBarStyle: { backgroundColor: COLORS.surface, elevation: 0, shadowOpacity: 0 },
          tabBarLabelStyle: { fontSize: 13, fontWeight: '700', textTransform: 'none' },
        }}
      >
        <MaterialTopTabs.Screen name="invoices" options={{ title: 'Invoices' }} />
        {isCoach && (
          <MaterialTopTabs.Screen name="payouts" options={{ title: 'Payouts' }} />
        )}
        <MaterialTopTabs.Screen name="history" options={{ title: 'History' }} />
      </MaterialTopTabs>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  newBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
