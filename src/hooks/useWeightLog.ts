import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { WeightLog } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): WeightLog {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as unknown as WeightLog;
}

export function useWeightLog(athleteId: string) {
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!athleteId) return;
    const db = getDb();
    const q = query(
      collection(db, 'weightLogs'),
      where('athleteId', '==', athleteId),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const all = snap.docs.map(fromFirestore);
      // Sort newest first
      all.sort((a, b) => {
        const da = a.date instanceof Date ? a.date : new Date(a.date as string);
        const db_ = b.date instanceof Date ? b.date : new Date(b.date as string);
        return db_.getTime() - da.getTime();
      });
      setWeightLogs(all);
      setLoading(false);
    }, (err) => {
      console.error('useWeightLog snapshot error:', err);
      setLoading(false);
    });

    return unsubscribe;
  }, [athleteId]);

  const logWeight = useCallback(async (params: {
    athleteId: string;
    weight: number;
    date: Date;
  }) => {
    const db = getDb();
    await addDoc(collection(db, 'weightLogs'), {
      ...params,
      createdAt: serverTimestamp(),
    });
  }, []);

  const deleteWeightLog = useCallback(async (id: string) => {
    const db = getDb();
    await deleteDoc(doc(db, 'weightLogs', id));
  }, []);

  return { weightLogs, loading, logWeight, deleteWeightLog };
}
