import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/src/hooks/useAuth';
import { getDb } from '@/src/services/firebase';
import {
  scheduleWorkoutReminder,
  cancelWorkoutReminder,
  schedulePhotoReminder,
  cancelPhotoReminder,
} from '@/src/hooks/usePushNotifications';
import { COLORS, SHADOWS } from '@/src/utils/constants';

// ─── Types ────────────────────────────────────────────────────────────────────

type PrefKey =
  | 'new_message'
  | 'appointment'
  | 'request'
  | 'workout_remind'
  | 'photo_remind'
  | 'nutrition'
  | 'weekly_summary'
  | 'marketing';

interface Setting {
  key: PrefKey;
  label: string;
  sub: string;
  defaultValue: boolean;
  athleteOnly?: boolean;
  coachOnly?: boolean;
}

const NOTIFICATION_SETTINGS: Setting[] = [
  { key: 'new_message',    label: 'New Messages',         sub: 'When someone sends you a message',           defaultValue: true },
  { key: 'appointment',    label: 'Appointment Reminders', sub: 'When a session is scheduled or updated',     defaultValue: true },
  { key: 'request',        label: 'Coach Requests',        sub: 'When an athlete requests to work with you',  defaultValue: true,  coachOnly: true },
  { key: 'workout_remind', label: 'Workout Reminders',     sub: 'Daily reminder at 8 AM to log your workout', defaultValue: false, athleteOnly: true },
  { key: 'photo_remind',   label: 'Weekly Photo Reminder', sub: 'Sunday reminder to upload a progress photo',  defaultValue: false, athleteOnly: true },
  { key: 'nutrition',      label: 'Nutrition Reminders',   sub: 'Daily reminder to log your meals',           defaultValue: false, athleteOnly: true },
  { key: 'weekly_summary', label: 'Weekly Summary',        sub: 'A recap of your week every Sunday',          defaultValue: true },
  { key: 'marketing',      label: 'Tips & Updates',        sub: 'Product news and fitness tips',              defaultValue: false },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function NotificationsScreen() {
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  const visibleSettings = NOTIFICATION_SETTINGS.filter((s) => {
    if (s.athleteOnly && isCoach) return false;
    if (s.coachOnly && !isCoach) return false;
    return true;
  });

  const [prefs, setPrefs] = useState<Record<PrefKey, boolean>>(() => {
    const defaults = Object.fromEntries(
      NOTIFICATION_SETTINGS.map((s) => [s.key, s.defaultValue]),
    ) as Record<PrefKey, boolean>;
    return user?.notificationPrefs
      ? { ...defaults, ...(user.notificationPrefs as Record<PrefKey, boolean>) }
      : defaults;
  });

  const [saving, setSaving] = useState<PrefKey | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string | null>(null);

  useEffect(() => {
    Notifications.getPermissionsAsync().then(({ status }) => {
      setPermissionStatus(status);
    });
  }, []);

  async function toggle(key: PrefKey) {
    const newValue = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: newValue }));
    setSaving(key);
    try {
      if (user?.id) {
        const db = getDb();
        await updateDoc(doc(db, 'users', user.id), {
          [`notificationPrefs.${key}`]: newValue,
        });
      }
      if (key === 'workout_remind') {
        if (newValue) await scheduleWorkoutReminder(8, 0);
        else await cancelWorkoutReminder();
      }
      if (key === 'photo_remind') {
        if (newValue) await schedulePhotoReminder();
        else await cancelPhotoReminder();
      }
    } catch (err) {
      console.error('Notification pref save error:', err);
      setPrefs((prev) => ({ ...prev, [key]: !newValue }));
    } finally {
      setSaving(null);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

      {/* Permission banner */}
      {permissionStatus !== null && permissionStatus !== 'granted' && (
        <TouchableOpacity style={styles.permissionBanner} onPress={() => Linking.openSettings()} activeOpacity={0.8}>
          <Ionicons name="warning-outline" size={18} color={COLORS.warning} />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Notifications are disabled</Text>
            <Text style={styles.bannerSub}>Tap to open Settings and enable them</Text>
          </View>
          <Ionicons name="open-outline" size={16} color={COLORS.warning} />
        </TouchableOpacity>
      )}

      {permissionStatus === 'granted' && (
        <View style={styles.permissionActive}>
          <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
          <Text style={styles.activeText}>Push notifications are active</Text>
        </View>
      )}

      <View style={[styles.card, SHADOWS.sm]}>
        {visibleSettings.map((s, i) => {
          const value = prefs[s.key];
          const isSaving = saving === s.key;
          return (
            <View key={s.key} style={[styles.row, i < visibleSettings.length - 1 && styles.divider]}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>{s.label}</Text>
                <Text style={styles.rowSub}>{s.sub}</Text>
              </View>
              {isSaving
                ? <ActivityIndicator size="small" color={COLORS.primary} style={{ marginRight: 4 }} />
                : <Switch
                    value={value}
                    onValueChange={() => toggle(s.key)}
                    trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
                    thumbColor={value ? COLORS.primary : COLORS.textLight}
                  />
              }
            </View>
          );
        })}
      </View>

      <Text style={styles.footer}>
        Preferences sync to your account automatically. Push notifications are
        delivered via Expo's secure push service.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },

  permissionBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.warningLight, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: COLORS.warning + '40',
  },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  bannerSub: { fontSize: 12, color: '#92400E', opacity: 0.8, marginTop: 1 },

  permissionActive: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.successLight, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  activeText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },

  card: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '500', color: COLORS.text },
  rowSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },

  footer: {
    fontSize: 12, color: COLORS.textLight, lineHeight: 17,
    textAlign: 'center', marginTop: 4, paddingHorizontal: 8,
  },
});
