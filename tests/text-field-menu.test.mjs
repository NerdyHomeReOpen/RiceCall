import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { calls, draw, tell } from './window-stubs.mjs';

const { default: TextFieldMenu } = await import('@/providers/TextFieldMenu');
const COMMANDS = ['cut', 'copy', 'paste', 'delete', 'select-all'];
const isGrey = (node) => node.attributes.class.split(' ').includes('disabled');

async function openMenu(t, state) {
  const screen = await draw(t, createElement(TextFieldMenu));
  await tell('text-field-menu', { x: 10, y: 20, canCut: true, canCopy: true, canPaste: true, canDelete: true, ...state });
  const items = () => screen.all((node) => COMMANDS.includes(node.ownText));

  return {
    ...screen,
    labels: () => items().map((node) => node.ownText),
    grey: () =>
      items()
        .filter(isGrey)
        .map((node) => node.ownText),
  };
}

test('a text field has a menu of its own for the clipboard', async (t) => {
  const menu = await openMenu(t);
  assert.deepEqual(menu.labels(), COMMANDS);
  assert.deepEqual(menu.grey(), []);
});

test('what the text field cannot do now is grey', async (t) => {
  assert.deepEqual((await openMenu(t, { canCut: false, canCopy: false, canDelete: false })).grey(), ['cut', 'copy', 'delete']);
  assert.deepEqual((await openMenu(t, { canCut: false, canCopy: false })).grey(), ['cut', 'copy']);
  assert.deepEqual((await openMenu(t, { canPaste: false })).grey(), ['paste']);
});

test('each item does its own work on the text field, and the menu closes', async (t) => {
  for (const [label, command] of Object.entries({ 'cut': 'cut', 'copy': 'copy', 'paste': 'paste', 'delete': 'delete', 'select-all': 'selectAll' })) {
    const menu = await openMenu(t);
    await menu.click(label);
    assert.deepEqual(calls.edited, [command]);
    assert.deepEqual(menu.labels(), []);
  }
});

test('the text field keeps the focus while the menu is used', async (t) => {
  const menu = await openMenu(t);
  let isPrevented = false;
  menu.withText('paste')[0].dispatch('mousedown', null, { preventDefault: () => void (isPrevented = true) });
  assert.equal(isPrevented, true);
});
