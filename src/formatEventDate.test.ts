import { describe, expect, it } from 'vitest';
import { formatEventDate, formatEventDateTime } from './formatEventDate.ts';

describe('formatEventDate', () => {
  it('writes the date and an evening time in English', () => {
    expect(formatEventDate('2027-03-14', '18:00')).toBe('Sunday, March 14, 2027 at 6:00 PM');
  });

  it('keeps minutes and morning times', () => {
    expect(formatEventDate('2027-01-05', '09:30')).toBe('Tuesday, January 5, 2027 at 9:30 AM');
  });
});

describe('formatEventDateTime', () => {
  it('writes a stored date-time in the visitor\'s time zone', () => {
    const iso = new Date(2027, 2, 14, 18, 0).toISOString();
    expect(formatEventDateTime(iso)).toBe('Sunday, March 14, 2027 at 6:00 PM');
  });

  it('gives an empty text for a broken date', () => {
    expect(formatEventDateTime('not a date')).toBe('');
  });
});
