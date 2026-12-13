// A small stand-in for the Supabase client, so tests never need the internet.
// Tests set `fake.results[table]` / `fake.rpcResults[name]` and read `fake.calls`.
import { vi } from 'vitest';

type Result = { data: unknown; error: { code?: string; message?: string } | null };
type Call = { table: string; steps: { method: string; args: unknown[] }[] };

export function createFakeSupabase() {
  const fake = {
    /** What a query on a table answers. A function gets the call, so it can depend on it. */
    results: {} as Record<string, Result | ((call: Call) => Result)>,
    rpcResults: {} as Record<string, Result>,
    calls: [] as Call[],
    rpcCalls: [] as { name: string; args: unknown }[],
    session: null as null | { user: { id: string; email?: string } },
    authListeners: [] as ((event: string, session: unknown) => void)[],
    client: null as unknown,
  };

  function query(table: string) {
    const call: Call = { table, steps: [] };
    fake.calls.push(call);
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'insert', 'delete', 'update', 'eq', 'order', 'maybeSingle', 'single', 'returns']) {
      builder[method] = (...args: unknown[]) => {
        call.steps.push({ method, args });
        return builder;
      };
    }
    builder.then = (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) => {
      const found = fake.results[table];
      const result = typeof found === 'function' ? found(call) : found ?? { data: null, error: null };
      return Promise.resolve(result).then(resolve, reject);
    };
    return builder;
  }

  fake.client = {
    from: vi.fn((table: string) => query(table)),
    rpc: vi.fn((name: string, args: unknown) => {
      fake.rpcCalls.push({ name, args });
      return Promise.resolve(fake.rpcResults[name] ?? { data: null, error: null });
    }),
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: fake.session }, error: null })),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        fake.authListeners.push(listener);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signInWithPassword: vi.fn(() => Promise.resolve({ data: {}, error: null })),
      signUp: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      signOut: vi.fn(() => Promise.resolve({ error: null })),
    },
  };

  return fake;
}

export type FakeSupabase = ReturnType<typeof createFakeSupabase>;

/** Pretends someone signed in (or out, with null) and tells the app. */
export function setSession(fake: FakeSupabase, user: { id: string; email?: string } | null) {
  fake.session = user ? { user } : null;
  for (const listener of fake.authListeners) listener(user ? 'SIGNED_IN' : 'SIGNED_OUT', fake.session);
}
