import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { createWindowOpenHandler } = await import('@/main/window/open-handler');
const main = readFileSync(new URL('../src/main/electron.ts', import.meta.url), 'utf8');

function open(url) {
  const opened = [];
  const answer = createWindowOpenHandler((address) => void opened.push(address))({ url });
  assert.deepEqual(answer, { action: 'deny' });
  return opened;
}

test('web addresses open in the browser', () => {
  for (const url of ['https://ricecall.com/terms', 'http://localhost:3001/', 'HTTPS://RICECALL.COM/']) assert.deepEqual(open(url), [url]);
});

test('other addresses are not handed to the system', () => {
  for (const url of ['mailto:user@example.com', 'ricecall://join', 'about:blank', 'not an address', '']) assert.deepEqual(open(url), [], url);
});

test('every window opens links through the same handler', () => {
  const handlers = [...main.matchAll(/setWindowOpenHandler\((.*)/g)].map((match) => match[1]);
  assert.deepEqual(handlers, Array(3).fill('handleWindowOpen);'));
  assert.equal(main.match(/new BrowserWindow\(/g).length, handlers.length);
  assert.equal(main.match(/shell\.openExternal/g).length, 1);
});
