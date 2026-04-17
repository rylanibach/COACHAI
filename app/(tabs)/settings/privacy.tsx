import React from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { COLORS } from '@/src/utils/constants';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect information you provide directly: name, email, profile details, workout logs, nutrition data, and messages. We also collect usage data such as app activity and device identifiers.',
  },
  {
    title: '2. How We Use Your Information',
    body: 'We use your information to: provide and improve the service; connect athletes with coaches; send notifications you\'ve opted into; process payments; and respond to support requests.',
  },
  {
    title: '3. Sharing Your Information',
    body: 'We do not sell your personal data. We share data only: (a) with your connected coach/athlete as required for the service; (b) with service providers who help operate our platform; (c) when required by law.',
  },
  {
    title: '4. Health & Fitness Data',
    body: 'Workout logs, nutrition data, and body metrics you enter are stored securely. This data is accessible to you and, if you choose to connect, to your coach. We do not share this data with third parties for advertising.',
  },
  {
    title: '5. Data Security',
    body: 'We use industry-standard encryption (TLS in transit, AES-256 at rest) and Firebase infrastructure. However, no method of transmission over the internet is 100% secure.',
  },
  {
    title: '6. Data Retention',
    body: 'We retain your data for as long as your account is active. You may request account deletion at any time by contacting support. Deletion removes your personal data within 30 days.',
  },
  {
    title: '7. Children\'s Privacy',
    body: 'FitConnect is not intended for children under 13. We do not knowingly collect personal information from children under 13.',
  },
  {
    title: '8. Your Rights',
    body: 'Depending on your location, you may have the right to access, correct, or delete your personal data. To exercise these rights, contact us at privacy@fitconnect.app.',
  },
  {
    title: '9. Cookies & Tracking',
    body: 'Our mobile app does not use browser cookies. We use Firebase Analytics and Crashlytics to understand app performance and improve reliability.',
  },
  {
    title: '10. Changes to This Policy',
    body: 'We may update this Privacy Policy periodically. We will notify you of material changes via email or in-app notification before the change takes effect.',
  },
  {
    title: '11. Contact Us',
    body: 'For privacy-related questions or requests, contact us at privacy@fitconnect.app.',
  },
];

export default function PrivacyScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.updated}>Last updated: January 1, 2026</Text>
      {SECTIONS.map((s) => (
        <View key={s.title} style={styles.section}>
          <Text style={styles.heading}>{s.title}</Text>
          <Text style={styles.body}>{s.body}</Text>
        </View>
      ))}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20 },
  updated: { fontSize: 12, color: COLORS.textLight, marginBottom: 20 },
  section: { marginBottom: 20 },
  heading: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  body: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 22 },
});
