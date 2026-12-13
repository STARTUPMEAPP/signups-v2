import { useState, type FormEvent } from 'react';
import { signIn, signOut, signUp, type SignedInUser } from '../auth.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Props = {
  /** Text above the form, e.g. why the person should sign in. */
  intro?: string;
};

/** Sign in, or create an account, with email address and password. */
export default function AuthForm({ intro }: Props) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignUp = mode === 'sign-up';

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice('');

    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address, like name@example.com.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Please enter a password with at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }

    setError('');
    setBusy(true);
    try {
      if (isSignUp) {
        const result = await signUp(email, password);
        if (result.error) setError(result.error);
        else if (result.needsConfirmation) {
          setNotice('Check your email to finish creating your account, then sign in here.');
          setMode('sign-in');
          setPassword('');
        }
      } else {
        const message = await signIn(email, password);
        if (message) setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(isSignUp ? 'sign-in' : 'sign-up');
    setError('');
    setNotice('');
  }

  return (
    <section aria-labelledby="auth-heading">
      <h2 id="auth-heading">{isSignUp ? 'Create an account' : 'Sign in'}</h2>
      {intro && <p>{intro}</p>}

      {notice && (
        <p className="message success" role="status">
          {notice}
        </p>
      )}

      <form className="signup-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="auth-email">Email address</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="auth-password">Password</label>
        <input
          id="auth-password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy}>
          {isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <p>
        {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
        <button type="button" className="link-button" onClick={switchMode}>
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </section>
  );
}

/** "Signed in as … · Sign out" */
export function SignedInBar({ user }: { user: SignedInUser }) {
  return (
    <p className="signed-in-bar">
      Signed in as <strong>{user.email}</strong> ·{' '}
      <button type="button" className="link-button" onClick={() => void signOut()}>
        Sign out
      </button>
    </p>
  );
}
