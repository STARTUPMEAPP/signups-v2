import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import EventPage from './EventPage.tsx';
import App from '../App.tsx';
import type { EventDetails } from '../event.ts';

const sample: EventDetails = {
  name: 'Test workshop',
  date: '2027-06-01',
  time: '10:00',
  place: 'Test Hall',
  description: 'A short test description.',
  places: 5,
};

describe('EventPage', () => {
  it('shows name, date, place, description and number of places', () => {
    render(<EventPage event={sample} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Test workshop' })).toBeInTheDocument();
    expect(screen.getByText('Tuesday, June 1, 2027 at 10:00 AM')).toBeInTheDocument();
    expect(screen.getByText('Test Hall')).toBeInTheDocument();
    expect(screen.getByText('A short test description.')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });
});

describe('App', () => {
  it('shows the Vibe coding workshop from the data file', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Vibe coding workshop' })).toBeInTheDocument();
    expect(screen.getByText('Sunday, March 14, 2027 at 6:00 PM')).toBeInTheDocument();
    expect(screen.getByText('City Library')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });
});
