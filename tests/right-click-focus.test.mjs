// A right click opens a menu and does not take the cursor out of the field in which somebody types.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';

import { document } from './dom-stubs.mjs';
import { draw } from './window-stubs.mjs';

// What the browser does on a press that nobody prevents: the focus goes to the field that was hit, or away.
function press(target, button) {
  let isPrevented = false;
  const event = { target, button, preventDefault: () => void (isPrevented = true) };
  document.listeners.filter(({ type }) => type === 'mousedown').forEach(({ listener }) => listener(event));
  return isPrevented ? 'stays' : 'goes';
}

const fields = { input: { nodeName: 'INPUT', type: 'text' }, textarea: { nodeName: 'TEXTAREA' }, editor: { nodeName: 'DIV', isContentEditable: true } };
const member = { nodeName: 'DIV' };

async function open(t, focused) {
  await draw(t, createElement('p', null, 'page'));
  document.activeElement = focused;
  t.after(() => void (document.activeElement = document.body));
}

for (const [name, field] of Object.entries(fields)) {
  test(`${name}: the cursor stays when a member is clicked with the right button`, async (t) => {
    await open(t, field);
    assert.equal(press(member, 2), 'stays');
  });

  test(`${name}: the left button, and the right one in another field, take the cursor as ever`, async (t) => {
    await open(t, field);
    assert.equal(press(member, 0), 'goes');
    assert.equal(press({ ...fields.input }, 2), 'goes');
  });
}

test('the right button does nothing else while nobody types', async (t) => {
  await open(t, { nodeName: 'INPUT', type: 'checkbox' });
  assert.equal(press(member, 2), 'goes');
});
