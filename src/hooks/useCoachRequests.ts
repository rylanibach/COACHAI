import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { CoachRequest } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): CoachRequest {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as unknown as CoachRequest;
}

/** Pending requests a coach needs to review */
export function useCoachIncomingRequests(coachId: string) {
  const [requests, setRequests] = useState<CoachRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();
    const q = query(
      collection(db, 'coachRequests'),
      where('coachId', '==', coachId),
      where('status', '==', 'pending'),
    );
    const unsub = onSnapshot(q, (snap) => {
      setRequests(snap.docs.map(fromFirestore));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [coachId]);

  return { requests, loading };
}

/** Status of an athlete's request to a specific coach */
export function useAthleteRequestStatus(athleteId: string, coachId: string) {
  const [status, setStatus] = useState<CoachRequest['status'] | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!athleteId || !coachId) return;
    const db = getDb();
    const q = query(
      collection(db, 'coachRequests'),
      where('athleteId', '==', athleteId),
      where('coachId', '==', coachId),
    );
    const unsub = onSnapshot(q, (snap) => {
      if (snap.empty) {
        setStatus(null);
        setRequestId(null);
      } else {
        const req = fromFirestore(snap.docs[0]);
        setStatus(req.status);
        setRequestId(req.id);
      }
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [athleteId, coachId]);

  return { status, requestId, loading };
}

export function useSendCoachRequest() {
  const sendRequest = useCallback(async (params: {
    coachId: string;
    athleteId: string;
    athleteName: string;
    athleteEmail: string;
    message: string;
  }) => {
    const db = getDb();
    // Check for existing request first
    const q = query(
      collection(db, 'coachRequests'),
      where('athleteId', '==', params.athleteId),
      where('coachId', '==', params.coachId),
    );
    const existing = await getDocs(q);
    if (!existing.empty) {
      throw new Error('You already have a pending request with this coach.');
    }
    await addDoc(collection(db, 'coachRequests'), {
      ...params,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  }, []);

  const respondToRequest = useCallback(async (
    requestId: string,
    athleteId: string,
    coachId: string,
    accept: boolean,
    athleteName?: string,
    athleteEmail?: string,
  ) => {
    const db = getDb();
    // Update request status
    await updateDoc(doc(db, 'coachRequests', requestId), {
      status: accept ? 'accepted' : 'declined',
    });
    // If accepted, update athlete's coachId and ensure a client doc exists
    if (accept) {
      await updateDoc(doc(db, 'users', athleteId), { coachId });

      // Check if a client doc already exists for this athlete
      const clientsRef = collection(db, 'users', coachId, 'clients');
      const existing = await getDocs(
        query(clientsRef, where('userId', '==', athleteId)),
      );
      if (existing.empty) {
        // Create a client record so program assignment works
        await addDoc(clientsRef, {
          userId: athleteId,
          name: athleteName ?? '',
          email: athleteEmail ?? '',
          phone: '',
          photo: null,
          goals: '',
          tags: [],
          coachingType: '',
          status: 'active',
          startDate: new Date(),
          notes: '',
          createdAt: serverTimestamp(),
        });
      } else {
        // Ensure the existing client doc has the userId field
        await updateDoc(existing.docs[0].ref, { userId: athleteId });
      }
    }
  }, []);

  return { sendRequest, respondToRequest };
}
