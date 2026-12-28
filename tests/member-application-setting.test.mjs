import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calls, getDefaultServer, openWindow } from './window-stubs.mjs';

const openSetting = (t, receiveApply) => openWindow(t, 'memberApplicationSetting', { server: getDefaultServer({ serverId: 'server', receiveApply, applyNotice: 'Rules' }) });
const update = () => calls.sent.at(-1)[1].update;

for (const receiveApply of [true, false]) {
  test(`a group that ${receiveApply ? 'takes' : 'refuses'} applications opens with the box ${receiveApply ? 'empty' : 'ticked'}`, async (t) => {
    const window = await openSetting(t, receiveApply);
    assert.equal(!!window.field('auto-reject').checked, !receiveApply);
  });

  test(`the box turns a group that ${receiveApply ? 'takes' : 'refuses'} applications into the other kind`, async (t) => {
    const window = await openSetting(t, receiveApply);
    await window.toggle(window.field('auto-reject'));
    await window.click('confirm');
    assert.deepEqual(update(), { receiveApply: !receiveApply, applyNotice: 'Rules' });
  });

  test(`new rules for a group that ${receiveApply ? 'takes' : 'refuses'} applications change nothing else`, async (t) => {
    const window = await openSetting(t, receiveApply);
    await window.write('apply-note', 'New rules');
    await window.click('confirm');
    assert.deepEqual(update(), { receiveApply, applyNotice: 'New rules' });
  });
}

test('the window explains what the rules are for', async (t) => {
  const window = await openSetting(t, true);
  assert.match(window.text(), /apply-member-note-description.*auto-reject-applications/);
});
