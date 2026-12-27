import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getDirectMessageTargetId } = await import('@/utils/direct-message');

test('the target is the sender of a received message', () => {
  const message = { type: 'dm', userId1: 'u1', userId2: 'u2', sender: { userId: 'u2' } };
  assert.equal(getDirectMessageTargetId(message, 'u1'), 'u2');
});

test('the target of an own message or a notice is the other user of the pair', () => {
  const ownMessage = { type: 'dm', userId1: 'u1', userId2: 'u2', sender: { userId: 'u1' } };
  const notice = { type: 'warn', userId1: 'u1', userId2: 'u2' };
  assert.equal(getDirectMessageTargetId(ownMessage, 'u1'), 'u2');
  assert.equal(getDirectMessageTargetId(notice, 'u2'), 'u1');
});
