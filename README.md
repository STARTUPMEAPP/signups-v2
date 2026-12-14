# Event sign-up

A simple sign-up page for a single event, for example a workshop at a library.
People sign in with an email address and password; events and sign-ups are stored in a [Supabase](https://supabase.com) database.

- **Event page** (`/`): shows the event's title, date and time, place, description and how many places are left. Signed-in people can sign up with their first name, and cancel their own sign-up. It stops taking sign-ups when the event is full.
- **Organizer page** (`/organizer`): the organizer of the event sees everyone who signed up (first name and time), with a counter.

### Who sees what

| | Logged out | Participant | Organizer |
|---|---|---|---|
| Event details and places left | yes | yes | yes |
| Their own sign-up (add, cancel) | – | yes | yes |
| Other people's sign-ups | no | no | yes, for their own events |

These rules are enforced by the database itself (row-level security), not only by the page.

## Set up Supabase (once)

1. Create a project at supabase.com (or use an existing one).
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API).
   Use the **publishable** key only. The secret key must never go into this app or into any `VITE_` setting.
3. **If the database is shared with another copy of this app**, first run this in the Supabase SQL editor. It changes nothing; it shows what already exists:
   ```sql
   select table_name, column_name, data_type from information_schema.columns
   where table_schema = 'public' and table_name in ('events', 'registrations') order by 1, ordinal_position;
   select tablename, policyname, cmd, roles, qual from pg_policies
   where schemaname = 'public' and tablename in ('events', 'registrations');
   ```
   Policies other than the eight named in the migration would add extra access. Remove them or check them before going on.
4. Create the tables and rules: run `supabase/migrations/20261214120000_events_and_registrations.sql`, either by pasting it into the SQL editor or with
   `npx supabase link` and `npx supabase db push` (these ask for your database password). It is safe to run more than once.
5. Open the app, create an account for the organizer and confirm the email.
6. Create the event with the SQL at the top of the migration file (fill in title, date, place, number of places and the organizer's email). It prints the event's id.
7. Put that id into `.env.local` as `VITE_EVENT_ID`.

## Start it on your computer

You need [Node.js](https://nodejs.org/) installed (a current LTS version).

```sh
npm install     # install the packages (only needed once)
npm run dev     # start the app
```

Then open the address shown in the terminal (usually http://localhost:5173).
The organizer list is at http://localhost:5173/organizer.

Other commands:

```sh
npm run build   # check the code and build the finished site into the dist folder
npm run preview # open the built site from dist to check it before publishing
```

## Run the tests

```sh
npm test
```

This runs all tests once. Test files sit next to the code they test and end in `.test.ts` or `.test.tsx`.

## Test the database rules

The access rules have their own tests in `supabase/tests`. They need [Docker](https://www.docker.com/) and run on a local copy of Supabase, never on your real project:

```sh
npx supabase start     # start a local Supabase (first time downloads it)
npx supabase test db   # run the rule tests
npx supabase stop
```

## What is simplified

- **One event per site.** The page shows the event whose id is in `VITE_EVENT_ID`. Events are created with SQL, there is no screen for it.
- **The organizer sees first names only**, not email addresses.
- **People cannot change a sign-up**, only cancel it and sign up again.
- **No reminder emails.** The only email is the one Supabase sends to confirm a new account.

## Publish

Import the repository in Vercel. It recognises Vite on its own, so no extra settings are needed.
Add the three settings from `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_EVENT_ID`) under Project Settings → Environment Variables, then deploy again.
`vercel.json` adds security headers to every page. One of them (Content-Security-Policy) lists the Supabase address the page may talk to: if you use a different Supabase project, change the address in `connect-src` to match your `VITE_SUPABASE_URL`.
In Supabase, under Authentication → URL Configuration, set the Site URL to your Vercel address so the confirmation emails link to the right place.
