# Event sign-up

A simple sign-up page for a single event, for example a workshop at a library.

- **Event page** (`/`): shows the event's name, date, time, place and description, plus a form where people sign up with their name and email address. It shows how many places are left and stops taking sign-ups when the event is full.
- **Organizer page** (`/organizer`): a list of everyone who signed up, with a counter.

All event details (name, date, time, place, description and number of places) are in one file: `src/event.ts`. Change them there.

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

## Project structure

`src/` contains the app, styles and tests.

- `main.tsx` starts the app and loads `styles.css`, which styles both pages.
- `App.tsx` chooses the event or organizer page based on the URL.
- `components/` contains the two pages (`EventPage.tsx` and `OrganizerPage.tsx`) and the sign-up form (`SignupForm.tsx`).
- `event.ts` defines the event details and number of places.
- `formatEventDate.ts` formats the event date and time for display.
- `signups.ts` checks form entries and saves and loads sign-ups in the browser.

## Run the tests

```sh
npm test
```

This runs all tests once. Test files sit next to the code they test and end in `.test.ts` or `.test.tsx`.

## What is simplified

This app is deliberately simple. There is no sign-in, no server and no database.
**Sign-ups are saved only in the browser that was used to sign up** (in its `localStorage`). That means:

- **The organizer only sees sign-ups made in the same browser on the same device.** If people sign up on their own phones, the organizer page on another computer will not show them. This setup works best when everyone signs up on one shared device, for example a laptop at the entrance.
- **Anyone can open `/organizer`.** It is not protected by a password. Because the data stays in each browser, people only ever see sign-ups made on their own device.
- **Data can disappear.** Clearing the browser's data, or using a private/incognito window, removes the sign-ups.
- **No emails are sent.** People get a confirmation on the screen only.
- **The limit on places only counts sign-ups in that browser.** It cannot count sign-ups made on other devices.

To collect sign-ups from many devices in one list, the app would need a small server or database. That is not part of this version.

## Publish

Import the repository in Vercel. It recognises Vite on its own, so no extra settings are needed.
