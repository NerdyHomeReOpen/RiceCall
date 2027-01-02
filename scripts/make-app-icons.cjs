// Makes the icons of the App from resources/icon.png: `node scripts/make-app-icons.cjs`, on macOS, which has the tool for its own format.
// The picture has 300 pixels, so a size above 256 would only be a blurred copy.
const { execFileSync } = require('node:child_process');

const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const sharp = require('sharp');
const RESOURCES = join(__dirname, '../resources');

// The size and its scale on the display. Without 32 at 2, macOS 26 puts its grey frame around the icon in every size; with it, the ones from 36 to 64 pixels have none.
const MAC_SIZES = [
  [16, 1],
  [16, 2],
  [32, 1],
  [128, 1],
  [128, 2],
  [256, 1],
];

const WINDOWS_SIZES = [16, 32, 48, 256];
const draw = (size) => sharp(`${RESOURCES}/icon.png`).resize(size, size).ensureAlpha();

async function makeMacIcon() {
  const folder = mkdtempSync(join(tmpdir(), 'icon-'));
  const iconset = join(folder, 'icon.iconset');
  mkdirSync(iconset);

  try {
    await Promise.all(MAC_SIZES.map(([size, scale]) => draw(size * scale).toFile(`${iconset}/icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`)));
    execFileSync('iconutil', ['-c', 'icns', '-o', `${RESOURCES}/icon.icns`, iconset]);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

// Not every program on Windows reads a small icon that is a PNG, so these are bitmaps: the rows from the bottom up, then a mask that the alpha channel replaces.
async function drawBitmap(size) {
  const pixels = await draw(size).raw().toBuffer();
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const rows = Array.from({ length: size }, (_, row) => pixels.subarray((size - 1 - row) * size * 4, (size - row) * size * 4));
  const colors = Buffer.concat(rows);
  for (let at = 0; at < colors.length; at += 4) [colors[at], colors[at + 2]] = [colors[at + 2], colors[at]];
  return Buffer.concat([header, colors, Buffer.alloc(Math.ceil(size / 32) * 4 * size)]);
}

async function makeWindowsIcon() {
  const pictures = await Promise.all(WINDOWS_SIZES.map((size) => (size === 256 ? draw(size).png().toBuffer() : drawBitmap(size))));
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;

  pictures.forEach((picture, index) => {
    const entry = header.subarray(6 + index * 16);

    // 0 stands for 256.
    entry[0] = entry[1] = WINDOWS_SIZES[index] % 256;

    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(picture.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += picture.length;
  });

  writeFileSync(`${RESOURCES}/icon.ico`, Buffer.concat([header, ...pictures]));
}

Promise.all([makeMacIcon(), makeWindowsIcon()]);
