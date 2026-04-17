import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  or,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { Appointment, AppointmentStatus } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): Appointment {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as unknown as Appointment;
}

/** Appointments where the user is coach OR athlete */
export function useAppointments(userId: string, role: 'coach' | 'athlete') {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const db = getDb();
    const field = role === 'coach' ? 'coachId' : 'athleteId';
    const q = query(
      collection(db, 'appointments'),
      where(field, '==', userId),
      orderBy('date', 'asc'),
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setAppointments(snap.docs.map(fromFirestore));
      setLoading(false);
    }, () => setLoading(false));

    return unsubscribe;
  }, [userId, role]);

  const upcoming = appointments.filter(
    (a) => a.status === 'scheduled' && a.date >= new Date()
  );
  const past = appointments.filter(
    (a) => a.status === 'completed' || a.date < new Date()
  );

  const createAppointment = useCallback(async (params: Omit<Appointment, 'id' | 'createdAt'>) => {
    const db = getDb();
    await addDoc(collection(db, 'appointments'), {
      ...params,
      createdAt: serverTimestamp(),
    });
  }, []);

  const updateAppointmentStatus = useCallback(async (id: string, status: AppointmentStatus) => {
    const db = getDb();
    await updateDoc(doc(db, 'appointments', id), { status });
  }, []);

  const deleteAppointment = useCallback(async (id: string) => {
    const db = getDb();
    await deleteDoc(doc(db, 'appointments', id));
  }, []);

  return { appointments, upcoming, past, loading, createAppointment, updateAppointmentStatus, deleteAppointment };
}
