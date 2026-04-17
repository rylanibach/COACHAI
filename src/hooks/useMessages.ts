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
    const q = query(
      collection(db, 'conversations'),
      where(field, '==', userId),
      orderBy('lastMessageAt', 'desc'),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setConversations(snap.docs.map((d) => fromFirestore<Conversation>(d)));
      setLoading(false);
    }, () => setLoading(false));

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
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => fromFirestore<Message>(d)));
      setLoading(false);
    }, () => setLoading(false));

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

    // Upsert conversation doc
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
    await updateDoc(convRef, { unreadCount: 0 });
  }, []);

  return { sendMessage, markRead };
}

export { makeConversationId };
