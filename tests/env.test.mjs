import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, {
  MAIN_SERVICE_URL: 'https://api.example',
  MAIN_SERVICE_WS_URL: 'wss://api.example',
  DOCS_BASE_URL: 'https://docs.example',
  WEBSITE_PUBLIC_URL: 'https://www.example',
  SHOW_PUBLIC_URL: 'https://show.example',
  MAIN_SERVICE_DEV_URL: 'https://api-dev.example',
  MAIN_SERVICE_WS_DEV_URL: 'wss://api-dev.example',
  DOCS_BASE_DEV_URL: 'https://docs-dev.example',
  WEBSITE_PUBLIC_DEV_URL: 'https://www-dev.example',
  SHOW_PUBLIC_DEV_URL: 'https://show-dev.example',
});

const { default: Env } = await import('@/utils/env');

test('outside Electron the test server uses the built-in dev endpoints', async () => {
  await Env.load('dev');

  assert.deepEqual(
    [Env.get().MAIN_SERVICE_URL, Env.get().MAIN_SERVICE_WS_URL, Env.get().DOCS_BASE_URL, Env.get().WEBSITE_PUBLIC_URL, Env.get().SHOW_PUBLIC_URL],
    ['https://api-dev.example', 'wss://api-dev.example', 'https://docs-dev.example', 'https://www-dev.example', 'https://show-dev.example'],
  );
});

test('switching back to the production server uses the production endpoints again', async () => {
  await Env.load('dev');
  await Env.load('prod');
  assert.equal(Env.get().MAIN_SERVICE_URL, 'https://api.example');
});
