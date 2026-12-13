// Who is signed in. Sign-in itself is done by Supabase (email + password).
import { useEffect, useState } from 'react';
import { supabase } from './supabase.ts';

export type SignedInUser = { id: string; email: string };

export type SessionState = { loading: boolean; user: SignedInUser | null };

type MaybeSession = { user: { id: string; email?: string | null } } | null;

function toUser(session: MaybeSession): SignedInUser | null {
  return session ? { id: session.user.id, email: session.user.email ?? '' } : null;
}

/** The signed-in person (or null), kept up to date when they sign in or out. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ loading: true, user: null });

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ loading: false, user: toUser(data.session) });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ loading: false, user: toUser(session) });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}

/** Turns a sign-in error into a short message for people. */
export function friendlyAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return 'Wrong email address or password.';
  if (text.includes('email not confirmed')) {
    return 'Please confirm your email address first. Check your inbox for the message from us.';
  }
  if (text.includes('already registered')) return 'There is already an account with this email address. Please sign in.';
  if (text.includes('password')) return 'Please choose a password with at least 6 characters.';
  if (text.includes('rate limit')) return 'Too many tries. Please wait a minute and try again.';
  return 'Something went wrong. Please try again.';
}

export async function signIn(email: string, password: string): Promise<string> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? friendlyAuthError(error.message) : '';
}

/** Creates an account. Returns an error, or a note to check email when confirmation is needed. */
export async function signUp(
  email: string,
  password: string,
): Promise<{ error: string; needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (error) return { error: friendlyAuthError(error.message), needsConfirmation: false };
  return { error: '', needsConfirmation: !data.session };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
