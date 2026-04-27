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
import type { Client } from '@/src/models';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function docToClient(id: string, data: Record<string, unknown>): Client {
  return {
    id,
    userId: data.userId as string | undefined,
    name: (data.name as string) || '',
    email: (data.email as string) || '',
    phone: (data.phone as string) || '',
    photo: (data.photo as string | null) || null,
    goals: (data.goals as string) || '',
    tags: (data.tags as string[]) || [],
    coachingType: (data.coachingType as string) || '',
    status: (data.status as Client['status']) || 'active',
    startDate: toDate(data.startDate),
    notes: (data.notes as string) || '',
    createdAt: toDate(data.createdAt),
  };
}

export function useClients() {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setClients([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const q = query(
      collection(db, 'users', user.id, 'clients'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Client[] = snapshot.docs.map((d) =>
        docToClient(d.id, d.data() as Record<string, unknown>)
      );
      setClients(list);
      setLoading(false);
    });

    return unsubscribe;
  }, [user]);

  const addClient = useCallback(
    async (data: Omit<Client, 'id' | 'createdAt'>) => {
      if (!user) return;
      const db = getDb();
      await addDoc(collection(db, 'users', user.id, 'clients'), {
        ...data,
        createdAt: new Date(),
      });
    },
    [user]
  );

  const updateClient = useCallback(
    async (id: string, data: Partial<Omit<Client, 'id'>>) => {
      if (!user) return;
      const db = getDb();
      await updateDoc(doc(db, 'users', user.id, 'clients', id), data);
    },
    [user]
  );

  const deleteClient = useCallback(
    async (id: string) => {
      if (!user) return;
      const db = getDb();
      await deleteDoc(doc(db, 'users', user.id, 'clients', id));
    },
    [user]
  );

  return { clients, loading, addClient, updateClient, deleteClient };
}
