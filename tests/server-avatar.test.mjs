import assert from 'node:assert/strict';
import { test } from 'node:test';

const { getServerCardAvatarUrl } = await import('@/utils/server-avatar');

test('a group without a picture of its own gets the picture for the group card', () => {
  for (const avatarUrl of ['', null, undefined, '/default/serverAvatar.svg', '/default/serverAvatar.webp']) {
    assert.equal(getServerCardAvatarUrl(avatarUrl), '/server_def.png', String(avatarUrl));
  }
});

test('an uploaded picture is kept, also when its name looks like the default one', () => {
  for (const avatarUrl of ['https://example.com/images/serverAvatars/1.webp', '/uploads/serverAvatars/1.webp', 'https://example.com/default/serverAvatar.webp']) {
    assert.equal(getServerCardAvatarUrl(avatarUrl), avatarUrl);
  }
});
