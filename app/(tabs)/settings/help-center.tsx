import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';

type FAQ = { q: string; a: string };

const FAQS: FAQ[] = [
  {
    q: 'How do I connect with a coach?',
    a: 'Open the Discover tab to browse coaches by specialty. Tap a coach\'s card to view their profile, then tap "Request Coach" to send them a connection request.',
  },
  {
    q: 'How do I invite an athlete as a coach?',
    a: 'Go to Settings → your invite code or QR code. Share it with your athlete. When they sign up, they enter your code to connect directly.',
  },
  {
    q: 'Why aren\'t my workouts showing up?',
    a: 'Make sure you tapped "Save Workout" on the log screen. Workouts require a name and at least one exercise to save. Check your internet connection if the issue persists.',
  },
  {
    q: 'How do I track my nutrition?',
    a: 'Tap the + button on the Nutrition tab to log a meal. You can search quick-add foods or enter custom macros. Each log is saved to today\'s date.',
  },
  {
    q: 'Can coaches see my workouts and nutrition?',
    a: 'Yes — once connected, your coach can view your logged workouts and nutrition to better personalize your program.',
  },
  {
    q: 'How do I change my password?',
    a: 'Go to Settings → Change Password. You\'ll need to enter your current password first for security.',
  },
  {
    q: 'How do I cancel my subscription?',
    a: 'Go to Settings → Manage Plan and select the Free plan. Paid subscriptions can be managed from your device\'s App Store or Google Play account settings.',
  },
];

export default function HelpCenterScreen() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.intro}>Find answers to common questions below. Can't find what you need? Contact our support team.</Text>
      <View style={[styles.card, SHADOWS.sm]}>
        {FAQS.map((faq, i) => (
          <View key={i}>
            <TouchableOpacity
              style={[styles.qRow, i < FAQS.length - 1 && open !== i && styles.divider]}
              onPress={() => setOpen(open === i ? null : i)}
              activeOpacity={0.7}
            >
              <Text style={styles.qText}>{faq.q}</Text>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.textLight} />
            </TouchableOpacity>
            {open === i && (
              <Text style={[styles.aText, i < FAQS.length - 1 && styles.divider]}>{faq.a}</Text>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  intro: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  qRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 16, gap: 12,
  },
  qText: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.text },
  aText: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, paddingHorizontal: 16, paddingBottom: 16 },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
});
