import assert from 'node:assert/strict';
import { test } from 'node:test';

const { nextLoginPassword } = await import('@/utils/login-password');
const SAVED = { bob: 'bob-secret', bobby: 'bobby-secret' };
const readPassword = (account) => SAVED[account] ?? '';

// Types a name letter by letter and returns the password shown after each one.
function type(name, password = '') {
  return [...name].map((_, index) => (password = nextLoginPassword(password, { from: name.slice(0, index), to: name.slice(0, index + 1), readPassword })));
}

test('typing a remembered account fills in its password', () => {
  assert.equal(type('bob').at(-1), 'bob-secret');
});

test('typing on removes the password that was filled in', () => {
  assert.deepEqual(type('bobby').slice(2), ['bob-secret', '', 'bobby-secret']);
  assert.equal(type('bob2').at(-1), '');
});

test('a password typed by hand stays while an account without a saved one is typed', () => {
  assert.deepEqual(type('al', 'typed'), ['typed', 'typed']);
  assert.equal(nextLoginPassword('typed', { from: 'bob', to: 'bob2', readPassword }), 'typed');
});
