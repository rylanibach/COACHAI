import type { Program, ProgramDay } from '../models';

export function makeDayKey(weekNumber: number, dayNumber: number): string {
  return `w${weekNumber}d${dayNumber}`;
}

interface DayResult {
  weekNumber: number;
  dayNumber: number;
  dayKey: string;
}

/**
 * Given a program start date and a reference "today", returns the week number,
 * day number, and day key for today's session — or null if it's a rest day or
 * the program has ended.
 */
export function computeTodayDayKey(
  startDate: Date,
  program: Program,
  today: Date = new Date()
): DayResult | null {
  // Use UTC dates to avoid timezone issues
  const startMs = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());

  const elapsedDays = Math.floor((todayMs - startMs) / 86400000);
  if (elapsedDays < 0) return null;

  const weekIndex = Math.floor(elapsedDays / 7);
  if (weekIndex >= program.durationWeeks) return null;

  const weekNumber = weekIndex + 1;
  const daySlot = (elapsedDays % 7) + 1;

  const week = program.weeks.find((w) => w.weekNumber === weekNumber);
  if (!week) return null;

  const day = week.days.find((d) => d.dayNumber === daySlot);
  if (!day) return null;

  return { weekNumber, dayNumber: day.dayNumber, dayKey: makeDayKey(weekNumber, day.dayNumber) };
}

/**
 * Returns the ProgramDay for today, or null if rest day / program ended.
 */
export function computeTodayDay(
  startDate: Date,
  program: Program,
  today: Date = new Date()
): ProgramDay | null {
  const result = computeTodayDayKey(startDate, program, today);
  if (!result) return null;
  const week = program.weeks.find((w) => w.weekNumber === result.weekNumber);
  return week?.days.find((d) => d.dayNumber === result.dayNumber) ?? null;
}
