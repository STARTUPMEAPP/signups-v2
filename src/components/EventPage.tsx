import type { EventDetails } from '../event.ts';
import { formatEventDate } from '../formatEventDate.ts';

type Props = {
  event: EventDetails;
};

export default function EventPage({ event }: Props) {
  return (
    <main>
      <h1>{event.name}</h1>
      <dl className="event-facts">
        <dt>When</dt>
        <dd>{formatEventDate(event.date, event.time)}</dd>
        <dt>Where</dt>
        <dd>{event.place}</dd>
        <dt>Places</dt>
        <dd>{event.places}</dd>
      </dl>
      <p>{event.description}</p>
    </main>
  );
}
