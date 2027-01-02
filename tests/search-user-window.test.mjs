import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openWindow } from './window-stubs.mjs';

const FIELD = 'search-query';
const NOBODY = /user-not-found/;

test('Enter looks for the person like the button', async (t) => {
  const byKey = await openWindow(t, 'searchUser');
  await byKey.write(FIELD, 'ann');
  assert.doesNotMatch(byKey.text(), NOBODY);
  await byKey.press(FIELD, 'Enter', { isComposing: true });
  assert.doesNotMatch(byKey.text(), NOBODY, 'an Enter that picks a word of an input method');
  await byKey.press(FIELD, 'Enter');
  assert.match(byKey.text(), NOBODY);
  const byButton = await openWindow(t, 'searchUser');
  await byButton.write(FIELD, 'ann');
  await byButton.click('next');
  assert.match(byButton.text(), NOBODY);
});

test('Enter does nothing while there is nothing to look for', async (t) => {
  const window = await openWindow(t, 'searchUser');
  await window.press(FIELD, 'Enter');
  await window.write(FIELD, '  ');
  await window.press(FIELD, 'Enter');
  assert.doesNotMatch(window.text(), NOBODY);
});

test('the field takes no more than Main Service searches for', async (t) => {
  const window = await openWindow(t, 'searchUser');
  const [field] = window.all((node) => node.nodeName === 'INPUT');
  assert.equal(field.attributes.maxLength, '100');
});
