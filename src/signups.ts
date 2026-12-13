// Sign-ups: checking the form and saving in the browser (localStorage).
import type { EventDetails } from './event.ts';

export type Signup = {
  name: string;
  email: string;
  /** When the person signed up, ISO date-time */
  createdAt: string;
};

export type SignupErrors = {
  name?: string;
  email?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the form. Returns an empty object when everything is fine. */
export function validateSignup(name: string, email: string, existing: Signup[]): SignupErrors {
  const errors: SignupErrors = {};
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName) {
    errors.name = 'Please enter your name.';
  }

  if (!cleanEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address, like name@example.com.';
  } else if (existing.some((s) => s.email.toLowerCase() === cleanEmail)) {
    errors.email = 'This email address is already signed up.';
  }

  return errors;
}

/** Where this event's sign-ups are kept in the browser. */
export function storageKey(event: EventDetails): string {
  return `signups:${event.date}:${event.name}`;
}

/** Reads saved sign-ups. Missing or damaged data gives an empty list. */
export function loadSignups(key: string): Signup[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (s): s is Signup =>
        typeof s === 'object' &&
        s !== null &&
        typeof s.name === 'string' &&
        typeof s.email === 'string' &&
        typeof s.createdAt === 'string',
    );
  } catch {
    return [];
  }
}

export function saveSignups(key: string, signups: Signup[]): void {
  localStorage.setItem(key, JSON.stringify(signups));
}
