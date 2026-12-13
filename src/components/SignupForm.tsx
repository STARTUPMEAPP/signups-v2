import { useState, type FormEvent } from 'react';
import { validateSignup, type Signup, type SignupErrors } from '../signups.ts';

type Props = {
  signups: Signup[];
  isFull: boolean;
  onSignup: (signup: Signup) => void;
};

export default function SignupForm({ signups, isFull, onSignup }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<SignupErrors>({});
  const [thanks, setThanks] = useState('');

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isFull) return;

    const found = validateSignup(name, email, signups);
    setErrors(found);
    if (found.name || found.email) {
      setThanks('');
      return;
    }

    const cleanName = name.trim();
    onSignup({
      name: cleanName,
      email: email.trim(),
      createdAt: new Date().toISOString(),
    });
    setThanks(`Thanks, ${cleanName}! You're signed up.`);
    setName('');
    setEmail('');
  }

  return (
    <section aria-labelledby="signup-heading">
      <h2 id="signup-heading">Sign up</h2>

      {thanks && (
        <p className="message success" role="status">
          {thanks}
        </p>
      )}

      <form className="signup-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="signup-name">Name</label>
        <input
          id="signup-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isFull}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'signup-name-error' : undefined}
        />
        {errors.name && (
          <p id="signup-name-error" className="field-error">
            {errors.name}
          </p>
        )}

        <label htmlFor="signup-email">Email address</label>
        <input
          id="signup-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isFull}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'signup-email-error' : undefined}
        />
        {errors.email && (
          <p id="signup-email-error" className="field-error">
            {errors.email}
          </p>
        )}

        {isFull ? (
          <p className="message full">No places left</p>
        ) : (
          <button type="submit">Sign up</button>
        )}
      </form>
    </section>
  );
}
