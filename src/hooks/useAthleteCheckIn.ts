import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import { getWeekStart } from '@/src/utils/weekStart';
import type { CheckIn } from '@/src/models';

function fromFirestore<T>(snap: { id: string; data: () => Record<string, unknown> }): T {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as T;
}

export interface SubmitCheckInFields {
  weightKg?: number;
  sleepHours?: number;
  energyLevel?: number;
  stressLevel?: number;
  notes?: string;
}

export interface AthleteCheckInState {
  checkIns: CheckIn[];
  thisWeekCheckIn: CheckIn | null;
  loading: boolean;
  submitCheckIn: (fields: SubmitCheckInFields, coachId: string) => Promise<void>;
}

export function useAthleteCheckIn(athleteId: string): AthleteCheckInState {
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!athleteId) {
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'checkIns'),
      where('athleteId', '==', athleteId),
      orderBy('weekStart', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCheckIns(snap.docs.map((d) => fromFirestore<CheckIn>(d)));
        setLoading(false);
      },
      (err) => {
        console.error('useAthleteCheckIn error:', err);
        setLoading(false);
      }
    );
    return unsub;
  }, [athleteId]);

  const thisWeekStart = getWeekStart().getTime();
  const thisWeekCheckIn =
    checkIns.find((c) => c.weekStart instanceof Date && c.weekStart.getTime() === thisWeekStart) ??
    null;

  const submitCheckIn = useCallback(
    async (fields: SubmitCheckInFields, coachId: string): Promise<void> => {
      if (!athleteId) throw new Error('No athlete ID');
      if (!coachId) throw new Error('No coach connected');
      const db = getDb();
      const weekStartMs = getWeekStart().getTime();
      const alreadySubmitted = checkIns.some(
        (c) => c.weekStart instanceof Date && c.weekStart.getTime() === weekStartMs
      );
      if (alreadySubmitted) throw new Error('Already submitted this week');
      const weekStart = getWeekStart();
      await addDoc(collection(db, 'checkIns'), {
        athleteId,
        coachId,
        weekStart: Timestamp.fromDate(weekStart),
        submittedAt: serverTimestamp(),
        status: 'submitted',
        weightKg: fields.weightKg ?? null,
        sleepHours: fields.sleepHours ?? null,
        energyLevel: fields.energyLevel ?? null,
        stressLevel: fields.stressLevel ?? null,
        notes: fields.notes ?? '',
        coachReply: null,
        coachRepliedAt: null,
        createdAt: serverTimestamp(),
      });
    },
    [athleteId]
  );

  return { checkIns, thisWeekCheckIn, loading, submitCheckIn };
}
