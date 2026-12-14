import { useEffect, useState } from 'react';
import { useSession } from '../auth.ts';
import { formatEventDateTime } from '../formatEventDate.ts';
import { placesLeft as countPlacesLeft } from '../placesLeft.ts';
import { listRegistrations, loadEvent, type EventInfo, type Registration } from '../registrations.ts';
import AuthForm, { SignedInBar } from './AuthForm.tsx';

type Props = {
  eventId: string;
};

type Loaded =
  | { state: 'loading' }
  | { state: 'missing'; message: string }
  | { state: 'ready'; event: EventInfo };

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

export default function OrganizerPage({ eventId }: Props) {
  const { loading: sessionLoading, user } = useSession();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [registrations, setRegistrations] = useState<Registration[] | null>(null);
  const [listError, setListError] = useState('');

  useEffect(() => {
    document.title = 'Sign-ups – organizer';
  }, []);

  useEffect(() => {
    let active = true;
    if (!eventId) {
      setLoaded({ state: 'missing', message: 'No event has been set up yet.' });
      return;
    }
    loadEvent(eventId)
      .then((event) => {
        if (!active) return;
        setLoaded(event ? { state: 'ready', event } : { state: 'missing', message: 'This event could not be found.' });
      })
      .catch(() => {
        if (active) setLoaded({ state: 'missing', message: 'The event could not be loaded. Please try again later.' });
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  const isOrganizer = loaded.state === 'ready' && user !== null && user.id === loaded.event.organizerId;

  useEffect(() => {
    let active = true;
    setRegistrations(null);
    setListError('');
    if (!isOrganizer) return;
    listRegistrations(eventId)
      .then((list) => {
        if (active) setRegistrations(list);
      })
      .catch((err: unknown) => {
        if (active) setListError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      });
    return () => {
      active = false;
    };
  }, [eventId, isOrganizer]);

  const back = (
    <p>
      <a href="/">← Back to the event page</a>
    </p>
  );

  if (sessionLoading || loaded.state === 'loading') {
    return (
      <main className="organizer">
        <p>Loading…</p>
      </main>
    );
  }

  if (loaded.state === 'missing') {
    return (
      <main className="organizer">
        {back}
        <p>{loaded.message}</p>
      </main>
    );
  }

  const { event } = loaded;

  if (!user) {
    return (
      <main className="organizer">
        {back}
        <h1>Sign-ups</h1>
        <AuthForm intro="Sign in as the organizer to see the list of sign-ups." />
      </main>
    );
  }

  if (!isOrganizer) {
    return (
      <main className="organizer">
        {back}
        <h1>Sign-ups</h1>
        <SignedInBar user={user} />
        <p>This page is only for the event's organizer.</p>
      </main>
    );
  }

  const confirmed = (registrations ?? []).filter((r) => r.status === 'confirmed');
  const waiting = (registrations ?? []).filter((r) => r.status === 'waiting');
  const count = confirmed.length;
  const placesLeft = countPlacesLeft(event.seatLimit, count);

  return (
    <main className="organizer">
      {back}
      <h1>Sign-ups</h1>
      <SignedInBar user={user} />
      <p>
        <strong>{event.title}</strong> · {formatEventDateTime(event.date)}
        {event.place && <> · {event.place}</>}
      </p>

      {listError ? (
        <p className="field-error">{listError}</p>
      ) : registrations === null ? (
        <p>Loading…</p>
      ) : (
        <>
          <p className="counter" aria-label="Sign-up counter">
            <strong>{count}</strong> of {event.seatLimit} places taken · {placesLeft} left
            {waiting.length > 0 && <> · {waiting.length} on the waiting list</>}
          </p>

          {count === 0 && waiting.length === 0 ? (
            <p>No one has signed up yet.</p>
          ) : (
            <SignupTable label="Confirmed sign-ups" list={confirmed} />
          )}

          {waiting.length > 0 && (
            <section aria-labelledby="waiting-heading">
              <h2 id="waiting-heading">Waiting list</h2>
              <p>In order: the first person here gets the next free place.</p>
              <SignupTable label="Waiting list" list={waiting} />
            </section>
          )}
        </>
      )}
    </main>
  );
}

function SignupTable({ label, list }: { label: string; list: Registration[] }) {
  return (
    <table className="signup-table" aria-label={label}>
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">First name</th>
          <th scope="col">Signed up</th>
        </tr>
      </thead>
      <tbody>
        {list.map((r, i) => (
          <tr key={r.id}>
            <td>{i + 1}</td>
            <td>{r.firstName}</td>
            <td>{formatSignedUpAt(r.signedUpAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
