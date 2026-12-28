import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import sharp from 'sharp';

const { CELLS, CELL_FOLDER } = createRequire(import.meta.url)('../scripts/cut-control-images.cjs');
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const STYLES = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8');

// The picture of a frame without transparency has magenta around its round corners and white where the avatar goes.
const OPEN_COLORS = [0xff00ffff, 0xffffffff];

const readPixels = async (path) => {
  const { data, info } = await sharp(PUBLIC + path)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return { width: info.width, height: info.height, at: (x, y) => data.readUInt32BE((y * info.width + x) * 4) };
};

test('every state of a control has the same pixels as its part of the picture', async () => {
  assert.ok(CELLS.length > 30, `only ${CELLS.length} states`);

  for (const { name, picture, left, top, width, height, isTurned, isOpenFrame } of CELLS) {
    const [source, cell] = await Promise.all([readPixels(picture), readPixels(`${CELL_FOLDER}/${name}.png`)]);
    assert.deepEqual([cell.width, cell.height], isTurned ? [height, width] : [width, height], name);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = isTurned ? cell.at(y, x) : cell.at(x, y);
        const original = source.at(left + x, top + y);
        const isOpen = isOpenFrame && OPEN_COLORS.includes(original);
        assert.equal(pixel, isOpen ? 0 : original, `${name} at ${x},${y}`);
      }
    }
  }
});

test('the frame of an avatar leaves the avatar visible', async () => {
  for (const state of ['online', 'offline']) {
    const frame = await readPixels(`${CELL_FOLDER}/friend-avatar-${state}.png`);
    assert.deepEqual([frame.width, frame.height], [42, 42]);
    assert.equal(frame.at(0, 0), 0, `${state}: the corner`);
    assert.equal(frame.at(21, 21), 0, `${state}: the middle`);
    assert.notEqual(frame.at(21, 0), 0, `${state}: the line`);
  }
});

test('the folder holds the states of the list and nothing else', () => {
  const files = readdirSync(PUBLIC + CELL_FOLDER).filter((file) => file !== '.DS_Store');
  assert.deepEqual(files.sort(), CELLS.map(({ name }) => `${name}.png`).sort());
});

test('every state is used, and loaded before it is needed', () => {
  // A picture that is first asked for on hover leaves the control without a frame until it is there.
  const [, preloaded] = STYLES.match(/body::after \{([^}]*)\}/) ?? [];

  assert.ok(preloaded, 'no rule loads the pictures');
  const rules = STYLES.replace(preloaded, '');

  // A picture that follows the theme is loaded in its colour, through its variable.
  const loaded = preloaded.replace(/var\((--[\w-]+)\)/g, (_, name) => STYLES.match(new RegExp(`${name}: ([^;]+);`))[1]);

  for (const { name } of CELLS) {
    const url = `url('/${CELL_FOLDER}/${name}.png')`;
    assert.ok(rules.includes(url), `${name} is not used`);
    if (/-(?:hover|active|disabled|selected)$/.test(name)) assert.ok(loaded.includes(url), `${name} is not loaded early`);
  }
});

test('the shadow of the bar at the top of a group begins right below the title bar', async () => {
  const [, top] = STYLES.match(/widgetbar_shadow\.png'\) (\d+) /) ?? [];
  const shadow = await readPixels('channel/widgetbar_shadow.png');
  const isEmpty = (y) => Array.from({ length: shadow.width }, (_, x) => shadow.at(x, y) & 0xff).every((alpha) => alpha === 0);
  assert.equal(isEmpty(Number(top)), false, `row ${top}, the first one that is drawn`);
});
