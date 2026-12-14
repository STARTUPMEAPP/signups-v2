import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeSupabase, type FakeSupabase } from './test/fakeSupabase.ts';

const holder = vi.hoisted(() => ({ fake: null as unknown as FakeSupabase }));
vi.mock('./supabase.ts', async () => {
  const { createFakeSupabase } = await import('./test/fakeSupabase.ts');
  holder.fake = createFakeSupabase();
  return { supabase: holder.fake.client, eventId: 'event-1' };
});

import {
  cancelRegistration,
  friendlyError,
  listRegistrations,
  loadEvent,
  register,
  seatsTaken,
  validateFirstName,
} from './registrations.ts';

const row = {
  id: 'r1',
  event_id: 'event-1',
  user_id: 'user-1',
  first_name: 'Ann',
  signed_up_at: '2027-01-01T10:00:00Z',
  status: 'confirmed',
};

beforeEach(() => {
  const fresh = createFakeSupabase();
  Object.assign(holder.fake, { results: fresh.results, rpcResults: fresh.rpcResults, calls: [], rpcCalls: [] });
});

describe('validateFirstName', () => {
  it('accepts a normal first name', () => {
    expect(validateFirstName('Ann')).toBe('');
  });

  it('asks for a name when it is empty or only spaces', () => {
    expect(validateFirstName('')).toBe('Please enter your first name.');
    expect(validateFirstName('   ')).toBe('Please enter your first name.');
  });

  it('refuses very long names', () => {
    expect(validateFirstName('a'.repeat(101))).toBe('Please use at most 100 characters.');
    expect(validateFirstName('a'.repeat(100))).toBe('');
  });
});

describe('friendlyError', () => {
  it('explains a full event', () => {
    expect(friendlyError({ code: 'P0001', message: 'Event is full' })).toBe('Sorry, there are no places left.');
  });

  it('explains a second sign-up', () => {
    expect(friendlyError({ code: '23505', message: 'duplicate key' })).toBe(
      'You are already signed up for this event.',
    );
  });

  it('hides technical details of other errors', () => {
    expect(friendlyError({ code: '42501', message: 'permission denied for table x' })).toBe(
      'Something went wrong. Please try again.',
    );
  });
});

describe('database calls', () => {
  it('loads an event and renames the columns', async () => {
    holder.fake.results.events = {
      data: {
        id: 'event-1',
        title: 'Workshop',
        description: 'Fun',
        date: '2027-03-14T17:00:00Z',
        place: 'Library',
        seat_limit: 20,
        organizer_id: 'org-1',
      },
      error: null,
    };
    await expect(loadEvent('event-1')).resolves.toEqual({
      id: 'event-1',
      title: 'Workshop',
      description: 'Fun',
      date: '2027-03-14T17:00:00Z',
      place: 'Library',
      seatLimit: 20,
      organizerId: 'org-1',
    });
  });

  it('gives null without asking the database when no event id is set', async () => {
    await expect(loadEvent('')).resolves.toBeNull();
    expect(holder.fake.calls).toHaveLength(0);
  });

  it('asks the database for the number of places taken', async () => {
    holder.fake.rpcResults.seats_taken = { data: 7, error: null };
    await expect(seatsTaken('event-1')).resolves.toBe(7);
    expect(holder.fake.rpcCalls).toEqual([{ name: 'seats_taken', args: { p_event_id: 'event-1' } }]);
  });

  it('sends only the event and the trimmed first name when signing up', async () => {
    holder.fake.results.registrations = { data: row, error: null };
    const saved = await register('event-1', '  Ann  ');
    expect(saved).toEqual({
      id: 'r1',
      eventId: 'event-1',
      userId: 'user-1',
      firstName: 'Ann',
      signedUpAt: '2027-01-01T10:00:00Z',
      status: 'confirmed',
    });
    const insert = holder.fake.calls[0].steps.find((s) => s.method === 'insert');
    expect(insert?.args[0]).toEqual({ event_id: 'event-1', first_name: 'Ann' });
  });

  it('reports when the database put the sign-up on the waiting list', async () => {
    holder.fake.results.registrations = { data: { ...row, status: 'waiting' }, error: null };
    const saved = await register('event-1', 'Ann');
    expect(saved.status).toBe('waiting');
  });

  it('turns a full-event error into a friendly message', async () => {
    holder.fake.results.registrations = { data: null, error: { code: 'P0001', message: 'Event is full' } };
    await expect(register('event-1', 'Ann')).rejects.toThrow('Sorry, there are no places left.');
  });

  it('cancels by id', async () => {
    await cancelRegistration('r1');
    const steps = holder.fake.calls[0].steps.map((s) => s.method);
    expect(steps).toEqual(['delete', 'eq']);
    expect(holder.fake.calls[0].steps[1].args).toEqual(['id', 'r1']);
  });

  it('lists sign-ups oldest first', async () => {
    holder.fake.results.registrations = { data: [row], error: null };
    const list = await listRegistrations('event-1');
    expect(list.map((r) => r.firstName)).toEqual(['Ann']);
    const order = holder.fake.calls[0].steps.find((s) => s.method === 'order');
    expect(order?.args).toEqual(['signed_up_at', { ascending: true }]);
  });
});
