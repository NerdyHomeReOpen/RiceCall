import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getDirectMessagePair, isDirectMessageBetween, getDirectMessageTargetId } = await import('@/utils/direct-message');

test('the pair orders user IDs by code unit like Main Service, not by locale', () => {
  // localeCompare puts 'a' before 'B'; code unit order puts 'B' (0x42) before 'a' (0x61).
  assert.deepEqual(getDirectMessagePair('a', 'B'), { userId1: 'B', userId2: 'a' });

  assert.deepEqual(getDirectMessagePair('B', 'a'), { userId1: 'B', userId2: 'a' });
});

test('a message belongs to the conversation of its pair in either order', () => {
  const message = { userId1: 'B', userId2: 'a' };
  assert.equal(isDirectMessageBetween(message, 'a', 'B'), true);
  assert.equal(isDirectMessageBetween(message, 'B', 'a'), true);
  assert.equal(isDirectMessageBetween(message, 'a', 'c'), false);
});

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
