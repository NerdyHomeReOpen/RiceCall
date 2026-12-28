// Shared fetch stubs for the api tests.
export const json = (status, body) => new Response(JSON.stringify(body), { status });

export const html = (status) => new Response('<html>Bad gateway</html>', { status, headers: { 'Content-Type': 'text/html' } });

// Retries wait with backoff; fake timers let each test step through the waits instantly.
export function stubFetch(t, responses) {
  const calls = [];
  t.mock.timers.enable({ apis: ['setTimeout'] });

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), path: new URL(url).pathname, method: init?.method ?? 'GET', headers: new Headers(init?.headers), signal: init?.signal, cache: init?.cache });
    const next = responses[Math.min(calls.length, responses.length) - 1];
    if (next instanceof Error) throw next;
    return next();
  });

  return calls;
}

export async function settle(t, promise) {
  let isDone = false;

  promise.then(
    () => (isDone = true),
    () => (isDone = true),
  );

  while (!isDone) {
    await new Promise((resolve) => setImmediate(resolve));
    t.mock.timers.tick(10_000);
  }

  return promise;
}
