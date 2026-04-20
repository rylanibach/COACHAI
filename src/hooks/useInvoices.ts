import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import type { Invoice } from '@/src/models';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function docToInvoice(id: string, data: Record<string, unknown>): Invoice {
  return {
    id,
    coachId: (data.coachId as string) || '',
    clientId: (data.clientId as string) || '',
    coachName: (data.coachName as string) || '',
    clientName: (data.clientName as string) || '',
    amount: (data.amount as number) || 0,
    description: (data.description as string) || '',
    status: (data.status as Invoice['status']) || 'sent',
    stripePaymentIntentId: (data.stripePaymentIntentId as string) || undefined,
    paidAt: data.paidAt ? toDate(data.paidAt) : undefined,
    dueDate: data.dueDate ? toDate(data.dueDate) : undefined,
    createdAt: toDate(data.createdAt),
  };
}

export function useInvoices(clientId: string) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !clientId) {
      setInvoices([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const q = query(
      collection(db, 'users', user.id, 'clients', clientId, 'invoices'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Invoice[] = snapshot.docs.map((d) =>
        docToInvoice(d.id, d.data() as Record<string, unknown>)
      );
      setInvoices(list);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, clientId]);

  const addInvoice = useCallback(
    async (data: Omit<Invoice, 'id' | 'createdAt' | 'clientId'>) => {
      if (!user || !clientId) return;
      const db = getDb();
      await addDoc(
        collection(db, 'users', user.id, 'clients', clientId, 'invoices'),
        {
          ...data,
          clientId,
          createdAt: new Date(),
        }
      );
    },
    [user, clientId]
  );

  const updateInvoice = useCallback(
    async (id: string, data: Partial<Omit<Invoice, 'id'>>) => {
      if (!user || !clientId) return;
      const db = getDb();
      await updateDoc(
        doc(db, 'users', user.id, 'clients', clientId, 'invoices', id),
        data
      );
    },
    [user, clientId]
  );

  return { invoices, loading, addInvoice, updateInvoice };
}
