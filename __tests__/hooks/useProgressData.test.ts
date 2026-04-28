jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({})),
}));
jest.mock('firebase/auth', () => ({
  initializeAuth: jest.fn(() => ({})),
  getReactNativePersistence: jest.fn(() => ({})),
  onAuthStateChanged: jest.fn(),
}));
jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn(),
  onSnapshot: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  Timestamp: class MockTimestamp {
    toDate() { return new Date(); }
    static now() { return new (this as unknown as new () => typeof MockTimestamp)(); }
  },
}));
jest.mock('expo-secure-store');
jest.mock('../../src/services/firebase', () => ({
  getDb: jest.fn(() => ({})),
}));

import { computeVolumePoints } from '@/src/hooks/useProgressData';
import type { WorkoutLog } from '@/src/models';

function makeWorkout(dateIso: string, reps: number, weight: number): WorkoutLog {
  return {
    id: `w-${dateIso}`,
    athleteId: 'a1',
    date: new Date(dateIso),
    title: 'Test',
    exercises: [{ name: 'Squat', sets: [{ reps, weight, completed: true }] }],
    notes: '',
    durationMinutes: 30,
    createdAt: new Date(dateIso),
  };
}

describe('computeVolumePoints', () => {
  it('returns empty array for no workouts', () => {
    expect(computeVolumePoints([])).toEqual([]);
  });

  it('computes volume for a single workout', () => {
    const workouts = [makeWorkout('2026-04-07', 10, 100)]; // 10 reps × 100kg = 1000
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(1);
    expect(points[0].value).toBe(1000);
  });

  it('sums sets across exercises in one workout', () => {
    const w = makeWorkout('2026-04-07', 0, 0);
    w.exercises = [
      { name: 'Squat', sets: [{ reps: 5, weight: 100, completed: true }, { reps: 5, weight: 100, completed: true }] },
      { name: 'Bench', sets: [{ reps: 8, weight: 60, completed: true }] },
    ];
    // 5×100 + 5×100 + 8×60 = 500+500+480 = 1480
    const points = computeVolumePoints([w]);
    expect(points[0].value).toBe(1480);
  });

  it('groups workouts in the same ISO week together', () => {
    // Mon and Thu of same week
    const workouts = [
      makeWorkout('2026-04-06', 10, 100), // Mon Apr 6
      makeWorkout('2026-04-09', 10, 50),  // Thu Apr 9 — same week
    ];
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(1);
    expect(points[0].value).toBe(1000 + 500); // 1500
  });

  it('produces separate points for different weeks', () => {
    const workouts = [
      makeWorkout('2026-04-06', 10, 100), // Week 1
      makeWorkout('2026-04-13', 10, 100), // Week 2
    ];
    const points = computeVolumePoints(workouts);
    expect(points).toHaveLength(2);
  });

  it('returns points sorted ascending by date', () => {
    const workouts = [
      makeWorkout('2026-04-13', 5, 100),
      makeWorkout('2026-04-06', 10, 100),
    ];
    const points = computeVolumePoints(workouts);
    expect(points[0].date.getTime()).toBeLessThan(points[1].date.getTime());
  });

  it('treats undefined reps and weight as 0', () => {
    const w = makeWorkout('2026-04-07', 0, 0);
    w.exercises = [{ name: 'Plank', sets: [{ completed: true }] }];
    const points = computeVolumePoints([w]);
    expect(points[0].value).toBe(0);
  });
});
