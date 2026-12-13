import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeSupabase } from '../test/fakeSupabase.ts';

const holder = vi.hoisted(() => ({ fake: null as unknown as FakeSupabase }));
vi.mock('../supabase.ts', async () => {
  const { createFakeSupabase } = await import('../test/fakeSupabase.ts');
  holder.fake = createFakeSupabase();
  return { supabase: holder.fake.client, eventId: 'event-1' };
});

import AuthForm, { SignedInBar } from './AuthForm.tsx';

type AuthMock = Record<'signInWithPassword' | 'signUp' | 'signOut', ReturnType<typeof vi.fn>>;
const auth = () => (holder.fake.client as { auth: AuthMock }).auth;

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AuthForm', () => {
  it('signs in with email and password', async () => {
    render(<AuthForm />);
    fill(' ann@example.com ', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(auth().signInWithPassword).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'secret123' }),
    );
  });

  it('shows a friendly message for a wrong password', async () => {
    auth().signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'Invalid login credentials' } });
    render(<AuthForm />);
    fill('ann@example.com', 'wrong-pass');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email address or password.');
  });

  it('checks the email and password before sending anything', () => {
    render(<AuthForm />);
    fill('not-an-email', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('valid email address');

    fill('ann@example.com', '123');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('at least 6 characters');
    expect(auth().signInWithPassword).not.toHaveBeenCalled();
  });

  it('creates an account and asks to confirm the email', async () => {
    render(<AuthForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument();

    fill('ann@example.com', 'secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Check your email');
    expect(auth().signUp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ann@example.com', password: 'secret123' }),
    );
  });
});

describe('SignedInBar', () => {
  it('shows who is signed in and signs out', () => {
    render(<SignedInBar user={{ id: 'u1', email: 'ann@example.com' }} />);
    expect(screen.getByText('ann@example.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(auth().signOut).toHaveBeenCalled();
  });
});
