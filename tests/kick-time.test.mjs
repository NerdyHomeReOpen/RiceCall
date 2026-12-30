// How long somebody is kept out is what the window shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { calls, getDefaultUser, openWindow } from './window-stubs.mjs';

const { getDefaultChannel } = await import('@/utils/default');
const NOW = 1_767_200_400_000;
const UNITS_MS = { seconds: 1000, minutes: 60_000, hours: 3_600_000, days: 86_400_000, month: 30 * 86_400_000, years: 360 * 86_400_000 };
const member = { ...getDefaultUser({ userId: 'other' }), properties: { nickname: '' } };

const WINDOWS = {
  kickMemberFromChannel: { event: 'blockUserFromChannel', data: { serverId: 'server', channel: getDefaultChannel({ channelId: 'channel' }), member } },
  kickMemberFromServer: { event: 'blockUserFromServer', data: { serverId: 'server', member } },
};

for (const [type, { event, data }] of Object.entries(WINDOWS)) {
  const open = async (t) => {
    t.mock.method(Date, 'now', () => NOW);
    const page = await openWindow(t, type, data);
    const [amounts, units] = page.all((node) => node.nodeName === 'SELECT');

    return {
      choose: (list, value) =>
        act(async () => {
          const node = list === 'amount' ? amounts : units;
          node.value = String(value);
          node.dispatch('change');
        }),
      shown: () => Number(amounts.options.find((option) => option.selected).value),
      confirm: async () => {
        await page.click('confirm');
        return calls.sent.find(([name]) => name === event)[1].blockedUntil - NOW;
      },
    };
  };

  for (const [amount, from, to] of [
    [45, 'minutes', 'hours'],
    [30, 'days', 'month'],
    [60, 'seconds', 'days'],
    [100, 'years', 'minutes'],
  ]) {
    test(`${type}: ${amount} ${from} that become ${to} block for as long as the window shows`, async (t) => {
      const window = await open(t);
      await window.choose('unit', from);
      await window.choose('amount', amount);
      await window.choose('unit', to);
      assert.equal(await window.confirm(), window.shown() * UNITS_MS[to]);
    });
  }

  test(`${type}: an amount that the new unit has too stays`, async (t) => {
    const window = await open(t);
    await window.choose('amount', 5);
    await window.choose('unit', 'days');
    assert.equal(window.shown(), 5);
    assert.equal(await window.confirm(), 5 * UNITS_MS.days);
  });
}
