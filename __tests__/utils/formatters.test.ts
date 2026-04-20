import { formatDate, formatTime, formatCurrency, formatDuration, truncateText } from '../../src/utils/formatters';

describe('formatters', () => {
  describe('formatDate', () => {
    it('should format a date as "Jan 15, 2026"', () => {
      const date = new Date(2026, 0, 15);
      expect(formatDate(date)).toBe('Jan 15, 2026');
    });
  });

  describe('formatTime', () => {
    it('should format time as "2:30 PM"', () => {
      const date = new Date(2026, 0, 15, 14, 30);
      expect(formatTime(date)).toBe('2:30 PM');
    });
  });

  describe('formatCurrency', () => {
    it('should format a number as USD currency', () => {
      expect(formatCurrency(15000)).toBe('$150.00');
    });

    it('should handle zero', () => {
      expect(formatCurrency(0)).toBe('$0.00');
    });
  });

  describe('formatDuration', () => {
    it('should format 60 minutes as "1h"', () => {
      expect(formatDuration(60)).toBe('1h');
    });

    it('should format 90 minutes as "1h 30m"', () => {
      expect(formatDuration(90)).toBe('1h 30m');
    });

    it('should format 30 minutes as "30m"', () => {
      expect(formatDuration(30)).toBe('30m');
    });
  });

  describe('truncateText', () => {
    it('should truncate text longer than maxLength', () => {
      expect(truncateText('Hello World', 5)).toBe('Hello...');
    });

    it('should not truncate text shorter than maxLength', () => {
      expect(truncateText('Hello', 10)).toBe('Hello');
    });
  });
});
