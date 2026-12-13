import EventPage from './components/EventPage.tsx';
import OrganizerPage from './components/OrganizerPage.tsx';
import { eventId } from './supabase.ts';

/** True for /organizer and /organizer/ (and anything inside it). */
export function isOrganizerPath(pathname: string): boolean {
  return /^\/organizer(\/|$)/.test(pathname);
}

export default function App() {
  if (isOrganizerPath(window.location.pathname)) {
    return <OrganizerPage eventId={eventId} />;
  }
  return <EventPage eventId={eventId} />;
}
