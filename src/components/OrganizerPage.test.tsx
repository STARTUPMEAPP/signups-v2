import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

import OrganizerPage from './OrganizerPage.tsx';
import App, { isOrganizerPath } from '../App.tsx';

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

const rows = [
  { id: 'r1', event_id: 'event-1', user_id: 'u1', first_name: 'Ann', signed_up_at: '2027-01-02T10:00:00Z' },
  { id: 'r2', event_id: 'event-1', user_id: 'u2', first_name: 'Bob', signed_up_at: '2027-01-03T11:30:00Z' },
];

function setup(user: { id: string; email: string } | null, list = rows) {
  const fake = createFakeSupabase();
  holder.fake = fake;
  fake.session = user ? { user } : null;
  fake.results.events = { data: eventRow, error: null };
  fake.results.registrations = { data: list, error: null };
  return fake;
}

describe('OrganizerPage', () => {
  it('asks a logged-out visitor to sign in and shows no sign-ups', async () => {
    const fake = setup(null);
    render(<OrganizerPage eventId="event-1" />);

    expect(await screen.findByText('Sign in as the organizer to see the list of sign-ups.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(fake.calls.filter((c) => c.table === 'registrations')).toHaveLength(0);
  });

  it('tells a participant the page is only for the organizer', async () => {
    const fake = setup(ANN);
    render(<OrganizerPage eventId="event-1" />);

    expect(await screen.findByText("This page is only for the event's organizer.")).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(fake.calls.filter((c) => c.table === 'registrations')).toHaveLength(0);
  });

  it('lists everyone who signed up for the organizer, in order, with first name and time', async () => {
    setup(ORGANIZER);
    render(<OrganizerPage eventId="event-1" />);

    const table = await screen.findByRole('table');
    const bodyRows = within(table).getAllByRole('row').slice(1);
    expect(bodyRows.map((r) => within(r).getAllByRole('cell')[1].textContent)).toEqual(['Ann', 'Bob']);
    expect(within(bodyRows[0]).getAllByRole('cell')[2].textContent).toMatch(/Jan 2, 2027/);
    expect(screen.getByText('Test workshop')).toBeInTheDocument();
  });

  it('counts the sign-ups and the places left', async () => {
    setup(ORGANIZER);
    render(<OrganizerPage eventId="event-1" />);

    expect(await screen.findByLabelText('Sign-up counter')).toHaveTextContent('2 of 3 places taken · 1 left');
  });

  it('shows an empty state when no one has signed up', async () => {
    setup(ORGANIZER, []);
    render(<OrganizerPage eventId="event-1" />);

    expect(await screen.findByText('No one has signed up yet.')).toBeInTheDocument();
    expect(screen.getByLabelText('Sign-up counter')).toHaveTextContent('0 of 3 places taken · 3 left');
  });

  it('asks only for this event’s sign-ups', async () => {
    const fake = setup(ORGANIZER);
    render(<OrganizerPage eventId="event-1" />);
    await screen.findByRole('table');

    const call = fake.calls.find((c) => c.table === 'registrations')!;
    expect(call.steps.find((s) => s.method === 'eq')!.args).toEqual(['event_id', 'event-1']);
  });
});

describe('choosing the view by address', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it.each(['/organizer', '/organizer/', '/organizer/index.html'])('%s is the organizer view', (path) => {
    expect(isOrganizerPath(path)).toBe(true);
  });

  it.each(['/', '/index.html', '/organizers', '/x/organizer'])('%s is not the organizer view', (path) => {
    expect(isOrganizerPath(path)).toBe(false);
  });

  it('opens the organizer view at /organizer', async () => {
    setup(ORGANIZER);
    window.history.pushState({}, '', '/organizer');
    render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign-ups' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Sign-up counter')).toHaveTextContent('2 of 3 places taken');
  });

  it('opens the event page at /', async () => {
    setup(null);
    render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Test workshop' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Sign-up counter')).not.toBeInTheDocument();
  });
});
