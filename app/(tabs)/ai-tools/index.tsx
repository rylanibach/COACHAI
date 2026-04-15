import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/src/utils/constants';

export default function AIToolsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>AI Tools</Text>
      <Text style={styles.subtitle}>AI-powered coaching tools will appear here.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
