import React, { useState } from 'react';
import { View, Text, Switch, StyleSheet, ScrollView } from 'react-native';
import { COLORS, SHADOWS } from '@/src/utils/constants';

type Setting = { key: string; label: string; sub: string; value: boolean };

const DEFAULTS: Setting[] = [
  { key: 'new_message',    label: 'New Messages',          sub: 'When someone sends you a message',         value: true },
  { key: 'appointment',    label: 'Appointment Reminders',  sub: '1 hour before a scheduled session',        value: true },
  { key: 'request',        label: 'Coach Requests',         sub: 'When an athlete requests to work with you', value: true },
  { key: 'workout_remind', label: 'Workout Reminders',      sub: 'Daily reminder to log your workout',       value: false },
  { key: 'nutrition',      label: 'Nutrition Reminders',    sub: 'Daily reminder to log your meals',         value: false },
  { key: 'weekly_summary', label: 'Weekly Summary',         sub: 'A recap of your week every Sunday',        value: true },
  { key: 'marketing',      label: 'Tips & Updates',         sub: 'Product news and fitness tips',            value: false },
];

export default function NotificationsScreen() {
  const [settings, setSettings] = useState<Setting[]>(DEFAULTS);

  function toggle(key: string) {
    setSettings((prev) => prev.map((s) => s.key === key ? { ...s, value: !s.value } : s));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.hint}>Notification preferences are saved locally. Push notification delivery requires app permissions.</Text>
      <View style={[styles.card, SHADOWS.sm]}>
        {settings.map((s, i) => (
          <View key={s.key} style={[styles.row, i < settings.length - 1 && styles.divider]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{s.label}</Text>
              <Text style={styles.rowSub}>{s.sub}</Text>
            </View>
            <Switch
              value={s.value}
              onValueChange={() => toggle(s.key)}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={s.value ? COLORS.primary : COLORS.textLight}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  hint: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, marginBottom: 4 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowLabel: { fontSize: 15, fontWeight: '500', color: COLORS.text },
  rowSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
});
