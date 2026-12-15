import EventPage from './components/EventPage.tsx';
import OrganizerPage from './components/OrganizerPage.tsx';
import { event } from './event.ts';

/** True for /organizer and /organizer/ (and anything inside it). */
export function isOrganizerPath(pathname: string): boolean {
  return /^\/organizer(\/|$)/.test(pathname);
}

export default function App() {
  return (
    <>
      {isOrganizerPath(window.location.pathname) ? (
        <OrganizerPage event={event} />
      ) : (
        <EventPage event={event} />
      )}
      <footer className="site-footer">Made in the vibecoding course · Organized by City Library</footer>
    </>
  );
}
