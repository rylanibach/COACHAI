import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  Timestamp,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseApp, getDb } from '@/src/services/firebase';
import { useAuth } from '@/src/hooks/useAuth';
import type { Invoice, Payout } from '@/src/models';

// ─── Converters ───────────────────────────────────────────────────────────────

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

function docToPayout(id: string, data: Record<string, unknown>): Payout {
  return {
    id,
    coachId: (data.coachId as string) || '',
    amount: (data.amount as number) || 0,
    stripePayoutId: (data.stripePayoutId as string) || '',
    status: (data.status as Payout['status']) || 'pending',
    createdAt: toDate(data.createdAt),
  };
}

// ─── Coach invoice hook ───────────────────────────────────────────────────────

export function useCoachInvoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || user.role !== 'coach') {
      setInvoices([]);
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'invoices'),
      where('coachId', '==', user.id),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(q, (snap) => {
      setInvoices(snap.docs.map((d) => docToInvoice(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    });
  }, [user?.id, user?.role]);

  return { invoices, loading };
}

// ─── Athlete invoice hook ─────────────────────────────────────────────────────

export function useAthleteInvoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || user.role !== 'athlete') {
      setInvoices([]);
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'invoices'),
      where('clientId', '==', user.id),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(q, (snap) => {
      setInvoices(snap.docs.map((d) => docToInvoice(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    });
  }, [user?.id, user?.role]);

  return { invoices, loading };
}

// ─── Payouts hook (coach only) ────────────────────────────────────────────────

export function usePayouts() {
  const { user } = useAuth();
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || user.role !== 'coach') {
      setPayouts([]);
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'payouts'),
      where('coachId', '==', user.id),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(q, (snap) => {
      setPayouts(snap.docs.map((d) => docToPayout(d.id, d.data() as Record<string, unknown>)));
      setLoading(false);
    });
  }, [user?.id, user?.role]);

  return { payouts, loading };
}

// ─── Create invoice (coach action) ───────────────────────────────────────────

export function useCreateInvoice() {
  const { user } = useAuth();

  const createInvoice = useCallback(
    async (params: {
      clientId: string;
      clientName: string;
      description: string;
      amountCents: number;
      dueDate?: Date;
    }) => {
      if (!user?.id || user.role !== 'coach') throw new Error('Must be a coach');
      const db = getDb();
      await addDoc(collection(db, 'invoices'), {
        coachId: user.id,
        coachName: user.displayName,
        clientId: params.clientId,
        clientName: params.clientName,
        description: params.description,
        amount: params.amountCents,
        status: 'sent',
        dueDate: params.dueDate ?? null,
        createdAt: new Date(),
      });
    },
    [user],
  );

  return { createInvoice };
}

// ─── Cloud Function callers ───────────────────────────────────────────────────

export function usePaymentFunctions() {
  const functions = getFunctions(getFirebaseApp());

  const getPaymentIntent = useCallback(
    async (invoiceId: string): Promise<{ clientSecret: string }> => {
      const fn = httpsCallable<{ invoiceId: string }, { clientSecret: string }>(
        functions,
        'createPaymentIntent',
      );
      const result = await fn({ invoiceId });
      return result.data;
    },
    [functions],
  );

  const startConnectOnboarding = useCallback(
    async (): Promise<{ url: string }> => {
      const fn = httpsCallable<Record<string, never>, { url: string }>(
        functions,
        'createConnectOnboarding',
      );
      const result = await fn({});
      return result.data;
    },
    [functions],
  );

  const withdrawToBank = useCallback(
    async (amountCents: number): Promise<{ payoutId: string }> => {
      const fn = httpsCallable<{ amount: number }, { payoutId: string }>(
        functions,
        'createPayout',
      );
      const result = await fn({ amount: amountCents });
      return result.data;
    },
    [functions],
  );

  return { getPaymentIntent, startConnectOnboarding, withdrawToBank };
}
