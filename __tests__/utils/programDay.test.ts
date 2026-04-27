import {
  computeTodayDayKey,
  computeTodayDay,
  makeDayKey,
} from '@/src/utils/programDay';
import type { Program } from '@/src/models';

const PROGRAM: Program = {
  id: 'p1',
  coachId: 'c1',
  name: 'Test Program',
  durationWeeks: 4,
  createdAt: new Date(),
  updatedAt: new Date(),
  weeks: [
    {
      weekNumber: 1,
      days: [
        { dayNumber: 1, label: 'Push', exercises: [] },
        { dayNumber: 3, label: 'Pull', exercises: [] },
        { dayNumber: 5, label: 'Legs', exercises: [] },
      ],
    },
    {
      weekNumber: 2,
      days: [
        { dayNumber: 1, label: 'Push 2', exercises: [] },
      ],
    },
  ],
};

describe('makeDayKey', () => {
  it('formats week and day numbers into a key', () => {
    expect(makeDayKey(1, 1)).toBe('w1d1');
    expect(makeDayKey(3, 5)).toBe('w3d5');
  });
});

describe('computeTodayDayKey', () => {
  it('returns w1d1 key on the start date (elapsed = 0)', () => {
    const startDate = new Date('2026-04-21T00:00:00Z'); // Monday
    const today = new Date('2026-04-21T12:00:00Z');
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toEqual({ weekNumber: 1, dayNumber: 1, dayKey: 'w1d1' });
  });

  it('returns null dayNumber on a rest day (no matching day)', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-22T12:00:00Z'); // elapsed = 1, daySlot = 2 (no day)
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toBeNull();
  });

  it('advances to week 2 after 7 elapsed days', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-28T12:00:00Z'); // elapsed = 7
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toEqual({ weekNumber: 2, dayNumber: 1, dayKey: 'w2d1' });
  });

  it('returns null when elapsed days exceed program duration', () => {
    const startDate = new Date('2026-04-01T00:00:00Z');
    const today = new Date('2026-05-10T12:00:00Z'); // >4 weeks
    const result = computeTodayDayKey(startDate, PROGRAM, today);
    expect(result).toBeNull();
  });
});

describe('computeTodayDay', () => {
  it('returns the matching ProgramDay when a session exists today', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-21T12:00:00Z');
    const day = computeTodayDay(startDate, PROGRAM, today);
    expect(day?.label).toBe('Push');
  });

  it('returns null on a rest day', () => {
    const startDate = new Date('2026-04-21T00:00:00Z');
    const today = new Date('2026-04-22T12:00:00Z');
    const day = computeTodayDay(startDate, PROGRAM, today);
    expect(day).toBeNull();
  });
});
