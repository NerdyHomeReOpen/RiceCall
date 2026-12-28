import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { actions, calls, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const NOW = new Date(2026, 5, 15);
const COUNTRIES = ['afghanistan', 'japan', 'taiwan'];
const SAVED = { userId: 'me', name: 'Somebody', gender: 'male', country: 'taiwan', birthYear: 2000, birthMonth: 1, birthDay: 31 };

window.ipcRenderer.fetchCountries = async () => ({ ok: true, data: COUNTRIES });
store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));

async function editProfile(t, saved = {}) {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const profile = await openWindow(t, 'userInfo', { target: getDefaultUser({ ...SAVED, ...saved }), targetServers: { recentServers: [], joinedServers: [], favoriteServers: [] } });
  const field = (id) => profile.all((node) => [node.attributes.id, node.attributes.name, node.name].includes(id))[0];
  const selectAfter = (label) => profile.all((node) => node.nodeName === 'SELECT' && node.parentNode.parentNode.childNodes[0].ownText === label)[0];
  const select = (name) => (name.startsWith('birth') ? field(name) : selectAfter(name));
  await profile.click('edit-profile');

  return {
    ...profile,
    field,
    choose: (name, value) =>
      act(async () => {
        select(name).value = String(value);
        select(name).dispatch('change');
      }),
    chosen: (name) => select(name).options.find((option) => option.selected)?.value,
    birthDate: () => ['birthYear', 'birthMonth', 'birthDay'].map((name) => Number(field(name).options.find((option) => option.selected)?.value)),
    days: () => field('birthDay').options.length,
    canConfirm: () => !profile.withText('confirm')[0].attributes.class.split(' ').includes('disabled'),
    // What the profile says about its owner, below the name.
    summary: () => profile.text().match(/male \. -?\d+ \. \w+/)[0],
    sent: () => calls.sent.filter(([event]) => event === 'editUser').map(([, data]) => data.update),
  };
}

for (const name of ['', '   ']) {
  test(`the name ${JSON.stringify(name)} cannot be confirmed`, async (t) => {
    const profile = await editProfile(t);
    assert.equal(profile.canConfirm(), true);
    await profile.write('name', name);
    assert.equal(profile.canConfirm(), false);
    await profile.click('confirm');
    assert.deepEqual(profile.sent(), []);
    await profile.write('name', 'Somebody else');
    assert.equal(profile.canConfirm(), true);
    await profile.click('confirm');
    assert.deepEqual(profile.sent(), [{ name: 'Somebody else' }]);
  });
}

test('the days are those of the month that is being chosen', async (t) => {
  const profile = await editProfile(t);
  assert.equal(profile.days(), 31);
  await profile.choose('birthMonth', 2);
  assert.deepEqual([profile.days(), profile.birthDate()], [29, [2000, 2, 29]]);
  await profile.choose('birthYear', 2001);
  assert.deepEqual([profile.days(), profile.birthDate()], [28, [2001, 2, 28]]);
  await profile.choose('birthMonth', 3);
  assert.deepEqual([profile.days(), profile.birthDate()], [31, [2001, 3, 28]]);
  await profile.choose('birthMonth', 2);
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ birthYear: 2001, birthMonth: 2, birthDay: 28 }]);
});

test('a date in the future becomes today', async (t) => {
  const profile = await editProfile(t, { birthMonth: 12, birthDay: 24 });
  await profile.choose('birthYear', 2026);
  assert.deepEqual(profile.birthDate(), [2026, 6, 15]);
});

test('a profile without a country can be confirmed once one is chosen', async (t) => {
  const profile = await editProfile(t, { country: '' });
  assert.equal(profile.canConfirm(), false);
  await profile.choose('country', 'japan');
  assert.equal(profile.canConfirm(), true);
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ country: 'japan' }]);
});

test('a country that has not been chosen does not look chosen', async (t) => {
  const profile = await editProfile(t, { country: '' });
  assert.equal(profile.chosen('country'), '');
  await profile.choose('country', COUNTRIES[0]);
  assert.deepEqual([profile.chosen('country'), profile.canConfirm()], [COUNTRIES[0], true]);
});

test('what was changed before "cancel" is gone, and the profile itself never changed', async (t) => {
  const profile = await editProfile(t);
  const before = profile.summary();
  await profile.write('name', 'Somebody else');
  await profile.choose('birthYear', 2010);
  await profile.choose('birthMonth', 2);
  await profile.choose('country', 'japan');
  assert.equal(profile.summary(), before);
  await profile.click('cancel');
  assert.equal(profile.summary(), before);
  await profile.click('edit-profile');
  assert.deepEqual([profile.field('name').value, profile.birthDate(), profile.chosen('country')], ['Somebody', [2000, 1, 31], 'taiwan']);
  await profile.click('confirm');
  assert.deepEqual(profile.sent().flatMap(Object.keys), []);
});

test('a stored date in the future counts as today', async (t) => {
  const future = await editProfile(t, { birthYear: 2026, birthMonth: 6, birthDay: 30 });
  assert.match(future.summary(), /^male \. 0 \./);
  assert.deepEqual(future.birthDate(), [2026, 6, 15]);
});

test('a stored date that does not exist is put right and saved with the next change', async (t) => {
  const profile = await editProfile(t, { birthYear: 2001, birthMonth: 2, birthDay: 31 });
  assert.deepEqual(profile.birthDate(), [2001, 2, 28]);
  await profile.write('name', 'Somebody else');
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ name: 'Somebody else', birthDay: 28 }]);
});
