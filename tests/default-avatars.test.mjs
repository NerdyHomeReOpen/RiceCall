import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import sharp from 'sharp';

const FOLDER = fileURLToPath(new URL('../public/default/', import.meta.url));

const readPixels = (file) =>
  sharp(FOLDER + file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

test('a group without a picture of its own looks like a user without one', async () => {
  const user = await readPixels('userAvatar.webp');
  const group = await readPixels('serverAvatar.webp');
  assert.deepEqual([group.info.width, group.info.height], [user.info.width, user.info.height]);
  const difference = group.data.reduce((sum, value, index) => sum + Math.abs(value - user.data[index]), 0) / group.data.length;
  assert.ok(difference < 2, `${difference.toFixed(1)} of 255 away on average`);
  assert.ok(statSync(`${FOLDER}serverAvatar.webp`).size < 20000, 'the picture is too large');
});
