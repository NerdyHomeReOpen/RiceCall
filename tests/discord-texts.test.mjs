// Discord shows the texts to others, and one that StaticJson does not have would show its key.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));
const TEXTS = ['chat-with-members', 'friend-page', 'home-page', 'join-discord-server', 'login-page', 'server-page', 'un-login', 'user', 'viewing-friend-page', 'viewing-home-page'];

test('every text for Discord is one of those in rpc.json of StaticJson', () => {
  const files = readdirSync(SOURCE, { recursive: true }).filter((file) => /\.tsx?$/.test(file));
  const used = files.flatMap((file) => [...readFileSync(join(SOURCE, file), 'utf8').matchAll(/t\('rpc:([\w-]+)'/g)].map(([, key]) => key));
  assert.ok(used.length > 0);

  assert.deepEqual(
    [...new Set(used)].filter((key) => !TEXTS.includes(key)),
    [],
  );
});
