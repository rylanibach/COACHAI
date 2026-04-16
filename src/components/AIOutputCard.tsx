import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';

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
        <Ionicons name="sparkles" size={18} color={COLORS.primary} />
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
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  contentScroll: { maxHeight: 400 },
  content: { fontSize: 14, color: COLORS.text, lineHeight: 22 },
  actions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});
