// Scenario from test-scenario.md:
//   1. Sign in with participant A's test account.
//   2. Sign up for the test event.
//   3. Check the confirmation.
//   4. Refresh the page and check the sign-up is still shown under "Your sign-up".
//
// Clean state: before the test, and again after it (even when it fails),
// participant A's sign-up is cancelled through the page, so no test sign-ups are left behind.
//
// Before running:
// - .env.local has E2E_EMAIL and E2E_PASSWORD (participant A, email confirmed).
// - The test event exists and has at least one free place.
// - This changes real data for participant A: run it against the local Supabase
//   or a test project, never production.
import { expect, test, type Page } from '@playwright/test';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local (needed for the end-to-end test).`);
  return value;
}

const email = requiredEnv('E2E_EMAIL');
const password = requiredEnv('E2E_PASSWORD');

/** Opens the event page and signs in as participant A (if not signed in already). */
async function openSignedIn(page: Page) {
  await page.goto('/');
  const signedIn = page.getByText('Signed in as');
  const signInButton = page.getByRole('button', { name: 'Sign in' });
  await expect(signedIn.or(signInButton)).toBeVisible();
  if (await signInButton.isVisible()) {
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill(password);
    await signInButton.click();
  }
  await expect(signedIn).toContainText(email);
}

/** Cancels participant A's sign-up if there is one, and checks that it is really gone. */
async function removeMySignup(page: Page) {
  const signupHeading = page.getByRole('heading', { name: 'Sign up' });
  const cancelButton = page.getByRole('button', { name: 'Cancel my sign-up' });
  await expect(signupHeading.or(cancelButton)).toBeVisible();
  if (await cancelButton.isVisible()) {
    await cancelButton.click();
    await expect(signupHeading).toBeVisible();
  }
  // Ask the database again: after a refresh the sign-up form must be back.
  await page.reload();
  await expect(signupHeading).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your sign-up' })).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  // Leftover from an earlier run that was stopped halfway? Remove it first.
  await openSignedIn(page);
  await removeMySignup(page);
});

test.afterEach(async ({ page }) => {
  // Runs even when the test failed, so the database is left clean.
  await openSignedIn(page);
  await removeMySignup(page);
});

test('participant A signs up and the sign-up survives a refresh', async ({ page }) => {
  // A name unique to this run, so we know the sign-up shown is the one we just made.
  const firstName = `E2E ${Date.now()}`;

  // 1. Sign in.
  await openSignedIn(page);

  // 2. Sign up for the event.
  await page.getByLabel('First name').fill(firstName);
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();

  // 3. Check the confirmation.
  await expect(page.getByRole('heading', { name: 'Your sign-up' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(`Thanks, ${firstName}! You're signed up.`);

  // 4. Refresh: still signed in, and the sign-up is still shown.
  await page.reload();
  await expect(page.getByText('Signed in as')).toContainText(email);
  await expect(page.getByRole('heading', { name: 'Your sign-up' })).toBeVisible();
  await expect(page.getByText(`You're signed up as ${firstName}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign up' })).toBeHidden();
});
