import { describe, expect, it } from 'vitest';
import { placesLeft } from './placesLeft.ts';

describe('placesLeft', () => {
  it('lowers the free places by one after a normal sign-up', () => {
    expect(placesLeft(10, 1)).toBe(9);
  });

  it('shows one free place when only the last place is left', () => {
    expect(placesLeft(10, 9)).toBe(1);
  });

  it('shows zero free places when the event is full', () => {
    expect(placesLeft(10, 10)).toBe(0);
  });

  it('shows zero, not a negative number, when there are more sign-ups than places', () => {
    expect(placesLeft(10, 12)).toBe(0);
  });
});
