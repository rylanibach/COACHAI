import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { User } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): User {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as unknown as User;
}

/** Returns all athletes whose coachId matches the given coachId */
export function useConnectedAthletes(coachId: string) {
  const [athletes, setAthletes] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'athlete'),
      where('coachId', '==', coachId),
    );
    const unsub = onSnapshot(q, (snap) => {
      setAthletes(snap.docs.map(fromFirestore));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [coachId]);

  return { athletes, loading };
}
