// The icon of the App, in every size in which a system draws it. A missing one is scaled from another and looks blurred.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) => readFileSync(new URL(`../resources/${name}`, import.meta.url));

// Apple's names for 16, 32, 128 and 256 pixels, and for 16 and 128 on a Retina display. ic12, the one of 64 pixels, would take the frame of macOS 26 away from some sizes.
const MAC_TYPES = ['ic04', 'ic05', 'ic07', 'ic08', 'ic11', 'ic13'];

test('the icon for macOS is a real icns file with the sizes up to the one of the picture', () => {
  const file = read('icon.icns');
  assert.equal(file.toString('latin1', 0, 4), 'icns');
  assert.equal(file.readUInt32BE(4), file.length);
  const types = [];
  for (let offset = 8; offset < file.length; offset += file.readUInt32BE(offset + 4)) types.push(file.toString('latin1', offset, offset + 4));
  assert.deepEqual(types.filter((type) => type !== 'info').sort(), MAC_TYPES);
});

test('the icon for Windows has the sizes of the lists, the taskbar and the large view', () => {
  const file = read('icon.ico');
  assert.deepEqual([file.readUInt16LE(0), file.readUInt16LE(2)], [0, 1]);

  // 0 stands for 256.
  const sizes = Array.from({ length: file.readUInt16LE(4) }, (_, index) => file[6 + index * 16] || 256);

  assert.deepEqual(sizes, [16, 32, 48, 256]);
});
