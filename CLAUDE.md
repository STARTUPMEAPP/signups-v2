# Event sign-up app

A sign-up page for a single event run by a small organizer (for example a workshop at a library).
No sign-in and no database: sign-ups are saved in the browser (`localStorage`).

## Technology
- Vite + React + TypeScript (strict)
- Plain CSS in `src/styles.css`, no UI library
- Tests: Vitest + React Testing Library (added together with the event page; not installed yet)
- Hosting: Vercel, default Vite settings (build `npm run build`, output `dist`), no `vercel.json`

## Commands
```sh
npm install      # install packages
npm run dev      # start the app locally
npm run build    # type check + production build into dist/
npm run preview  # serve the built dist/ locally
npm test         # run the tests (available once Vitest is added)
```

## Rules
- Work in small steps: one feature or change at a time.
- Commit after every working change: `npm run build` (and `npm test`, once tests exist) must pass before committing.
- All text shown in the app is in English.
- No keys, passwords or other secrets in the code or in committed files.
- No sign-in library and no database or backend; keep data in the browser.
