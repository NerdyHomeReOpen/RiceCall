// A window shows what the App already holds, and reads the rest once it is open. Nobody is told when that fails: the place stays empty.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useState } from 'react';

import { actions, calls, draw, getDefaultServer, getDefaultUser, store } from './window-stubs.mjs';

const { useLoaded } = await import('@/hooks/useLoaded');
const { useAppSelector } = await import('@/hooks/useStore');
const LOGGED_IN = getDefaultUser({ userId: 'me' });
const server = (serverId, name = serverId) => getDefaultServer({ serverId, name });
const change = (action) => act(async () => void store.dispatch(action));

// A window about one group. `holds` lets it use the groups of the App.
async function open(t, { serverId = 'a', holds = true, user = LOGGED_IN, servers = [] } = {}) {
  store.dispatch(actions.setUser(user));
  store.dispatch(actions.setServers(servers));
  const questions = [];
  const read = (query) => new Promise((resolve) => questions.push({ query, resolve }));
  const seen = [];
  let ask;

  const Window = () => {
    const [id, setId] = useState(serverId);
    ask = setId;
    const query = id && { serverId: id };
    const held = useAppSelector((state) => state.servers.data.find((item) => item.serverId === query?.serverId));
    const loaded = useLoaded(read, query, holds ? held : null);
    seen.push(loaded);
    return createElement('div', null, loaded === undefined ? 'unknown' : loaded === null ? 'none' : loaded.name);
  };

  const page = await draw(t, createElement(Window));

  return {
    ...page,
    seen,
    asked: () => questions.map((question) => question.query.serverId),
    answer: (index, result) => act(async () => questions[index].resolve(result)),
    ask: (next) => act(async () => ask(next)),
  };
}

test('what the App holds is there from the first drawing, and nothing is read', async (t) => {
  const page = await open(t, { servers: [server('a')] });
  assert.deepEqual([page.seen[0].name, page.text(), page.asked()], ['a', 'a', []]);
});

test('what the App does not hold is read once', async (t) => {
  const page = await open(t, { servers: [server('b')] });
  assert.deepEqual([page.text(), page.asked()], ['unknown', ['a']]);
  await page.answer(0, { ok: true, data: server('a') });
  await change(actions.setServers([]));
  assert.deepEqual([page.text(), page.asked()], ['a', ['a']]);
});

test('a window that is there before the data of the App waits for it, and then reads only what is missing', async (t) => {
  const nobody = getDefaultUser({ userId: '' });

  for (const [servers, text, asked] of [
    [[server('a')], 'a', []],
    [[], 'unknown', ['a']],
  ]) {
    const page = await open(t, { user: nobody });
    assert.deepEqual([page.text(), page.asked()], ['unknown', []]);

    // As StoreSyncer does it: the user first, the lists after it, all at once.
    await act(async () => {
      store.dispatch(actions.setUser(LOGGED_IN));
      store.dispatch(actions.setServers(servers));
    });

    assert.deepEqual([page.text(), page.asked()], [text, asked]);
  }
});

test('that there is none is an answer, and is not the same as not knowing it', async (t) => {
  const page = await open(t);
  await page.answer(0, { ok: true, data: null });
  assert.equal(page.text(), 'none');
});

test('after a failure the place stays empty: no message, no second attempt, a line in the log', async (t) => {
  const { mock } = t.mock.method(window.electronLog, 'warn', () => {});
  const page = await open(t);
  await page.answer(0, { ok: false, error: { status: 500, message: 'message:internal-server-error' } });
  await change(actions.setUser({ ...LOGGED_IN, level: 9 }));
  assert.deepEqual([page.text(), page.asked(), calls.opened], ['unknown', ['a'], []]);
  assert.match(mock.calls.map(({ arguments: parts }) => parts.join(' ')).join('\n'), /message:internal-server-error/);
});

test('a window keeps what it showed when it opened, whatever the App gets later', async (t) => {
  const page = await open(t, { servers: [server('a', 'before')] });
  await change(actions.setServers([server('a', 'after')]));
  assert.equal(page.text(), 'before');
  await change(actions.setServers([]));
  assert.deepEqual([page.text(), page.asked()], ['before', []]);
});

test('a question about something else never shows the one before, whichever answer comes last', async (t) => {
  const page = await open(t, { holds: false });
  await page.answer(0, { ok: true, data: server('a') });
  await page.ask('b');
  assert.deepEqual([page.text(), page.asked()], ['unknown', ['a', 'b']]);
  await page.ask('c');
  await page.answer(2, { ok: true, data: server('c') });
  await page.answer(1, { ok: true, data: server('b') });
  assert.equal(page.text(), 'c');
});

test('nothing is read before it is needed, and what was read is not read again', async (t) => {
  const page = await open(t, { serverId: null });
  assert.deepEqual([page.text(), page.asked()], ['unknown', []]);
  await page.ask('a');
  await page.answer(0, { ok: true, data: server('a') });
  await page.ask(null);
  assert.equal(page.text(), 'unknown');
  await page.ask('a');
  assert.deepEqual([page.text(), page.asked()], ['a', ['a']]);
});
