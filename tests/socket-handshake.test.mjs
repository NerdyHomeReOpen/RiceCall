import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { handshakeQuery } = await import('@/main/socket/handshake');
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the handshake sends the token with the App version login sends', () => {
  assert.deepEqual(handshakeQuery('token'), { token: 'token', version });
});
