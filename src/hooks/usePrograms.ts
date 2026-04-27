import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  getDocs,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import type { Program, ProgramAssignment } from '@/src/models';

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

export function usePrograms(coachId: string) {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [assignments, setAssignments] = useState<ProgramAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();

    const unsubPrograms = onSnapshot(
      query(collection(db, 'programs'), where('coachId', '==', coachId)),
      (snap) => {
        const all = snap.docs.map((d) => fromFirestore<Program>(d));
        all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setPrograms(all);
        setLoading(false);
      },
      (err) => { console.error('usePrograms programs error:', err); setLoading(false); }
    );

    const unsubAssignments = onSnapshot(
      query(collection(db, 'programAssignments'), where('coachId', '==', coachId)),
      (snap) => {
        setAssignments(snap.docs.map((d) => fromFirestore<ProgramAssignment>(d)));
      },
      (err) => { console.error('usePrograms assignments error:', err); }
    );

    return () => { unsubPrograms(); unsubAssignments(); };
  }, [coachId]);

  const createProgram = useCallback(async (name: string, durationWeeks: number): Promise<string> => {
    const db = getDb();
    const ref = await addDoc(collection(db, 'programs'), {
      coachId,
      name,
      durationWeeks,
      weeks: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }, [coachId]);

  const updateProgram = useCallback(async (programId: string, updates: Partial<Omit<Program, 'id' | 'coachId' | 'createdAt'>>): Promise<void> => {
    const db = getDb();
    await updateDoc(doc(db, 'programs', programId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const deleteProgram = useCallback(async (programId: string): Promise<void> => {
    const db = getDb();
    await deleteDoc(doc(db, 'programs', programId));
  }, []);

  const assignProgram = useCallback(async (
    programId: string,
    clientId: string,
    startDate: Date
  ): Promise<void> => {
    const db = getDb();
    // Cancel any existing active assignment for this client
    const existing = await getDocs(
      query(
        collection(db, 'programAssignments'),
        where('clientId', '==', clientId),
        where('status', '==', 'active')
      )
    );
    await Promise.all(
      existing.docs.map((d) => updateDoc(d.ref, { status: 'cancelled' }))
    );
    await addDoc(collection(db, 'programAssignments'), {
      programId,
      coachId,
      clientId,
      startDate,
      status: 'active',
      completedDays: [],
      createdAt: serverTimestamp(),
    });
  }, [coachId]);

  const getAssignment = useCallback((clientId: string): ProgramAssignment | undefined => {
    return assignments.find(
      (a) => a.clientId === clientId && a.status === 'active'
    );
  }, [assignments]);

  const assignmentCountForProgram = useCallback((programId: string): number => {
    return assignments.filter((a) => a.programId === programId && a.status === 'active').length;
  }, [assignments]);

  return {
    programs,
    loading,
    createProgram,
    updateProgram,
    deleteProgram,
    assignProgram,
    getAssignment,
    assignmentCountForProgram,
  };
}
