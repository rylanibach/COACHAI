import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';

interface AIOutputCardProps {
  content: string;
  title: string;
  onSave?: () => void;
  onShare?: () => void;
}

export function AIOutputCard({ content, title, onSave, onShare }: AIOutputCardProps) {
  const handleCopy = async () => {
    await Clipboard.setStringAsync(content);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIconCircle}>
          <Ionicons name="sparkles" size={18} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>{title}</Text>
      </View>
      <ScrollView style={styles.contentScroll}>
        <Text style={styles.content}>{content}</Text>
      </ScrollView>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={handleCopy}>
          <Ionicons name="copy-outline" size={18} color={COLORS.primary} />
          <Text style={styles.actionText}>Copy</Text>
        </TouchableOpacity>
        {onSave && (
          <TouchableOpacity style={styles.actionButton} onPress={onSave}>
            <Ionicons name="save-outline" size={18} color={COLORS.primary} />
            <Text style={styles.actionText}>Save</Text>
          </TouchableOpacity>
        )}
        {onShare && (
          <TouchableOpacity style={styles.actionButton} onPress={onShare}>
            <Ionicons name="share-outline" size={18} color={COLORS.primary} />
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    ...SHADOWS.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  contentScroll: { maxHeight: 400 },
  content: { fontSize: 14, color: COLORS.text, lineHeight: 22 },
  actions: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: 14,
  },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
});
