import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SOCKET_RECONNECT_DELAY_MS, startApp } from './main-process-stubs.mjs';

test('a login that is faster than the page connects once the page listens', async (t) => {
  const app = await startApp(t, { isPageListening: false });
  assert.equal(app.countConnections(), 0);
  app.loadPage();
  assert.equal(app.countConnections(), 1);
});

test('a login after the page has loaded connects at once', async (t) => {
  const app = await startApp(t);
  assert.equal(app.countConnections(), 1);
});

test('a reloaded page gets a new connection, and the user does not leave the channel for it', async (t) => {
  const app = await startApp(t);
  app.loadPage();
  await app.wait(SOCKET_RECONNECT_DELAY_MS);
  assert.equal(app.countConnections(), 2);
  assert.ok(!app.events.includes('server told'));
  assert.ok(!app.events.includes('socket closed'));
});

test('the page that reloads after logging out does not connect, and the next login does', async (t) => {
  const app = await startApp(t);
  await app.logout();
  app.loadPage();
  await app.wait(SOCKET_RECONNECT_DELAY_MS * 10);
  assert.equal(app.countConnections(), 1);
  app.login();
  assert.equal(app.countConnections(), 2);
});

test('a login that is faster than the page that reloads after logging out connects again for it', async (t) => {
  const app = await startApp(t);
  await app.logout();
  app.login();
  app.loadPage();
  await app.wait(SOCKET_RECONNECT_DELAY_MS);
  assert.equal(app.countConnections(), 3);
});

test('a page that reloads after Main Service has ended the connection does not take it back', async (t) => {
  const app = await startApp(t);
  app.endConnection();
  app.loadPage();
  await app.wait(SOCKET_RECONNECT_DELAY_MS * 10);
  assert.equal(app.countConnections(), 1);
});

test('a page that reloads while the connection is lost leaves the reconnecting to Socket.IO', async (t) => {
  const app = await startApp(t, { server: 'unreachable' });
  app.loadPage();
  await app.wait(SOCKET_RECONNECT_DELAY_MS * 10);
  assert.equal(app.countConnections(), 0);
});
