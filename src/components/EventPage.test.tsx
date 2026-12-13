import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import EventPage from './EventPage.tsx';
import App from '../App.tsx';
import type { EventDetails } from '../event.ts';
import { loadSignups, saveSignups, storageKey, type Signup } from '../signups.ts';

const sample: EventDetails = {
  name: 'Test workshop',
  date: '2027-06-01',
  time: '10:00',
  place: 'Test Hall',
  description: 'A short test description.',
  places: 2,
};

function fillAndSubmit(name: string, email: string) {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
}

function person(n: number): Signup {
  return { name: `Person ${n}`, email: `p${n}@example.com`, createdAt: '2027-01-01T10:00:00.000Z' };
}

describe('EventPage', () => {
  it('shows name, date, place, description and places left', () => {
    render(<EventPage event={sample} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Test workshop' })).toBeInTheDocument();
    expect(screen.getByText('Tuesday, June 1, 2027 at 10:00 AM')).toBeInTheDocument();
    expect(screen.getByText('Test Hall')).toBeInTheDocument();
    expect(screen.getByText('A short test description.')).toBeInTheDocument();
    expect(screen.getByText('2 of 2 left')).toBeInTheDocument();
  });

  it('signs a person up, thanks them, saves them and lowers the places left', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('  Ann  ', 'ann@example.com');

    expect(screen.getByRole('status')).toHaveTextContent("Thanks, Ann! You're signed up.");
    expect(screen.getByText('1 of 2 left')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Email address')).toHaveValue('');

    const saved = loadSignups(storageKey(sample));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'Ann', email: 'ann@example.com' });
  });

  it('shows error messages and saves nothing when the form is wrong', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('', 'not-an-email');

    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.getByText(/valid email address/)).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(loadSignups(storageKey(sample))).toEqual([]);
  });

  it('does not let the same email sign up twice', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'ann@example.com');
    fillAndSubmit('Ann again', 'ANN@example.com');

    expect(screen.getByText('This email address is already signed up.')).toBeInTheDocument();
    expect(loadSignups(storageKey(sample))).toHaveLength(1);
  });

  it('shows "No places left" instead of the button when the last place is taken', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'ann@example.com');
    fillAndSubmit('Bob', 'bob@example.com');

    expect(screen.getByText('0 of 2 left')).toBeInTheDocument();
    expect(screen.getByText('No places left')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeDisabled();
  });

  it('remembers sign-ups after the page is opened again', () => {
    saveSignups(storageKey(sample), [person(1), person(2)]);

    render(<EventPage event={sample} />);

    expect(screen.getByText('0 of 2 left')).toBeInTheDocument();
    expect(screen.getByText('No places left')).toBeInTheDocument();
  });
});

describe('limit on places', () => {
  it('updates the counter after each sign-up until the last place is taken', () => {
    render(<EventPage event={sample} />);

    expect(screen.getByText('Places left: 2 of 2')).toBeInTheDocument();

    fillAndSubmit('Ann', 'ann@example.com');
    expect(screen.getByText('Places left: 1 of 2')).toBeInTheDocument();

    fillAndSubmit('Bob', 'bob@example.com');
    expect(screen.getByText('Places left: 0 of 2')).toBeInTheDocument();
  });

  it('keeps the button while at least one place is left', () => {
    saveSignups(storageKey(sample), [person(1)]);
    render(<EventPage event={sample} />);

    expect(screen.getByText('1 of 2 left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
    expect(screen.queryByText('No places left')).not.toBeInTheDocument();
  });

  it('thanks the person who takes the last place and then closes the form', () => {
    saveSignups(storageKey(sample), [person(1)]);
    render(<EventPage event={sample} />);

    fillAndSubmit('Last One', 'last@example.com');

    expect(screen.getByRole('status')).toHaveTextContent("Thanks, Last One! You're signed up.");
    expect(screen.getByText('0 of 2 left')).toBeInTheDocument();
    expect(screen.getByText('No places left')).toBeInTheDocument();
    expect(loadSignups(storageKey(sample))).toHaveLength(2);
  });

  it('saves nothing if the full form is still sent (for example with the Enter key)', () => {
    saveSignups(storageKey(sample), [person(1), person(2)]);
    const { container } = render(<EventPage event={sample} />);

    fireEvent.submit(container.querySelector('form')!);

    expect(loadSignups(storageKey(sample))).toHaveLength(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('never shows a negative number when more people are saved than places', () => {
    saveSignups(storageKey(sample), [person(1), person(2), person(3)]);
    render(<EventPage event={sample} />);

    expect(screen.getByText('0 of 2 left')).toBeInTheDocument();
    expect(screen.getByText('No places left')).toBeInTheDocument();
  });

  it('is full straight away when the event has 0 places', () => {
    render(<EventPage event={{ ...sample, places: 0 }} />);

    expect(screen.getByText('0 of 0 left')).toBeInTheDocument();
    expect(screen.getByText('No places left')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign up' })).not.toBeInTheDocument();
  });

  it('does not use up a place when the form has errors', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'not-an-email');

    expect(screen.getByText('2 of 2 left')).toBeInTheDocument();
    expect(loadSignups(storageKey(sample))).toEqual([]);
  });

  it('does not use up a place for a duplicate email', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'ann@example.com');
    fillAndSubmit('Ann', 'ann@example.com');

    expect(screen.getByText('1 of 2 left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
  });

  it('counts each event separately', () => {
    saveSignups(storageKey({ ...sample, name: 'Other event' }), [person(1), person(2)]);
    render(<EventPage event={sample} />);

    expect(screen.getByText('2 of 2 left')).toBeInTheDocument();
  });
});

describe('email address in the form', () => {
  it('saves the email without spaces around it', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', '   ann@example.com   ');

    expect(loadSignups(storageKey(sample))[0].email).toBe('ann@example.com');
  });

  it('removes the error message once the email is corrected', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'ann@');
    expect(screen.getByText(/valid email address/)).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');

    fillAndSubmit('Ann', 'ann@example.com');
    expect(screen.queryByText(/valid email address/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('status')).toHaveTextContent("Thanks, Ann! You're signed up.");
  });

  it('keeps what the person typed when there is an error', () => {
    render(<EventPage event={sample} />);

    fillAndSubmit('Ann', 'ann@example');

    expect(screen.getByLabelText('Name')).toHaveValue('Ann');
    expect(screen.getByLabelText('Email address')).toHaveValue('ann@example');
  });
});

describe('App', () => {
  it('shows the Vibe coding workshop from the data file', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Vibe coding workshop' })).toBeInTheDocument();
    expect(screen.getByText('Sunday, March 14, 2027 at 6:00 PM')).toBeInTheDocument();
    expect(screen.getByText('City Library')).toBeInTheDocument();
    expect(screen.getByText('20 of 20 left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeInTheDocument();
  });
});
