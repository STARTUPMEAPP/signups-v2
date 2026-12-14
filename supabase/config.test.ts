// Guards the Supabase sign-in settings in config.jsonc.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Reads JSON with // and /* comments and trailing commas (the .jsonc format). */
function parseJsonc(text: string): unknown {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i];
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
    } else {
      out += c;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

type Config = { auth: { email: { enable_confirmations: boolean } } };

describe('supabase/config.jsonc', () => {
  const config = parseJsonc(readFileSync('supabase/config.jsonc', 'utf8')) as Config;

  it('requires people to confirm their email address before signing in', () => {
    // The organizer is picked by email address. Without confirmation, anyone could
    // create an account with the organizer's address first and see all sign-ups.
    expect(config.auth.email.enable_confirmations).toBe(true);
  });
});
