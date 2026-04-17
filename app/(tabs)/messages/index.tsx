import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useConversations, makeConversationId } from '@/src/hooks/useMessages';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Conversation } from '@/src/models';

function timeAgo(date: Date): string {
  const now = new Date();
  const diff = (now.getTime() - date.getTime()) / 1000;
  if (diff < 60) return 'now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const AVATAR_COLORS = [
  '#059669', '#0EA5E9', '#8B5CF6', '#F97316', '#EF4444', '#EC4899',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function MessagesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const role = user?.role ?? 'coach';
  const isAthlete = role === 'athlete';
  const { conversations, loading } = useConversations(user?.id ?? '', role);

  function handleMessageCoach() {
    if (!user?.coachId || !user?.id) return;
    const convId = makeConversationId(user.coachId, user.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/(tabs)/messages/${convId}` as any);
  }

  function otherName(conv: Conversation): string {
    return role === 'coach' ? conv.athleteName : conv.coachName;
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.headerTitle}>Messages</Text>
          <Text style={styles.headerSub}>
            {conversations.length === 0
              ? 'No conversations yet'
              : `${conversations.length} conversation${conversations.length !== 1 ? 's' : ''}`}
          </Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="chatbubbles" size={22} color="#fff" />
        </View>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          conversations.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => {
          const name = otherName(item);
          const isUnread = item.unreadCount > 0 && item.lastSenderId !== user?.id;
          return (
            <TouchableOpacity
              style={styles.row}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              onPress={() => router.push(`/(tabs)/messages/${item.id}` as any)}
              activeOpacity={0.7}
            >
              <View style={[styles.avatar, { backgroundColor: avatarColor(name) }]}>
                <Text style={styles.avatarText}>{initials(name)}</Text>
              </View>
              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <Text style={[styles.rowName, isUnread && styles.rowNameBold]}>
                    {name}
                  </Text>
                  <Text style={styles.rowTime}>
                    {timeAgo(item.lastMessageAt)}
                  </Text>
                </View>
                <View style={styles.rowBottom}>
                  <Text
                    style={[styles.rowPreview, isUnread && styles.rowPreviewBold]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {item.lastSenderId === user?.id ? 'You: ' : ''}{item.lastMessage}
                  </Text>
                  {isUnread && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{item.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="chatbubble-ellipses-outline" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptySubtitle}>
              {role === 'coach'
                ? 'Message your athletes directly from the Clients tab, or wait for them to reach out.'
                : user?.coachId
                  ? 'Start a conversation with your coach!'
                  : 'Connect with a coach in the Discover tab to start messaging.'}
            </Text>
            {isAthlete && user?.coachId && (
              <TouchableOpacity style={styles.emptyButton} onPress={handleMessageCoach}>
                <Ionicons name="chatbubble-ellipses" size={18} color="#fff" />
                <Text style={styles.emptyButtonText}>Message My Coach</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: { paddingTop: 8, paddingBottom: 100 },
  emptyContainer: { flexGrow: 1 },
  separator: { height: 1, backgroundColor: COLORS.border, marginLeft: 80 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  rowName: { fontSize: 16, fontWeight: '500', color: COLORS.text },
  rowNameBold: { fontWeight: '700' },
  rowTime: { fontSize: 12, color: COLORS.textLight },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowPreview: { fontSize: 14, color: COLORS.textSecondary, flex: 1, marginRight: 8 },
  rowPreviewBold: { color: COLORS.text, fontWeight: '600' },
  unreadBadge: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  unreadText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 80,
  },
  emptyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: COLORS.text },
  emptySubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 20,
    ...SHADOWS.md,
  },
  emptyButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
