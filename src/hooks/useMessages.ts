import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { Conversation, Message } from '../models';

function makeConversationId(coachId: string, athleteId: string) {
  return `${coachId}_${athleteId}`;
}

function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    if (val instanceof Timestamp) {
      converted[key] = val.toDate();
    } else {
      converted[key] = val;
    }
  }
  return converted as T;
}

export function useConversations(userId: string, role: 'coach' | 'athlete') {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const db = getDb();
    const field = role === 'coach' ? 'coachId' : 'athleteId';
    // Avoid composite index — sort client-side instead of using orderBy
    const q = query(
      collection(db, 'conversations'),
      where(field, '==', userId),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map((d) => fromFirestore<Conversation>(d));
      // Sort newest first
      all.sort((a, b) => {
        const da = a.lastMessageAt instanceof Date ? a.lastMessageAt : new Date(a.lastMessageAt as string);
        const db_ = b.lastMessageAt instanceof Date ? b.lastMessageAt : new Date(b.lastMessageAt as string);
        return db_.getTime() - da.getTime();
      });
      setConversations(all);
      setLoading(false);
    }, (err) => {
      console.error('useConversations snapshot error:', err);
      setLoading(false);
    });

    return unsubscribe;
  }, [userId, role]);

  return { conversations, loading };
}

export function useMessages(conversationId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!conversationId) return;
    const db = getDb();
    // Single-field orderBy on subcollection — no composite index needed
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => fromFirestore<Message>(d)));
      setLoading(false);
    }, (err) => {
      console.error('useMessages snapshot error:', err);
      setLoading(false);
    });

    return unsubscribe;
  }, [conversationId]);

  return { messages, loading };
}

export function useSendMessage() {
  const sendMessage = useCallback(async (params: {
    coachId: string;
    coachName: string;
    athleteId: string;
    athleteName: string;
    senderId: string;
    senderName: string;
    text: string;
  }) => {
    const { coachId, coachName, athleteId, athleteName, senderId, senderName, text } = params;
    const db = getDb();
    const conversationId = makeConversationId(coachId, athleteId);

    // Upsert conversation doc (setDoc merge is safe even when doc doesn't exist)
    const convRef = doc(db, 'conversations', conversationId);
    await setDoc(convRef, {
      coachId,
      athleteId,
      coachName,
      athleteName,
      lastMessage: text.length > 80 ? text.slice(0, 80) + '…' : text,
      lastMessageAt: serverTimestamp(),
      lastSenderId: senderId,
      unreadCount: 1,
    }, { merge: true });

    // Add message
    await addDoc(collection(db, 'conversations', conversationId, 'messages'), {
      conversationId,
      senderId,
      senderName,
      text,
      read: false,
      createdAt: serverTimestamp(),
    });
  }, []);

  const markRead = useCallback(async (conversationId: string) => {
    const db = getDb();
    const convRef = doc(db, 'conversations', conversationId);
    // Use setDoc merge instead of updateDoc so it's safe even if doc doesn't exist yet
    try {
      await updateDoc(convRef, { unreadCount: 0 });
    } catch {
      // Doc doesn't exist yet — no unread count to reset, that's fine
    }
  }, []);

  return { sendMessage, markRead };
}

export { makeConversationId };
