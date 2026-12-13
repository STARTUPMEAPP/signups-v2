// Event details shown on the page.
// To change the event, edit the values below and publish again.

export type EventDetails = {
  name: string;
  /** Date as YYYY-MM-DD */
  date: string;
  /** Start time, 24-hour clock, as HH:MM */
  time: string;
  place: string;
  description: string;
  /** How many people can sign up */
  places: number;
};

export const event: EventDetails = {
  name: 'Vibe coding workshop',
  date: '2027-03-14',
  time: '18:00',
  place: 'City Library',
  description:
    'Build a small app together by describing what you want to an AI assistant. ' +
    'No programming experience needed. Bring a laptop if you have one.',
  places: 20,
};
