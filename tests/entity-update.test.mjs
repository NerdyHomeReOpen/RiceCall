import assert from 'node:assert/strict';
import { test } from 'node:test';

const { applyEntityUpdate } = await import('@/utils/entity-update');

test('outer keys replace the whole value and properties merge key by key', () => {
  const server = { serverId: 's1', name: 'old', tags: ['a', 'b'], properties: { serverPermissionLevel: 2, isFavorite: true } };
  const updated = applyEntityUpdate(server, { name: 'new', tags: ['c'], properties: { serverPermissionLevel: 5 } });

  assert.deepEqual(updated, { serverId: 's1', name: 'new', tags: ['c'], properties: { serverPermissionLevel: 5, isFavorite: true } });
});

test('an update without properties keeps the current properties', () => {
  const channel = { channelId: 'c1', name: 'old', properties: { isTextMuted: true } };
  const updated = applyEntityUpdate(channel, { name: 'new' });

  assert.equal(updated.name, 'new');
  assert.equal(updated.properties, channel.properties);
});

test('a type without properties is a plain partial update', () => {
  const friendGroup = { friendGroupId: 'g1', name: 'old', order: 0 };
  assert.deepEqual(applyEntityUpdate(friendGroup, { order: 3 }), { friendGroupId: 'g1', name: 'old', order: 3 });
});

test('the entity is not changed in place', () => {
  const member = { userId: 'u1', properties: { nickname: 'a' } };
  applyEntityUpdate(member, { properties: { nickname: 'b' } });
  assert.deepEqual(member, { userId: 'u1', properties: { nickname: 'a' } });
});
