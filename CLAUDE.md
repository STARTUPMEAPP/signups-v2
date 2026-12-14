# Event sign-up app

A sign-up page for a single event run by a small organizer (for example a workshop at a library).
People sign in with email + password (Supabase Auth); events and sign-ups are stored in a Supabase database protected by row-level security (RLS).

## Technology
- Vite + React + TypeScript (strict)
- Plain CSS in `src/styles.css`, no UI library
- Tests: Vitest + React Testing Library + jsdom; test files sit next to the code as `*.test.ts(x)`
- Supabase: browser client in `src/supabase.ts`, reads `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_EVENT_ID` from `.env.local` (names listed in `.env.example`)
- Event details (title, date + time, place, description, seat limit) live in the `events` table; the page shows the event whose id is in `VITE_EVENT_ID`
- Database changes are SQL migrations in `supabase/migrations`; they must be safe to run again (`if not exists`, `drop policy if exists` + `create policy`, `create or replace`). RLS tests in `supabase/tests` (`npx supabase test db`, needs Docker)
- Component tests mock `src/supabase.ts` with `vi.mock`, so `npm test` never needs the internet
- Two pages: `index.html` (event page) and `organizer/index.html` (organizer list at `/organizer`). Both load `src/main.tsx`; `src/App.tsx` picks the view from the address. A real file for `/organizer` means Vercel needs no redirect settings.
- Hosting: Vercel, default Vite settings (build `npm run build`, output `dist`). `vercel.json` only sets security headers (no redirects or build settings). Its Content-Security-Policy allows `connect-src` to the one Supabase project URL: if `VITE_SUPABASE_URL` changes, update it there too, or the app can no longer reach Supabase

## Commands
```sh
npm install      # install packages
npm run dev      # start the app locally
npm run build    # type check + production build into dist/
npm run preview  # serve the built dist/ locally
npm test         # run the tests once
```

## Rules
- Work in small steps: one feature or change at a time.
- Commit after every working change: `npm test` and `npm run build` must pass before committing.
- All text shown in the app is in English.
- No own backend server: the app talks to Supabase directly.

## Tests
- Run the tests before every commit: `npm test` (app) and, when anything in `supabase/` changed, `npx supabase test db` (database rules, needs Docker).
- Commit only when the tests are green. If a test fails, fix the code or stop and ask; never commit a red test.
- Never delete or skip a test (`.skip`, `.only`, `todo`, commenting out, lowering `plan()` in SQL tests) without the user's decision. If a change makes a test outdated, say which test and why, and ask first.

## Security rules
- **Secrets only on the server.** No keys, passwords or other secrets in the code or in committed files. The browser only ever gets the publishable key. The Supabase secret key and any other secret live only in Supabase (Edge Function secrets) or Vercel settings, never with a `VITE_` name.
- **RLS on every table.** Every new table gets RLS turned on plus policies in the same migration, and RLS tests in `supabase/tests`.
- **Validation and roles on the server.** Checks done in the browser are only for convenience. The real rules (who may do what, field lengths, seat limit, who is organizer) live in the database: policies, constraints, triggers. Email confirmation stays on (`supabase/config.jsonc` and the live project), because the organizer is picked by email address.
- **Webhook signature check.** Any webhook (e.g. payments, email) is handled in a Supabase Edge Function that checks the sender's signature with its secret before doing anything, and rejects the request otherwise.
- **Limits.** Keep length/size limits on user input in the database and keep Supabase Auth rate limits on. Never raise `max_rows` or remove a limit to make a feature work.
- **Dependencies.** Add packages only when needed, from well-known sources. Commit `package-lock.json` and run `npm audit` after adding or updating packages.
- **Security headers.** `vercel.json` keeps the Content-Security-Policy and the other headers. Don't add `unsafe-inline`, `unsafe-eval` or new hosts to them without a clear reason.
- **Before every larger release** (new feature, database change, new package or service), run `/security-review` and fix what it finds.
