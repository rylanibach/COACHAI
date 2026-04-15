import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import type { Session } from '@/src/models';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function docToSession(id: string, data: Record<string, unknown>): Session {
  return {
    id,
    clientId: (data.clientId as string) || '',
    date: toDate(data.date),
    duration: (data.duration as number) || 0,
    location: (data.location as string) || '',
    rawNotes: (data.rawNotes as string) || '',
    aiNotes: (data.aiNotes as string | null) || null,
    actionItems: (data.actionItems as string[]) || [],
    followUpEmail: (data.followUpEmail as string | null) || null,
    mood: (data.mood as Session['mood']) || null,
    createdAt: toDate(data.createdAt),
  };
}

export function useSessions(clientId: string) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !clientId) {
      setSessions([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const q = query(
      collection(db, 'users', user.id, 'clients', clientId, 'sessions'),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Session[] = snapshot.docs.map((d) =>
        docToSession(d.id, d.data() as Record<string, unknown>)
      );
      setSessions(list);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, clientId]);

  const addSession = useCallback(
    async (data: Omit<Session, 'id' | 'createdAt' | 'clientId'>) => {
      if (!user || !clientId) return;
      const db = getDb();
      await addDoc(
        collection(db, 'users', user.id, 'clients', clientId, 'sessions'),
        {
          ...data,
          clientId,
          createdAt: new Date(),
        }
      );
    },
    [user, clientId]
  );

  const updateSession = useCallback(
    async (id: string, data: Partial<Omit<Session, 'id'>>) => {
      if (!user || !clientId) return;
      const db = getDb();
      await updateDoc(
        doc(db, 'users', user.id, 'clients', clientId, 'sessions', id),
        data
      );
    },
    [user, clientId]
  );

  const deleteSession = useCallback(
    async (id: string) => {
      if (!user || !clientId) return;
      const db = getDb();
      await deleteDoc(
        doc(db, 'users', user.id, 'clients', clientId, 'sessions', id)
      );
    },
    [user, clientId]
  );

  return { sessions, loading, addSession, updateSession, deleteSession };
}
