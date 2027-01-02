// The pictures that scripts make: the icons of the App have every size, and the states of the controls are the same as their parts of the large pictures.
const assert = require('node:assert/strict');

const { readFileSync, readdirSync } = require('node:fs');
const sharp = require('sharp');
const { CELLS, CELL_FOLDER } = require('./cut-control-images.cjs');
const RESOURCES = 'resources';
const styles = readFileSync('src/globals.css', 'utf8');

// Apple's names for 16, 32, 128 and 256 pixels, and for 16 and 128 on a Retina display. ic12, the one of 64 pixels, would take the frame of macOS 26 away from some sizes.
const MAC_TYPES = ['ic04', 'ic05', 'ic07', 'ic08', 'ic11', 'ic13'];

const WINDOWS_SIZES = [16, 32, 48, 256];

// The picture of a frame without transparency has magenta around its round corners and white where the avatar goes.
const OPEN_COLORS = [0xff00ffff, 0xffffffff];

async function readPixels(path) {
  const { data, info } = await sharp(`public/${path}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, at: (x, y) => data.readUInt32BE((y * info.width + x) * 4) };
}

// A size that is missing is scaled from another and looks blurred.
function checkMacIcon() {
  const file = readFileSync(`${RESOURCES}/icon.icns`);
  assert.equal(file.toString('latin1', 0, 4), 'icns', 'resources/icon.icns is another kind of file');
  assert.equal(file.readUInt32BE(4), file.length, 'resources/icon.icns is not complete');
  const types = [];
  for (let offset = 8; offset < file.length; offset += file.readUInt32BE(offset + 4)) types.push(file.toString('latin1', offset, offset + 4));
  assert.deepEqual(types.filter((type) => type !== 'info').sort(), MAC_TYPES, 'resources/icon.icns has other sizes');
}

function checkWindowsIcon() {
  const file = readFileSync(`${RESOURCES}/icon.ico`);
  assert.deepEqual([file.readUInt16LE(0), file.readUInt16LE(2)], [0, 1], 'resources/icon.ico is another kind of file');

  // 0 stands for 256.
  const sizes = Array.from({ length: file.readUInt16LE(4) }, (_, index) => file[6 + index * 16] || 256);

  assert.deepEqual(sizes, WINDOWS_SIZES, 'resources/icon.ico has other sizes');
}

async function checkCell({ name, picture, left, top, width, height, isTurned, isOpenFrame }) {
  const [source, cell] = await Promise.all([readPixels(picture), readPixels(`${CELL_FOLDER}/${name}.png`)]);
  assert.deepEqual([cell.width, cell.height], isTurned ? [height, width] : [width, height], `${name} has another size than its part of ${picture}`);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const original = source.at(left + x, top + y);
      const isOpen = isOpenFrame && OPEN_COLORS.includes(original);
      assert.equal(isTurned ? cell.at(y, x) : cell.at(x, y), isOpen ? 0 : original, `${name} is not its part of ${picture}, at ${x},${y}`);
    }
  }
}

async function checkAvatarFrame(state) {
  const frame = await readPixels(`${CELL_FOLDER}/friend-avatar-${state}.png`);
  assert.deepEqual([frame.width, frame.height], [42, 42], `The ${state} frame has another size than the avatar`);
  assert.equal(frame.at(0, 0), 0, `The ${state} frame fills the corner`);
  assert.equal(frame.at(21, 21), 0, `The ${state} frame covers the avatar`);
  assert.notEqual(frame.at(21, 0), 0, `The ${state} frame has no line`);
}

function checkUse() {
  const files = readdirSync(`public/${CELL_FOLDER}`).filter((file) => file !== '.DS_Store');
  assert.deepEqual(files.sort(), CELLS.map(({ name }) => `${name}.png`).sort(), `public/${CELL_FOLDER} holds other states than the list`);

  // A picture that is first asked for on hover leaves the control without a frame until it is there.
  const [, preloaded] = styles.match(/body::after \{([^}]*)\}/) ?? [];

  assert.ok(preloaded, 'No rule loads the pictures before they are needed');
  const rules = styles.replace(preloaded, '');

  // A picture that follows the theme is loaded in its colour, through its variable.
  const loaded = preloaded.replace(/var\((--[\w-]+)\)/g, (_, name) => styles.match(new RegExp(`${name}: ([^;]+);`))[1]);

  for (const { name } of CELLS) {
    const url = `url('/${CELL_FOLDER}/${name}.png')`;
    assert.ok(rules.includes(url), `${name} is not used`);
    if (/-(?:hover|active|disabled|selected)$/.test(name)) assert.ok(loaded.includes(url), `${name} is not loaded before it is needed`);
  }
}

// It begins right below the title bar.
async function checkBarShadow() {
  const [, top] = styles.match(/widgetbar_shadow\.png'\) (\d+) /) ?? [];
  const shadow = await readPixels('channel/widgetbar_shadow.png');
  const isEmpty = Array.from({ length: shadow.width }, (_, x) => shadow.at(x, Number(top)) & 0xff).every((alpha) => alpha === 0);
  assert.equal(isEmpty, false, `Row ${top} of widgetbar_shadow.png, the first one that is drawn, is empty`);
}

const checks = [checkMacIcon, checkWindowsIcon, checkUse, checkBarShadow, ...['online', 'offline'].map((state) => () => checkAvatarFrame(state)), ...CELLS.map((cell) => () => checkCell(cell))];

async function runChecks() {
  for (const check of checks) {
    try {
      await check();
    } catch (e) {
      process.stderr.write(`${e.message}\n`);
      process.exitCode = 1;
    }
  }
}

void runChecks();
