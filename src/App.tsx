import EventPage from './components/EventPage.tsx';
import OrganizerPage from './components/OrganizerPage.tsx';
import { event } from './event.ts';

/** True for /organizer and /organizer/ (and anything inside it). */
export function isOrganizerPath(pathname: string): boolean {
  return /^\/organizer(\/|$)/.test(pathname);
}

export default function App() {
  if (isOrganizerPath(window.location.pathname)) {
    return <OrganizerPage event={event} />;
  }
  return <EventPage event={event} />;
}
