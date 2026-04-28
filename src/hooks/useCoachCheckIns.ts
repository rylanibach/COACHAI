import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import type { CheckIn } from '@/src/models';

function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as T;
}

export interface CoachCheckInsState {
  checkIns: CheckIn[];
  loading: boolean;
  getClientCheckIns: (athleteId: string) => CheckIn[];
  unreviewedCountForClient: (athleteId: string) => number;
  replyToCheckIn: (checkInId: string, reply: string) => Promise<void>;
}

export function useCoachCheckIns(coachId: string): CoachCheckInsState {
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) {
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'checkIns'),
      where('coachId', '==', coachId),
      orderBy('weekStart', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCheckIns(snap.docs.map((d) => fromFirestore<CheckIn>(d)));
        setLoading(false);
      },
      (err) => {
        console.error('useCoachCheckIns error:', err);
        setLoading(false);
      }
    );
    return unsub;
  }, [coachId]);

  const getClientCheckIns = useCallback(
    (athleteId: string): CheckIn[] => checkIns.filter((c) => c.athleteId === athleteId),
    [checkIns]
  );

  const unreviewedCountForClient = useCallback(
    (athleteId: string): number =>
      checkIns.filter((c) => c.athleteId === athleteId && c.status === 'submitted').length,
    [checkIns]
  );

  const replyToCheckIn = useCallback(
    async (checkInId: string, reply: string): Promise<void> => {
      const db = getDb();
      await updateDoc(doc(db, 'checkIns', checkInId), {
        coachReply: reply,
        coachRepliedAt: serverTimestamp(),
        status: 'reviewed',
      });
    },
    []
  );

  return { checkIns, loading, getClientCheckIns, unreviewedCountForClient, replyToCheckIn };
}
