import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, type FakeSupabase } from '../test/fakeSupabase.ts';

const holder = vi.hoisted(() => ({ fake: null as unknown as FakeSupabase }));
vi.mock('../supabase.ts', async () => {
  const { createFakeSupabase } = await import('../test/fakeSupabase.ts');
  holder.fake = createFakeSupabase();
  return {
    get supabase() {
      return holder.fake.client;
    },
    eventId: 'event-1',
  };
});

import EventPage from './EventPage.tsx';

const ORGANIZER = { id: 'org-1', email: 'organizer@example.com' };
const ANN = { id: 'user-ann', email: 'ann@example.com' };

const eventRow = {
  id: 'event-1',
  title: 'Test workshop',
  description: 'A short test description.',
  date: new Date(2027, 5, 1, 10, 0).toISOString(),
  place: 'Test Hall',
  seat_limit: 3,
  organizer_id: ORGANIZER.id,
};

const annRow = {
  id: 'reg-ann',
  event_id: 'event-1',
  user_id: ANN.id,
  first_name: 'Ann',
  signed_up_at: '2027-01-02T10:00:00Z',
  status: 'confirmed',
};

type Setup = {
  user?: { id: string; email: string } | null;
  taken?: number;
  mine?: typeof annRow | null;
  seatLimit?: number;
  insertError?: { code: string; message: string };
  /** The status the database gives a new sign-up. */
  insertStatus?: 'confirmed' | 'waiting';
};

function setup({
  user = null,
  taken = 1,
  mine = null,
  seatLimit = 3,
  insertError,
  insertStatus = 'confirmed',
}: Setup = {}) {
  const fake = createFakeSupabase();
  holder.fake = fake;
  fake.session = user ? { user } : null;
  fake.results.events = { data: { ...eventRow, seat_limit: seatLimit }, error: null };
  fake.rpcResults.seats_taken = { data: taken, error: null };
  fake.results.registrations = (call) => {
    const methods = call.steps.map((s) => s.method);
    if (methods.includes('insert')) {
      if (insertError) return { data: null, error: insertError };
      const sent = call.steps.find((s) => s.method === 'insert')!.args[0] as { first_name: string };
      return { data: { ...annRow, first_name: sent.first_name, status: insertStatus }, error: null };
    }
    if (methods.includes('delete')) return { data: null, error: null };
    return { data: mine, error: null };
  };
  return fake;
}

function inserts(fake: FakeSupabase) {
  return fake.calls.filter((c) => c.table === 'registrations' && c.steps.some((s) => s.method === 'insert'));
}

describe('EventPage – logged out', () => {
  beforeEach(() => {
    setup({ taken: 1 });
  });

  it('shows the event from the database and the places left', async () => {
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Test workshop' })).toBeInTheDocument();
    expect(screen.getByText('Tuesday, June 1, 2027 at 10:00 AM')).toBeInTheDocument();
    expect(screen.getByText('Test Hall')).toBeInTheDocument();
    expect(screen.getByText('A short test description.')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 left')).toBeInTheDocument();
  });

  it('asks to sign in instead of showing the sign-up form', async () => {
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByText('Sign in or create an account to sign up.')).toBeInTheDocument();
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
  });

  it('never asks the database for sign-ups', async () => {
    render(<EventPage eventId="event-1" />);
    await screen.findByText('Sign in or create an account to sign up.');

    expect(holder.fake.calls.filter((c) => c.table === 'registrations')).toHaveLength(0);
  });
});

describe('EventPage – participant', () => {
  it('signs up with a first name, thanks them and lowers the places left', async () => {
    const fake = setup({ user: ANN, taken: 1 });
    render(<EventPage eventId="event-1" />);

    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: '  Ann  ' } });
    fake.rpcResults.seats_taken = { data: 2, error: null };
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByRole('status')).toHaveTextContent("Thanks, Ann! You're signed up.");
    expect(screen.getByText(/You're signed up as/)).toHaveTextContent('Ann');
    expect(screen.getByText('1 of 3 left')).toBeInTheDocument();
    expect(inserts(fake)[0].steps.find((s) => s.method === 'insert')!.args[0]).toEqual({
      event_id: 'event-1',
      first_name: 'Ann',
    });
  });

  it('asks for a first name and sends nothing when it is empty', async () => {
    const fake = setup({ user: ANN });
    render(<EventPage eventId="event-1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Sign up' }));

    expect(screen.getByText('Please enter your first name.')).toBeInTheDocument();
    expect(screen.getByLabelText('First name')).toHaveAttribute('aria-invalid', 'true');
    expect(inserts(fake)).toHaveLength(0);
  });

  it('shows their own sign-up and lets them cancel it', async () => {
    const fake = setup({ user: ANN, taken: 2, mine: annRow });
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByText(/You're signed up as/)).toHaveTextContent('Ann (since Jan 2, 2027)');
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();

    fake.rpcResults.seats_taken = { data: 1, error: null };
    fireEvent.click(screen.getByRole('button', { name: 'Cancel my sign-up' }));

    expect(await screen.findByLabelText('First name')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 left')).toBeInTheDocument();
    const del = fake.calls.find((c) => c.steps.some((s) => s.method === 'delete'))!;
    expect(del.steps.find((s) => s.method === 'eq')!.args).toEqual(['id', 'reg-ann']);
  });

  it('offers the waiting list instead of a place when the event is full', async () => {
    const fake = setup({ user: ANN, taken: 3, insertStatus: 'waiting' });
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByText('No places left. You can join the waiting list.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ann' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join the waiting list' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      "Thanks, Ann! The event is full, so you're on the waiting list.",
    );
    expect(screen.getByText(/You're on the waiting list as/)).toHaveTextContent('Ann');
    expect(inserts(fake)).toHaveLength(1);
  });

  it('puts them on the waiting list when the last place was taken by someone else a moment ago', async () => {
    setup({ user: ANN, taken: 2, insertStatus: 'waiting' });
    render(<EventPage eventId="event-1" />);

    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Ann' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByRole('status')).toHaveTextContent("you're on the waiting list");
    expect(screen.queryByText(/You're signed up as/)).not.toBeInTheDocument();
  });

  it('shows that they are on the waiting list and lets them leave it', async () => {
    const fake = setup({ user: ANN, taken: 3, mine: { ...annRow, status: 'waiting' } });
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByText(/You're on the waiting list as/)).toHaveTextContent(
      "If someone cancels, you'll get their place automatically.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Leave the waiting list' }));

    expect(await screen.findByLabelText('First name')).toBeInTheDocument();
    const del = fake.calls.find((c) => c.steps.some((s) => s.method === 'delete'))!;
    expect(del.steps.find((s) => s.method === 'eq')!.args).toEqual(['id', 'reg-ann']);
  });

  it('never shows a negative number of places', async () => {
    setup({ user: ANN, taken: 5 });
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByText('0 of 3 left')).toBeInTheDocument();
  });

  it('does not show the organizer link to participants', async () => {
    setup({ user: ANN });
    render(<EventPage eventId="event-1" />);
    await screen.findByLabelText('First name');

    expect(screen.queryByRole('link', { name: 'See the list of sign-ups' })).not.toBeInTheDocument();
  });
});

describe('EventPage – organizer', () => {
  it('shows a link to the list of sign-ups', async () => {
    setup({ user: ORGANIZER });
    render(<EventPage eventId="event-1" />);

    expect(await screen.findByRole('link', { name: 'See the list of sign-ups' })).toHaveAttribute(
      'href',
      '/organizer',
    );
  });
});

describe('EventPage – setup problems', () => {
  it('says so when no event id is set', async () => {
    setup();
    render(<EventPage eventId="" />);
    expect(await screen.findByText('No event has been set up yet.')).toBeInTheDocument();
  });

  it('says so when the event does not exist', async () => {
    const fake = setup();
    fake.results.events = { data: null, error: null };
    render(<EventPage eventId="nope" />);
    await waitFor(() => expect(screen.getByText('This event could not be found.')).toBeInTheDocument());
  });
});
