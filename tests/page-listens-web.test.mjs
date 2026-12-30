// Main Service tells a user only once, right after the connection, who speaks and which channel to join. So the connection waits for the page that is to hear it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openTab } from './web-page-stubs.mjs';

const accept = (token) => [200, { message: 'success', data: { token } }];

test('a login that is faster than the page connects once the page listens', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/', { isListening: false });
  await tab.answer(...accept('renewed'));
  assert.deepEqual(tab.connections, []);
  page.listen();
  assert.deepEqual(tab.connections, ['renewed']);
});

test('a login that is slower than the page connects at once', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  await tab.load('/');
  assert.deepEqual(tab.connections, []);
  await tab.answer(...accept('renewed'));
  assert.deepEqual(tab.connections, ['renewed']);
});

test('a page that says twice that it listens keeps its connection', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/');
  await tab.answer(...accept('renewed'));
  page.listen();
  assert.deepEqual(tab.connections, ['renewed']);
});

test('every reload waits for its own page', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  await tab.load('/');
  await tab.answer(...accept('first'));

  for (const token of ['second', 'third']) {
    const { length } = tab.connections;
    const page = await tab.reload({ isListening: false });
    await tab.answer(...accept(token));
    assert.equal(tab.connections.length, length);
    page.listen();
    assert.equal(tab.connections.at(-1), token);
  }

  assert.equal(tab.connections.length, 3);
});

test('a token that is renewed before the page listens is the one it connects with', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/', { isListening: false });
  await tab.answer(...accept('first'));
  const renewal = page.main.renewToken();
  await tab.settle();
  await tab.answer(...accept('second'));
  await renewal;
  page.listen();
  assert.deepEqual(tab.connections, ['second']);
});

test('a user who has logged out before the page listens is not connected, and the next login is', async (t) => {
  const tab = openTab(t, { token: 'kept' });
  const page = await tab.load('/', { isListening: false });
  await tab.answer(...accept('first'));
  await page.main.logout();
  page.listen();
  assert.deepEqual(tab.connections, []);
  const loginPage = await tab.follow();
  const login = loginPage.main.login({ account: 'account', password: 'password' });
  await tab.settle();
  await tab.answer(...accept('second'));
  await login;
  await tab.follow();
  await tab.answer(...accept('second'));
  assert.deepEqual(tab.connections, ['second']);
});
