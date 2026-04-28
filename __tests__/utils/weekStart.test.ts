import { getWeekStart } from '@/src/utils/weekStart';

describe('getWeekStart', () => {
  it('returns Monday midnight UTC for a Monday input', () => {
    const monday = new Date('2026-04-27T12:00:00Z');
    expect(getWeekStart(monday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
  });

  it('returns the previous Monday for a Wednesday input', () => {
    const wednesday = new Date('2026-04-29T08:00:00Z');
    expect(getWeekStart(wednesday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
  });

  it('returns the previous Monday for a Sunday input', () => {
    const sunday = new Date('2026-05-03T18:00:00Z');
    expect(getWeekStart(sunday).toISOString()).toBe('2026-04-27T00:00:00.000Z');
  });

  it('returns midnight UTC regardless of input time', () => {
    const saturday = new Date('2026-05-02T23:59:59Z');
    const result = getWeekStart(saturday);
    expect(result.getUTCHours()).toBe(0);
    expect(result.getUTCMinutes()).toBe(0);
    expect(result.getUTCSeconds()).toBe(0);
    expect(result.toISOString()).toBe('2026-04-27T00:00:00.000Z');
  });

  it('returns the same Monday for every day in a given week', () => {
    const expected = '2026-04-27T00:00:00.000Z';
    const days = [
      '2026-04-27T00:00:00Z',
      '2026-04-28T10:00:00Z',
      '2026-04-29T10:00:00Z',
      '2026-04-30T10:00:00Z',
      '2026-05-01T10:00:00Z',
      '2026-05-02T10:00:00Z',
      '2026-05-03T10:00:00Z',
    ];
    for (const d of days) {
      expect(getWeekStart(new Date(d)).toISOString()).toBe(expected);
    }
  });
});
