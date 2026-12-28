import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import './dom-stubs.mjs';

const { parseColor, tintColor } = await import('@/utils/color');
const { applyThemeTint, TINTED_VARIABLES } = await import('@/utils/theme-tint');
const STYLES = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8');
const [, ROOT_STYLES] = STYLES.match(/\n:root \{([\s\S]*?)\n\}/);
const valueInStyles = (name) => ROOT_STYLES.match(new RegExp(`\\n\\s*${name}:\\s*([^;]+);`))?.[1];

const tint = (color, mainColor) => {
  const { r, g, b } = tintColor({ r: color[0], g: color[1], b: color[2] }, parseColor(mainColor));
  return [r, g, b];
};

const lightness = (color) => Math.min(...color) + Math.max(...color);

test('a tinted colour is close to the one that the theme should give it', () => {
  for (const [mainColor, color, expected] of [
    ['#7464ad', [216, 235, 242], [224, 222, 237]],
    ['#7464ad', [216, 218, 221], [211, 209, 230]],
    ['#7464ad', [222, 229, 235], [224, 222, 239]],
    ['#efd1ab', [216, 235, 242], [246, 230, 208]],
    ['#a4cfd5', [216, 218, 221], [203, 227, 230]],
  ]) {
    const tinted = tint(color, mainColor);
    for (const [i, channel] of tinted.entries()) assert.ok(Math.abs(channel - expected[i]) <= 6, `${mainColor}: ${tinted} instead of ${expected}`);
  }
});

const COLORS = [
  [0, 0, 0],
  [255, 255, 255],
  [97, 202, 241],
  [153, 153, 153],
  [12, 40, 7],
  [250, 251, 252],
];

test('a tinted colour is as light as before', () => {
  for (const mainColor of ['#7464ad', '#efd1ab', '#591234', '#313131', '#000', '#fff', '#f00', '#ff00fe', 'rgb(1, 0, 0)']) {
    for (const color of COLORS) assert.ok(Math.abs(lightness(tint(color, mainColor)) - lightness(color)) <= 1, `${color} on ${mainColor}`);
  }
});

test('black and white stay as they are on every theme', () => {
  for (const mainColor of ['#7464ad', '#313131', '#000', '#fff', '#f00']) {
    assert.deepEqual(tint([0, 0, 0], mainColor), [0, 0, 0]);
    assert.deepEqual(tint([255, 255, 255], mainColor), [255, 255, 255]);
  }
});

test('a grey, black or white theme makes everything grey', () => {
  for (const mainColor of ['#313131', '#000', '#fff']) {
    assert.deepEqual(tint([97, 202, 241], mainColor), [169, 169, 169]);
    assert.deepEqual(tint([153, 153, 153], mainColor), [153, 153, 153]);
  }
});

test('a theme with the full saturation gives it to everything, grey included', () => {
  assert.deepEqual(tint([51, 51, 51], '#f00'), [102, 0, 0]);
  assert.deepEqual(tint([204, 204, 204], '#f00'), [255, 153, 153]);
  assert.deepEqual(tint([204, 204, 204], 'rgb(0, 0, 40)'), [153, 153, 255]);
});

test('everything that follows the theme has a value of its own in the styles, and its picture exists', () => {
  assert.ok(TINTED_VARIABLES.length > 5);

  for (const name of TINTED_VARIABLES) {
    const value = valueInStyles(name);
    assert.ok(value, `${name} is not in :root`);
    const [, picture] = value.match(/^url\('([^']+)'\)$/) ?? [];

    if (picture) assert.ok(existsSync(fileURLToPath(new URL(`../public${picture}`, import.meta.url))), picture);
    else assert.ok(parseColor(value), `${name} is neither a picture nor a colour`);
  }

  const pictures = [...ROOT_STYLES.matchAll(/\n\s*(--tinted-[\w-]+):/g)].map(([, name]) => name);
  assert.deepEqual(pictures.sort(), TINTED_VARIABLES.filter((name) => name.startsWith('--tinted-')).sort());
});

test('the card of a user follows the theme with its frame and its last row, and the card of a VIP keeps its picture', () => {
  assert.ok(TINTED_VARIABLES.includes('--tinted-user-card-border'));
  assert.ok(TINTED_VARIABLES.includes('--tinted-user-card-badges'));
  assert.ok(!TINTED_VARIABLES.some((name) => /ucard_vip/.test(valueInStyles(name))));
});

// A page whose pictures are one pixel of a colour, or cannot be loaded.
function openPage(t, colors) {
  const shown = new Map();
  const waiting = [];
  t.mock.method(console, 'error', () => {});
  document.body.style = { setProperty: (name, value) => void shown.set(name, value), removeProperty: (name) => void shown.delete(name) };
  globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => valueInStyles(name) });

  globalThis.Image = class {
    naturalWidth = 1;
    naturalHeight = 1;

    async decode() {
      await new Promise((resolve) => waiting.push(resolve));
      if (!colors(this.src)) throw new Error('not found');
    }
  };

  const { createElement } = document;

  t.mock.method(document, 'createElement', (name) => {
    if (name !== 'canvas') return createElement(name);
    let data = null;

    return {
      getContext: () => ({
        drawImage: (image) => void (data = [...colors(image.src), 128]),
        getImageData: () => ({ data: Uint8ClampedArray.from(data), width: 1, height: 1 }),
        putImageData: (image) => void (data = [...image.data]),
      }),
      toDataURL: () => `data:${data}`,
    };
  });

  return { shown, load: () => waiting.splice(0).forEach((resolve) => resolve()) };
}

test('a theme colours every picture and colour of the list, and keeps what is see-through', async (t) => {
  const { shown, load } = openPage(t, () => [216, 235, 242]);
  const applied = applyThemeTint('#7464ad');
  load();
  await applied;
  assert.deepEqual([...shown.keys()].sort(), [...TINTED_VARIABLES].sort());

  for (const [name, value] of shown) {
    const color = parseColor(valueInStyles(name));
    assert.equal(value, color ? `rgb(${tint(Object.values(color), '#7464ad').join(', ')})` : `url(data:${tint([216, 235, 242], '#7464ad')},128)`);
  }
});

test('the default theme shows the pictures as they are, also after another theme', async (t) => {
  const { shown, load } = openPage(t, () => [216, 235, 242]);
  const applied = applyThemeTint('#7464ad');
  load();
  await applied;
  await applyThemeTint('#0073C6');
  assert.equal(shown.size, 0);
  const again = applyThemeTint('rgb(0, 115, 198)');
  load();
  await again;
  assert.equal(shown.size, 0);
});

test('only the last theme counts when they change faster than the pictures load', async (t) => {
  const { shown, load } = openPage(t, () => [216, 235, 242]);
  const first = applyThemeTint('#7464ad');
  const second = applyThemeTint('#0073c6');
  load();
  await Promise.all([first, second]);
  assert.equal(shown.size, 0);
});

test('a picture that cannot be loaded stays as it is, and the others still follow the theme', async (t) => {
  const broken = valueInStyles(TINTED_VARIABLES.find((name) => name.startsWith('--tinted-'))).slice(5, -2);
  const { shown, load } = openPage(t, (src) => (src.endsWith(broken) ? null : [216, 235, 242]));
  const applied = applyThemeTint('#efd1ab');
  load();
  await applied;
  assert.equal(shown.size, TINTED_VARIABLES.length - 1);
});
