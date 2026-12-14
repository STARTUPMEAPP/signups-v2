import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../auth.ts';
import { formatEventDateTime } from '../formatEventDate.ts';
import { placesLeft as countPlacesLeft } from '../placesLeft.ts';
import {
  cancelRegistration,
  loadEvent,
  myRegistration,
  register,
  seatsTaken,
  type EventInfo,
  type Registration,
} from '../registrations.ts';
import AuthForm, { SignedInBar } from './AuthForm.tsx';
import SignupForm from './SignupForm.tsx';

type Props = {
  eventId: string;
};

type Loaded =
  | { state: 'loading' }
  | { state: 'missing'; message: string }
  | { state: 'ready'; event: EventInfo };

export function formatSignedUpAt(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  return when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function EventPage({ eventId }: Props) {
  const { loading: sessionLoading, user } = useSession();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [taken, setTaken] = useState(0);
  const [mine, setMine] = useState<Registration | null>(null);
  const [thanks, setThanks] = useState('');
  const [cancelError, setCancelError] = useState('');

  const refreshCount = useCallback(async () => {
    try {
      setTaken(await seatsTaken(eventId));
    } catch {
      // Keep the last known number.
    }
  }, [eventId]);

  useEffect(() => {
    let active = true;
    if (!eventId) {
      setLoaded({ state: 'missing', message: 'No event has been set up yet.' });
      return;
    }
    Promise.all([loadEvent(eventId), seatsTaken(eventId)])
      .then(([event, count]) => {
        if (!active) return;
        if (!event) setLoaded({ state: 'missing', message: 'This event could not be found.' });
        else {
          setLoaded({ state: 'ready', event });
          setTaken(count);
        }
      })
      .catch(() => {
        if (active) setLoaded({ state: 'missing', message: 'The event could not be loaded. Please try again later.' });
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  useEffect(() => {
    let active = true;
    setMine(null);
    setThanks('');
    if (!user || !eventId) return;
    myRegistration(eventId, user.id)
      .then((found) => {
        if (active) setMine(found);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [eventId, user]);

  if (loaded.state === 'loading') {
    return (
      <main>
        <p>Loading…</p>
      </main>
    );
  }
  if (loaded.state === 'missing') {
    return (
      <main>
        <p>{loaded.message}</p>
      </main>
    );
  }

  const { event } = loaded;
  const placesLeft = countPlacesLeft(event.seatLimit, taken);

  async function handleSignup(firstName: string): Promise<string> {
    try {
      const saved = await register(event.id, firstName);
      setMine(saved);
      setThanks(
        saved.status === 'waiting'
          ? `Thanks, ${saved.firstName}! The event is full, so you're on the waiting list.`
          : `Thanks, ${saved.firstName}! You're signed up.`,
      );
      await refreshCount();
      return '';
    } catch (err) {
      await refreshCount();
      return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
    }
  }

  async function handleCancel() {
    if (!mine) return;
    setCancelError('');
    try {
      await cancelRegistration(mine.id);
      setMine(null);
      setThanks('');
      await refreshCount();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  }

  return (
    <main>
      <h1>{event.title}</h1>
      <dl className="event-facts">
        <dt>When</dt>
        <dd>{formatEventDateTime(event.date)}</dd>
        {event.place && (
          <>
            <dt>Where</dt>
            <dd>{event.place}</dd>
          </>
        )}
        <dt>Places</dt>
        <dd>
          {placesLeft} of {event.seatLimit} left
        </dd>
      </dl>
      <p className="description">{event.description}</p>

      {sessionLoading ? null : !user ? (
        <AuthForm intro="Sign in or create an account to sign up." />
      ) : (
        <>
          <SignedInBar user={user} />
          {user.id === event.organizerId && (
            <p>
              <a href="/organizer">See the list of sign-ups</a>
            </p>
          )}

          {mine ? (
            <section aria-labelledby="my-signup-heading">
              <h2 id="my-signup-heading">Your sign-up</h2>
              {thanks && (
                <p className="message success" role="status">
                  {thanks}
                </p>
              )}
              {mine.status === 'waiting' ? (
                <p>
                  You're on the waiting list as <strong>{mine.firstName}</strong> (since{' '}
                  {formatSignedUpAt(mine.signedUpAt)}). If someone cancels, you'll get their place automatically.
                </p>
              ) : (
                <p>
                  You're signed up as <strong>{mine.firstName}</strong> (since {formatSignedUpAt(mine.signedUpAt)}).
                </p>
              )}
              <button type="button" className="secondary-button" onClick={() => void handleCancel()}>
                {mine.status === 'waiting' ? 'Leave the waiting list' : 'Cancel my sign-up'}
              </button>
              {cancelError && <p className="field-error">{cancelError}</p>}
            </section>
          ) : (
            <SignupForm isFull={placesLeft === 0} onSignup={handleSignup} />
          )}
        </>
      )}

      <p>
        Places left: {placesLeft} of {event.seatLimit}
      </p>
    </main>
  );
}
