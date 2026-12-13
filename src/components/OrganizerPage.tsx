import { useEffect, useState } from 'react';
import type { EventDetails } from '../event.ts';
import { formatEventDate } from '../formatEventDate.ts';
import { loadSignups, storageKey, type Signup } from '../signups.ts';

type Props = {
  event: EventDetails;
};

function formatSignedUpAt(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  return when.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function OrganizerPage({ event }: Props) {
  const key = storageKey(event);
  const [signups, setSignups] = useState<Signup[]>(() => loadSignups(key));

  useEffect(() => {
    document.title = 'Sign-ups – organizer';
  }, []);

  // Refresh when someone signs up in another tab of this browser.
  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key === key || e.key === null) setSignups(loadSignups(key));
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key]);

  const placesLeft = Math.max(event.places - signups.length, 0);

  return (
    <main className="organizer">
      <p>
        <a href="/">← Back to the event page</a>
      </p>
      <h1>Sign-ups</h1>
      <p>
        <strong>{event.name}</strong> · {formatEventDate(event.date, event.time)} · {event.place}
      </p>

      <p className="counter" aria-label="Sign-up counter">
        <strong>{signups.length}</strong> of {event.places} places taken · {placesLeft} left
      </p>

      {signups.length === 0 ? (
        <p>No one has signed up yet.</p>
      ) : (
        <table className="signup-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Name</th>
              <th scope="col">Email address</th>
              <th scope="col">Signed up</th>
            </tr>
          </thead>
          <tbody>
            {signups.map((s, i) => (
              <tr key={s.email}>
                <td>{i + 1}</td>
                <td>{s.name}</td>
                <td>{s.email}</td>
                <td>{formatSignedUpAt(s.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="note">Sign-ups are saved only in this browser on this device.</p>
    </main>
  );
}
