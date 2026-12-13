import { describe, expect, it } from 'vitest';
import { loadSignups, saveSignups, validateSignup, type Signup } from './signups.ts';

const ann: Signup = { name: 'Ann', email: 'Ann@Example.com', createdAt: '2027-01-01T10:00:00.000Z' };

describe('validateSignup', () => {
  it('accepts a name and a valid email', () => {
    expect(validateSignup('Bob', 'bob@example.com', [ann])).toEqual({});
  });

  it('asks for a name when it is empty or only spaces', () => {
    expect(validateSignup('   ', 'bob@example.com', []).name).toBe('Please enter your name.');
  });

  it('asks for an email when it is empty', () => {
    expect(validateSignup('Bob', '', []).email).toBe('Please enter your email address.');
  });

  it('rejects an email that does not look right', () => {
    for (const bad of ['bob', 'bob@', 'bob@example', 'bob @example.com']) {
      expect(validateSignup('Bob', bad, []).email).toMatch(/valid email/);
    }
  });

  it('rejects an email that is already signed up, ignoring letter case and spaces', () => {
    expect(validateSignup('Ann', '  ann@example.COM ', [ann]).email).toBe(
      'This email address is already signed up.',
    );
  });
});

describe('loadSignups / saveSignups', () => {
  it('gives an empty list when nothing is saved', () => {
    expect(loadSignups('test')).toEqual([]);
  });

  it('reads back what was saved', () => {
    saveSignups('test', [ann]);
    expect(loadSignups('test')).toEqual([ann]);
  });

  it('gives an empty list when the saved data is damaged', () => {
    localStorage.setItem('test', '{not json');
    expect(loadSignups('test')).toEqual([]);
    localStorage.setItem('test', '"just a string"');
    expect(loadSignups('test')).toEqual([]);
  });

  it('skips saved entries that are incomplete', () => {
    localStorage.setItem('test', JSON.stringify([ann, { name: 'No email' }, null]));
    expect(loadSignups('test')).toEqual([ann]);
  });
});
