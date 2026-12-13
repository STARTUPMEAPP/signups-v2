import { useState } from 'react';
import type { EventDetails } from '../event.ts';
import { formatEventDate } from '../formatEventDate.ts';
import { loadSignups, saveSignups, type Signup } from '../signups.ts';
import SignupForm from './SignupForm.tsx';

type Props = {
  event: EventDetails;
};

/** Where this event's sign-ups are kept in the browser. */
export function storageKey(event: EventDetails): string {
  return `signups:${event.date}:${event.name}`;
}

export default function EventPage({ event }: Props) {
  const key = storageKey(event);
  const [signups, setSignups] = useState<Signup[]>(() => loadSignups(key));

  const placesLeft = Math.max(event.places - signups.length, 0);

  function handleSignup(signup: Signup) {
    const next = [...signups, signup];
    saveSignups(key, next);
    setSignups(next);
  }

  return (
    <main>
      <h1>{event.name}</h1>
      <dl className="event-facts">
        <dt>When</dt>
        <dd>{formatEventDate(event.date, event.time)}</dd>
        <dt>Where</dt>
        <dd>{event.place}</dd>
        <dt>Places</dt>
        <dd>
          {placesLeft} of {event.places} left
        </dd>
      </dl>
      <p>{event.description}</p>

      <SignupForm signups={signups} isFull={placesLeft === 0} onSignup={handleSignup} />
    </main>
  );
}
