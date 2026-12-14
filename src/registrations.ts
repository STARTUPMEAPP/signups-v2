// Talking to the database: the event, the number of places taken, and sign-ups.
// When the event is full, the database puts new sign-ups on a waiting list
// (status 'waiting') and moves them up when a place frees.
// What each person may read or change is decided by the database rules (RLS),
// see supabase/migrations.
import { supabase } from './supabase.ts';

export type EventInfo = {
  id: string;
  title: string;
  description: string;
  /** Date and start time, ISO date-time */
  date: string;
  place: string;
  seatLimit: number;
  organizerId: string;
};

/** confirmed = has a place; waiting = on the waiting list (set by the database). */
export type RegistrationStatus = 'confirmed' | 'waiting';

export type Registration = {
  id: string;
  eventId: string;
  userId: string;
  firstName: string;
  /** When the person signed up, ISO date-time */
  signedUpAt: string;
  status: RegistrationStatus;
};

type EventRow = {
  id: string;
  title: string;
  description: string;
  date: string;
  place: string;
  seat_limit: number;
  organizer_id: string;
};

type RegistrationRow = {
  id: string;
  event_id: string;
  user_id: string;
  first_name: string;
  signed_up_at: string;
  status: string;
};

const EVENT_COLUMNS = 'id, title, description, date, place, seat_limit, organizer_id';
const REGISTRATION_COLUMNS = 'id, event_id, user_id, first_name, signed_up_at, status';

export const MAX_FIRST_NAME_LENGTH = 100;

/** Checks the first name. Returns an error message, or an empty string when it is fine. */
export function validateFirstName(firstName: string): string {
  const clean = firstName.trim();
  if (!clean) return 'Please enter your first name.';
  if (clean.length > MAX_FIRST_NAME_LENGTH) {
    return `Please use at most ${MAX_FIRST_NAME_LENGTH} characters.`;
  }
  return '';
}

/** Turns a database error into a short message for people. */
export function friendlyError(error: { code?: string; message?: string }): string {
  if (error.message?.includes('Event is full')) return 'Sorry, there are no places left.';
  if (error.code === '23505') return 'You are already signed up for this event.';
  return 'Something went wrong. Please try again.';
}

function toEvent(row: EventRow): EventInfo {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    date: row.date,
    place: row.place,
    seatLimit: row.seat_limit,
    organizerId: row.organizer_id,
  };
}

function toRegistration(row: RegistrationRow): Registration {
  return {
    id: row.id,
    eventId: row.event_id,
    userId: row.user_id,
    firstName: row.first_name,
    signedUpAt: row.signed_up_at,
    status: row.status === 'waiting' ? 'waiting' : 'confirmed',
  };
}

/** Reads one event. Gives null when there is no event with this id. */
export async function loadEvent(eventId: string): Promise<EventInfo | null> {
  if (!eventId) return null;
  const { data, error } = await supabase
    .from('events')
    .select(EVENT_COLUMNS)
    .eq('id', eventId)
    .maybeSingle<EventRow>();
  if (error) throw new Error(friendlyError(error));
  return data ? toEvent(data) : null;
}

/** How many places are taken by confirmed sign-ups (a number only; works for everyone). */
export async function seatsTaken(eventId: string): Promise<number> {
  const { data, error } = await supabase.rpc('seats_taken', { p_event_id: eventId });
  if (error) throw new Error(friendlyError(error));
  return typeof data === 'number' ? data : 0;
}

/** The signed-in person's own sign-up for this event, or null. */
export async function myRegistration(eventId: string, userId: string): Promise<Registration | null> {
  const { data, error } = await supabase
    .from('registrations')
    .select(REGISTRATION_COLUMNS)
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle<RegistrationRow>();
  if (error) throw new Error(friendlyError(error));
  return data ? toRegistration(data) : null;
}

/** Signs the signed-in person up. The database sets who and when. */
export async function register(eventId: string, firstName: string): Promise<Registration> {
  const { data, error } = await supabase
    .from('registrations')
    .insert({ event_id: eventId, first_name: firstName.trim() })
    .select(REGISTRATION_COLUMNS)
    .single<RegistrationRow>();
  if (error) throw new Error(friendlyError(error));
  return toRegistration(data);
}

/** Cancels one of the signed-in person's own sign-ups. */
export async function cancelRegistration(registrationId: string): Promise<void> {
  const { error } = await supabase.from('registrations').delete().eq('id', registrationId);
  if (error) throw new Error(friendlyError(error));
}

/** All sign-ups the signed-in person may see for this event, oldest first. */
export async function listRegistrations(eventId: string): Promise<Registration[]> {
  const { data, error } = await supabase
    .from('registrations')
    .select(REGISTRATION_COLUMNS)
    .eq('event_id', eventId)
    .order('signed_up_at', { ascending: true })
    .returns<RegistrationRow[]>();
  if (error) throw new Error(friendlyError(error));
  return (data ?? []).map(toRegistration);
}
