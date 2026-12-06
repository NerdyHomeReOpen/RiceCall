import assert from 'node:assert/strict';
import { test } from 'node:test';

const { isInvalidTokenError } = await import('@/api');

test('a rejected login token is recognised', () => {
  assert.equal(isInvalidTokenError(new Error('message:invalid-token')), true);
});

test('other failures are not mistaken for a rejected token', () => {
  assert.equal(isInvalidTokenError(new Error('message:account-suspended')), false);
  assert.equal(isInvalidTokenError(new Error('Version too low')), false);
  assert.equal(isInvalidTokenError(new TypeError('fetch failed')), false);
});
