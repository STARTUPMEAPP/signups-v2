import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../supabase.ts', async () => {
  const { createFakeSupabase } = await import('../test/fakeSupabase.ts');
  return { supabase: createFakeSupabase().client, eventId: 'event-1' };
});
import OrganizerPage from './OrganizerPage.tsx';
import App, { isOrganizerPath } from '../App.tsx';
import type { EventDetails } from '../event.ts';
import { event as realEvent } from '../event.ts';
import { saveSignups, storageKey, type Signup } from '../signups.ts';

const sample: EventDetails = {
  name: 'Test workshop',
  date: '2027-06-01',
  time: '10:00',
  place: 'Test Hall',
  description: 'A short test description.',
  places: 3,
};

const ann: Signup = { name: 'Ann Smith', email: 'ann@example.com', createdAt: '2027-01-02T10:00:00.000Z' };
const bob: Signup = { name: 'Bob Jones', email: 'bob@example.com', createdAt: '2027-01-03T11:30:00.000Z' };

function counterText() {
  return screen.getByLabelText('Sign-up counter').textContent;
}

describe('OrganizerPage', () => {
  it('shows the event and an empty state when no one has signed up', () => {
    render(<OrganizerPage event={sample} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign-ups' })).toBeInTheDocument();
    expect(document.title).toBe('Sign-ups – organizer');
    expect(screen.getByText('Test workshop')).toBeInTheDocument();
    expect(counterText()).toBe('0 of 3 places taken · 3 left');
    expect(screen.getByText('No one has signed up yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('lists everyone who signed up, in order, with name and email', () => {
    saveSignups(storageKey(sample), [ann, bob]);
    render(<OrganizerPage event={sample} />);

    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(3); // header + 2 people

    expect(within(rows[1]).getByText('1')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Ann Smith')).toBeInTheDocument();
    expect(within(rows[1]).getByText('ann@example.com')).toBeInTheDocument();
    expect(within(rows[1]).getByText(/2027/)).toBeInTheDocument();

    expect(within(rows[2]).getByText('2')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Bob Jones')).toBeInTheDocument();
    expect(within(rows[2]).getByText('bob@example.com')).toBeInTheDocument();
  });

  it('counts the sign-ups and the places left', () => {
    saveSignups(storageKey(sample), [ann, bob]);
    render(<OrganizerPage event={sample} />);

    expect(counterText()).toBe('2 of 3 places taken · 1 left');
  });

  it('never shows a negative number of places left', () => {
    saveSignups(storageKey({ ...sample, places: 1 }), [ann, bob]);
    render(<OrganizerPage event={{ ...sample, places: 1 }} />);

    expect(counterText()).toBe('2 of 1 places taken · 0 left');
  });

  it('shows only this event’s sign-ups', () => {
    saveSignups(storageKey({ ...sample, name: 'Other event' }), [ann]);
    render(<OrganizerPage event={sample} />);

    expect(screen.getByText('No one has signed up yet.')).toBeInTheDocument();
  });

  it('updates when someone signs up in another tab', () => {
    render(<OrganizerPage event={sample} />);
    expect(counterText()).toBe('0 of 3 places taken · 3 left');

    saveSignups(storageKey(sample), [ann]);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: storageKey(sample) }));
    });

    expect(counterText()).toBe('1 of 3 places taken · 2 left');
    expect(screen.getByText('Ann Smith')).toBeInTheDocument();
  });

  it('says the data is kept only in this browser', () => {
    render(<OrganizerPage event={sample} />);

    expect(screen.getByText('Sign-ups are saved only in this browser on this device.')).toBeInTheDocument();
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

  it('opens the organizer view at /organizer', () => {
    window.history.pushState({}, '', '/organizer');
    saveSignups(storageKey(realEvent), [ann]);
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign-ups' })).toBeInTheDocument();
    expect(counterText()).toBe('1 of 20 places taken · 19 left');
    expect(screen.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument();
  });

  it('opens the event page at /', () => {
    render(<App />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByLabelText('Sign-up counter')).not.toBeInTheDocument();
  });
});
