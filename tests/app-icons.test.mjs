// The icon of the App, in every size in which a system draws it. A missing one is scaled from another and looks blurred.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';

const read = (name) => readFileSync(new URL(`../resources/${name}`, import.meta.url));

// The types that Apple gives the sizes. ic12, the one of 64 pixels, would take the frame of macOS 26 away from some sizes.
const MAC_SIZES = { ic04: 16, ic05: 32, ic07: 128, ic08: 256, ic11: 32, ic13: 256 };

// How far the picture is from the large one in the same size, 0 to 255 for a channel. Colours that nobody sees do not count.
async function getDistance(pixels, size) {
  const expected = await sharp(read('icon.png')).resize(size, size).ensureAlpha().raw().toBuffer();
  const getSeen = (data, index) => data[index] * (index % 4 === 3 ? 1 : data[index - (index % 4) + 3] / 255);
  return expected.reduce((sum, _, index) => sum + Math.abs(getSeen(expected, index) - getSeen(pixels, index)), 0) / expected.length;
}

test('the icon for macOS is a real icns file with the sizes up to the one of the picture', async () => {
  const file = read('icon.icns');
  assert.equal(file.toString('latin1', 0, 4), 'icns');
  assert.equal(file.readUInt32BE(4), file.length);
  const sizes = {};

  for (let offset = 8; offset < file.length; offset += file.readUInt32BE(offset + 4)) {
    const type = file.toString('latin1', offset, offset + 4);
    const data = file.subarray(offset + 8, offset + file.readUInt32BE(offset + 4));
    if (type === 'info') continue;
    sizes[type] = MAC_SIZES[type];

    // The two smallest are in a format of Apple's own.
    if (data.toString('latin1', 0, 4) === 'ARGB') continue;

    const { data: pixels, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [MAC_SIZES[type], MAC_SIZES[type]], type);
    assert.ok((await getDistance(pixels, info.width)) < 2, type);
  }

  assert.deepEqual(sizes, MAC_SIZES);
});

test('the icon for Windows has the sizes of the lists, the taskbar and the large view', async () => {
  const file = read('icon.ico');
  const sizes = [];

  for (let index = 0; index < file.readUInt16LE(4); index++) {
    const entry = file.subarray(6 + index * 16);
    const size = entry[0] || 256;
    const data = file.subarray(entry.readUInt32LE(12), entry.readUInt32LE(12) + entry.readUInt32LE(8));
    sizes.push(size);

    // A bitmap has its rows from the bottom up and its colours as blue, green, red, alpha.
    const pixels =
      size === 256
        ? await sharp(data).ensureAlpha().raw().toBuffer()
        : Buffer.from(Array.from({ length: size * size * 4 }, (_, at) => data[40 + (size - 1 - Math.floor(at / (size * 4))) * size * 4 + (at % (size * 4)) + [2, 0, -2, 0][at % 4]]));

    assert.ok((await getDistance(pixels, size)) < 2, `${size}`);
  }

  assert.deepEqual(sizes, [16, 32, 48, 256]);
});
