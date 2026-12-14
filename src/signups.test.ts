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

describe('email address validation', () => {
  it.each([
    'bob@example.com',
    'first.last@example.com',
    'name+tag@mail.example.org',
    'BOB@EXAMPLE.COM',
    '  bob@example.com  ',
    'a@b.co',
  ])('accepts %j', (email) => {
    expect(validateSignup('Bob', email, []).email).toBeUndefined();
  });

  it.each([
    'bob',
    'bob@',
    '@example.com',
    'bob@example',
    'bob.example.com',
    'bobexample.com',
    'bob@@example.com',
    'bob@exa mple.com',
    'bob smith@example.com',
    'bob@.com',
  ])('rejects %j', (email) => {
    expect(validateSignup('Bob', email, []).email).toBe(
      'Please enter a valid email address, like name@example.com.',
    );
  });

  it('treats only spaces as an empty email', () => {
    expect(validateSignup('Bob', '    ', []).email).toBe('Please enter your email address.');
  });

  it('spots a duplicate even when the saved one has capitals and the new one has spaces', () => {
    expect(validateSignup('Ann', 'ann@example.com', [ann]).email).toBe(
      'This email address is already signed up.',
    );
  });

  it('does not treat a similar but different email as a duplicate', () => {
    expect(validateSignup('Ann', 'ann2@example.com', [ann]).email).toBeUndefined();
  });

  it('reports both problems at once when name and email are wrong', () => {
    expect(validateSignup('', 'nope', [])).toEqual({
      name: 'Please enter your name.',
      email: 'Please enter a valid email address, like name@example.com.',
    });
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
