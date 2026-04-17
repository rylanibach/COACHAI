import React from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { COLORS } from '@/src/utils/constants';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: 'By creating an account and using FitConnect, you agree to these Terms of Service. If you do not agree, do not use the app.',
  },
  {
    title: '2. Description of Service',
    body: 'FitConnect is a fitness coaching platform that connects athletes with coaches, and provides tools for workout tracking, nutrition logging, messaging, and appointment scheduling.',
  },
  {
    title: '3. User Accounts',
    body: 'You are responsible for maintaining the security of your account credentials. You must provide accurate information during registration. You may not use another person\'s account.',
  },
  {
    title: '4. Coach Responsibilities',
    body: 'Coaches are independent service providers, not employees of FitConnect. Coaches are solely responsible for the advice, programs, and services they provide to athletes.',
  },
  {
    title: '5. Payments',
    body: 'Subscription fees are billed in advance on a monthly or annual basis. All fees are non-refundable except as required by applicable law.',
  },
  {
    title: '6. Prohibited Conduct',
    body: 'You agree not to: (a) harass or harm other users; (b) post false or misleading content; (c) use the platform for illegal purposes; (d) attempt to gain unauthorized access to any part of the service.',
  },
  {
    title: '7. Intellectual Property',
    body: 'FitConnect and its original content, features, and functionality are owned by FitConnect Inc. and are protected by applicable intellectual property laws.',
  },
  {
    title: '8. Disclaimer of Warranties',
    body: 'The service is provided "as is" without warranties of any kind. FitConnect does not guarantee that the service will be error-free or uninterrupted.',
  },
  {
    title: '9. Limitation of Liability',
    body: 'To the fullest extent permitted by law, FitConnect shall not be liable for any indirect, incidental, or consequential damages arising from your use of the service.',
  },
  {
    title: '10. Changes to Terms',
    body: 'We reserve the right to modify these terms at any time. We will notify users of significant changes via email or in-app notification.',
  },
  {
    title: '11. Contact',
    body: 'Questions about these Terms? Contact us at legal@fitconnect.app.',
  },
];

export default function TermsScreen() {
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
