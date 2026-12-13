// The connection to Supabase (database + sign-in).
// Only the project URL and the publishable key are used here: both are safe in the browser.
// Never put the secret key in this app.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error(
    'Supabase settings are missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local (see .env.example).',
  );
}

export const supabase = createClient(url, publishableKey);

/** The id of the event shown on the page (from the VITE_EVENT_ID setting). */
export const eventId: string = import.meta.env.VITE_EVENT_ID ?? '';
