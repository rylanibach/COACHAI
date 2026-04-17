import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import { useMessages, useSendMessage } from '@/src/hooks/useMessages';
import { COLORS } from '@/src/utils/constants';
import type { Message } from '@/src/models';

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (today.getTime() - msgDay.getTime()) / 86400000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

type MessageOrDateLabel = Message | { type: 'label'; id: string; label: string };

function insertDateLabels(messages: Message[]): MessageOrDateLabel[] {
  const result: MessageOrDateLabel[] = [];
  let lastLabel = '';
  for (const msg of messages) {
    const label = formatDateLabel(msg.createdAt);
    if (label !== lastLabel) {
      result.push({ type: 'label', id: `label_${msg.id}`, label });
      lastLabel = label;
    }
    result.push(msg);
  }
  return result;
}

export default function ChatScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const { user } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { messages, loading } = useMessages(conversationId ?? '');
  const { sendMessage, markRead } = useSendMessage();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Parse coachId and athleteId from conversationId (format: coachId_athleteId)
  // Note: Firebase UIDs use only [a-zA-Z0-9] so a single underscore separator is safe
  const underscoreIdx = (conversationId ?? '').indexOf('_');
  const coachId = underscoreIdx >= 0 ? (conversationId ?? '').slice(0, underscoreIdx) : '';
  const athleteId = underscoreIdx >= 0 ? (conversationId ?? '').slice(underscoreIdx + 1) : '';

  // Look up the other person's name from Firestore (covers new conversations with no messages)
  const [otherName, setOtherName] = useState('Chat');
  const [coachName, setCoachName] = useState('');
  const [athleteName, setAthleteName] = useState('');

  useEffect(() => {
    if (!coachId || !athleteId) return;
    const db = getDb();
    const otherId = user?.role === 'coach' ? athleteId : coachId;
    getDoc(doc(db, 'users', otherId)).then((snap) => {
      if (snap.exists()) {
        const name = snap.data().displayName as string || 'User';
        setOtherName(name);
      }
    }).catch(() => {});

    // Also load both names for the conversation metadata
    Promise.all([
      getDoc(doc(db, 'users', coachId)),
      getDoc(doc(db, 'users', athleteId)),
    ]).then(([coachSnap, athleteSnap]) => {
      if (coachSnap.exists()) setCoachName((coachSnap.data().displayName as string) || 'Coach');
      if (athleteSnap.exists()) setAthleteName((athleteSnap.data().displayName as string) || 'Athlete');
    }).catch(() => {});
  }, [coachId, athleteId, user?.role]);

  // Fallback: derive name from existing messages
  useEffect(() => {
    if (otherName === 'Chat' && messages.length > 0) {
      const other = messages.find((m) => m.senderId !== user?.id);
      if (other?.senderName) setOtherName(other.senderName);
    }
  }, [messages, user?.id, otherName]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: otherName });
  }, [otherName, navigation]);

  // Mark conversation as read when opened
  useEffect(() => {
    if (conversationId) markRead(conversationId);
  }, [conversationId, markRead]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || !user || !coachId || !athleteId) return;
    setText('');
    setSending(true);
    try {
      const isCoach = user.role === 'coach';
      await sendMessage({
        coachId,
        coachName: isCoach ? user.displayName : coachName || otherName,
        athleteId,
        athleteName: isCoach ? (athleteName || otherName) : user.displayName,
        senderId: user.id,
        senderName: user.displayName,
        text: trimmed,
      });
    } catch (err) {
      console.error('Send message error:', err);
    } finally {
      setSending(false);
    }
  }

  const items = insertDateLabels(messages);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => ('type' in item ? item.id : item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: 12 }]}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="chatbubble-outline" size={40} color={COLORS.textLight} />
            </View>
            <Text style={styles.emptyText}>Say hello to {otherName}!</Text>
          </View>
        }
        renderItem={({ item }) => {
          if ('type' in item) {
            return (
              <View style={styles.dateLabel}>
                <Text style={styles.dateLabelText}>{item.label}</Text>
              </View>
            );
          }
          const isMine = item.senderId === user?.id;
          return (
            <View style={[styles.bubbleWrapper, isMine ? styles.bubbleRight : styles.bubbleLeft]}>
              {!isMine && (
                <View style={styles.senderAvatarSmall}>
                  <Text style={styles.senderAvatarText}>
                    {item.senderName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={[styles.bubbleText, isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
                  {item.text}
                </Text>
                <Text style={[styles.bubbleTime, isMine ? styles.bubbleTimeMine : styles.bubbleTimeTheirs]}>
                  {formatTime(item.createdAt)}
                  {isMine && <Text> {item.read ? '✓✓' : '✓'}</Text>}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Input bar */}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={styles.input}
          placeholder={`Message ${otherName}…`}
          placeholderTextColor={COLORS.textLight}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={1000}
          returnKeyType="default"
        />
        <TouchableOpacity
          style={[styles.sendButton, (!text.trim() || sending) && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!text.trim() || sending}
          activeOpacity={0.8}
        >
          {sending
            ? <ActivityIndicator size="small" color="#fff" />
            : <Ionicons name="send" size={18} color="#fff" />
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  listContent: { paddingTop: 12, paddingHorizontal: 12 },

  dateLabel: { alignItems: 'center', marginVertical: 12 },
  dateLabelText: {
    fontSize: 12,
    color: COLORS.textLight,
    backgroundColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },

  bubbleWrapper: { flexDirection: 'row', marginBottom: 6, alignItems: 'flex-end' },
  bubbleRight: { justifyContent: 'flex-end' },
  bubbleLeft: { justifyContent: 'flex-start' },

  senderAvatarSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
    marginBottom: 4,
  },
  senderAvatarText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  bubble: {
    maxWidth: '75%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    paddingBottom: 6,
  },
  bubbleMine: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextMine: { color: '#fff' },
  bubbleTextTheirs: { color: COLORS.text },
  bubbleTime: { fontSize: 10, marginTop: 2, textAlign: 'right' },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.65)' },
  bubbleTimeTheirs: { color: COLORS.textLight },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 100,
    gap: 12,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary + '12',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: { fontSize: 15, color: COLORS.textLight, fontWeight: '500' },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: COLORS.background,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: { opacity: 0.4 },
});
