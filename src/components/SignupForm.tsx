import { useState, type FormEvent } from 'react';
import { validateFirstName } from '../registrations.ts';

type Props = {
  /** When full, the form offers the waiting list instead of a place. */
  isFull: boolean;
  /** Saves the sign-up. Resolves to an error message, or '' when it worked. */
  onSignup: (firstName: string) => Promise<string>;
};

export default function SignupForm({ isFull, onSignup }: Props) {
  const [firstName, setFirstName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const problem = validateFirstName(firstName);
    setError(problem);
    if (problem) return;

    setBusy(true);
    try {
      const saveError = await onSignup(firstName.trim());
      setError(saveError);
      if (!saveError) setFirstName('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="signup-heading">
      <h2 id="signup-heading">Sign up</h2>

      <form className="signup-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="signup-first-name">First name</label>
        <input
          id="signup-first-name"
          type="text"
          autoComplete="given-name"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'signup-first-name-error' : undefined}
        />
        {error && (
          <p id="signup-first-name-error" className="field-error">
            {error}
          </p>
        )}

        {isFull && <p className="message full">No places left. You can join the waiting list.</p>}
        <button type="submit" disabled={busy}>
          {isFull ? 'Join the waiting list' : 'Sign up'}
        </button>
      </form>
    </section>
  );
}
