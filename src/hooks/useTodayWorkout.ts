import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDoc,
  doc,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '@/src/services/firebase';
import type { Program, ProgramAssignment, ProgramDay } from '@/src/models';
import { computeTodayDayKey, computeTodayDay, makeDayKey } from '@/src/utils/programDay';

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

export interface TodayWorkout {
  assignment: ProgramAssignment | null;
  program: Program | null;
  todayDayKey: string | null;
  todayDay: ProgramDay | null;
  isRestDay: boolean;
  weekNumber: number;
  loading: boolean;
}

export function useTodayWorkout(athleteId: string): TodayWorkout {
  const [state, setState] = useState<TodayWorkout>({
    assignment: null,
    program: null,
    todayDayKey: null,
    todayDay: null,
    isRestDay: false,
    weekNumber: 1,
    loading: true,
  });

  useEffect(() => {
    if (!athleteId) {
      setState((prev) => ({ ...prev, loading: false }));
      return;
    }
    const db = getDb();

    const unsubscribe = onSnapshot(
      query(
        collection(db, 'programAssignments'),
        where('clientId', '==', athleteId),
        where('status', '==', 'active')
      ),
      async (snap) => {
        if (snap.empty) {
          setState({
            assignment: null,
            program: null,
            todayDayKey: null,
            todayDay: null,
            isRestDay: false,
            weekNumber: 1,
            loading: false,
          });
          return;
        }
        const assignment = fromFirestore<ProgramAssignment>(snap.docs[0]);

        // Fetch the program template
        const programSnap = await getDoc(doc(db, 'programs', assignment.programId));
        if (!programSnap.exists()) {
          setState({
            assignment: null,
            program: null,
            todayDayKey: null,
            todayDay: null,
            isRestDay: false,
            weekNumber: 1,
            loading: false,
          });
          return;
        }
        const program = fromFirestore<Program>(programSnap);

        const startDate = assignment.startDate instanceof Date
          ? assignment.startDate
          : new Date(assignment.startDate as unknown as string);

        const today = new Date();
        const result = computeTodayDayKey(startDate, program, today);

        // Check if program has ended
        const startMs = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
        const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
        const elapsedDays = Math.floor((todayMs - startMs) / 86400000);
        const programEnded = elapsedDays >= program.durationWeeks * 7;

        if (programEnded) {
          setState({
            assignment: null,
            program: null,
            todayDayKey: null,
            todayDay: null,
            isRestDay: false,
            weekNumber: 1,
            loading: false,
          });
          return;
        }

        const todayDay = result ? computeTodayDay(startDate, program, today) : null;
        const weekNumber = result?.weekNumber ?? Math.floor(elapsedDays / 7) + 1;
        const todayDayKey = result ? makeDayKey(result.weekNumber, result.dayNumber) : null;
        const isRestDay = !result;

        setState({
          assignment,
          program,
          todayDayKey,
          todayDay,
          isRestDay,
          weekNumber,
          loading: false,
        });
      },
      (err) => {
        console.error('useTodayWorkout error:', err);
        setState((prev) => ({ ...prev, loading: false }));
      }
    );

    return unsubscribe;
  }, [athleteId]);

  return state;
}
