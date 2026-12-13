import EventPage from './components/EventPage.tsx';
import { event } from './event.ts';

export default function App() {
  return <EventPage event={event} />;
}
