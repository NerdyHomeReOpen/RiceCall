// A message has a size and a colour only if its writer chose them; without them it looks the way its reader has set it.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { act } from 'react';

import { document } from './dom-stubs.mjs';
import { openBox } from './editor-stubs.mjs';

const { DEFAULT_EMOJIS } = await import('@/constants');
const EMOJI = DEFAULT_EMOJIS[0].code;
const RED = '#ff0000';
const READER_SIZE = 14;

let stored;

window.ipcRenderer.getFontSize = () => READER_SIZE;
Object.assign(window.localStorage, { getItem: (key) => stored[key] ?? null, setItem: (key, value) => void (stored[key] = value) });

beforeEach(() => {
  stored = { 'recent-text-colors': JSON.stringify([RED]) };
});

const findNode = (matches) => document.body.find((node) => node.nodeType === 1 && matches(node));
const findByPicture = (picture) => findNode((node) => node.attributes.class?.includes(picture));
const press = (node) => act(async () => ['mousedown', 'click'].forEach((type) => node.dispatch(type)));
const openPicker = () => press(findByPicture('FaceButton.png'));
const getSizeList = () => findNode((node) => node.nodeName === 'SELECT');
const getSwatch = () => findByPicture('color-box').firstChild;

async function chooseSize(size) {
  await openPicker();

  await act(async () => {
    getSizeList().value = size;
    getSizeList().dispatch('change');
  });
}

async function chooseColor() {
  await openPicker();
  await act(async () => findByPicture('color-box').dispatch('mousedown'));
  await press(findNode((node) => node.attributes['aria-label'] === RED));
}

const span = (style, text) => `<span style="${style}">${text}</span>`;

for (const name of ['message', 'directMessage']) {
  test(`${name}: a text without a chosen size and colour is sent without them`, async (t) => {
    const box = await openBox(t, name);
    await box.type('one');
    assert.equal(await box.saved(), '<p>one</p>');

    // The first message and an emoji bring none in either.
    await box.type('two');

    await openPicker();
    await press(findByPicture('emoji-grid').firstChild);
    await box.type('three');
    assert.equal(await box.saved(), `<p>two:${EMOJI}:three</p>`);
  });

  test(`${name}: a pasted text without a chosen size and colour is sent without them`, async (t) => {
    const box = await openBox(t, name);
    await box.paste('one\ntwo');
    assert.equal(await box.saved(), '<p>one<br>two</p>');
  });

  test(`${name}: a chosen size is sent, also with the next message`, async (t) => {
    const box = await openBox(t, name);
    await chooseSize('20px');

    for (const text of ['one', 'two']) {
      await box.type(text);
      assert.equal(await box.saved(), `<p>${span('font-size: 20px', text)}</p>`);
    }
  });

  test(`${name}: a chosen colour is sent, also with the next message`, async (t) => {
    const box = await openBox(t, name);
    await chooseColor();

    for (const text of ['one', 'two']) {
      await box.type(text);
      assert.equal(await box.saved(), `<p>${span(`color: ${RED}`, text)}</p>`);
    }
  });

  test(`${name}: a pasted text takes the chosen size and colour`, async (t) => {
    const box = await openBox(t, name);
    await chooseSize('20px');
    await chooseColor();
    await box.paste('one\n\ntwo');
    const content = await box.saved();
    for (const text of ['one', 'two']) assert.match(content, new RegExp(`<p><span style="(?=[^"]*font-size: 20px)(?=[^"]*color: ${RED})[^"]*">${text}</span></p>`));

    // The same behind a text and in the next message.
    await box.type('three ');

    await box.paste('four');
    assert.match(await box.saved(), /^<p><span style="[^"]+">three four<\/span><\/p>$/);
  });

  test(`${name}: the picker shows how the text looks until a size and a colour are chosen`, async (t) => {
    await openBox(t, name);
    await openPicker();
    assert.equal(getSizeList().options.find((option) => option.selected).value, `${READER_SIZE}px`);
    assert.equal(getSwatch().style.backgroundColor, 'var(--text-color)');
    await chooseSize('20px');
    await chooseColor();
    await openPicker();
    assert.equal(getSizeList().options.find((option) => option.selected).value, '20px');
    assert.equal(getSwatch().style.backgroundColor, RED);
  });
}

test('a window for private messages begins with the size and the colour that were chosen last', async (t) => {
  await openBox(t, 'directMessage');
  await chooseSize('20px');
  await chooseColor();
  const box = await openBox(t, 'directMessage');

  for (const text of ['one', 'two']) {
    await box.type(text);
    assert.match(await box.saved(), new RegExp(`^<p><span style="(?=[^"]*font-size: 20px)(?=[^"]*color: ${RED})[^"]*">${text}</span></p>$`));
  }
});

test('the picker shows the size and the colour that were chosen last', async (t) => {
  Object.assign(stored, { 'dm-font-size': '20px', 'dm-text-color': RED });
  await openBox(t, 'directMessage');
  await openPicker();
  assert.equal(getSizeList().options.find((option) => option.selected).value, '20px');
  assert.equal(getSwatch().style.backgroundColor, RED);
});

for (const [size, color, style] of [
  ['20px', null, 'font-size: 20px'],
  [null, RED, `color: ${RED}`],
  ['25px', RED, `color: ${RED}`],
  ['20px', 'var(--text-color)', 'font-size: 20px'],
]) {
  test(`with the size ${size} and the colour ${color} from the last time, a message has only "${style}"`, async (t) => {
    Object.assign(stored, { 'dm-font-size': size, 'dm-text-color': color });
    const box = await openBox(t, 'directMessage');
    await box.type('one');
    assert.equal(await box.saved(), `<p>${span(style, 'one')}</p>`);
  });
}
