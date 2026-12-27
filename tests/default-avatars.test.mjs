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

test('a group without a picture of its own looks like a user without one, under both names that are stored', async () => {
  const expected = await readPixels('userAvatar.webp');

  for (const file of ['serverAvatar.webp', 'serverAvatar.svg']) {
    const { data, info } = await readPixels(file);
    assert.deepEqual([info.width, info.height], [expected.info.width, expected.info.height], file);
    const difference = data.reduce((sum, value, index) => sum + Math.abs(value - expected.data[index]), 0) / data.length;
    assert.ok(difference < 2, `${file}: ${difference.toFixed(1)} of 255 away on average`);
    assert.ok(statSync(FOLDER + file).size < 20000, `${file} is too large`);
  }
});
