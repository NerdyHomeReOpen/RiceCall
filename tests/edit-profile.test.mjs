import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { document } from './dom-stubs.mjs';
import { actions, answer, calls, getDefaultUser, openWindow, store } from './window-stubs.mjs';

const NOW = new Date(2026, 5, 15);
const COUNTRIES = ['afghanistan', 'japan', 'taiwan'];
const SAVED = { userId: 'me', name: 'Somebody', gender: 'male', country: 'taiwan', birthYear: 2000, birthMonth: 1, birthDay: 31 };

window.ipcRenderer.fetchCountries = async () => ({ ok: true, data: COUNTRIES });

const OLD_PICTURE = { avatar: 'old', avatarUrl: 'https://example.com/old.webp' };
const NEW_PICTURE = { avatar: 'new', avatarUrl: 'https://example.com/new.webp' };
const UPLOADED = { ok: true, data: { imageName: NEW_PICTURE.avatar, imageUrl: NEW_PICTURE.avatarUrl } };

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function editProfile(t, saved = {}, now = NOW) {
  t.mock.timers.enable({ apis: ['Date'], now });
  const target = getDefaultUser({ ...SAVED, ...saved });
  store.dispatch(actions.setUser(target));
  const profile = await openWindow(t, 'userInfo', { target });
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
    offered: (name) =>
      select(name)
        .options.filter((option) => !('hidden' in option.attributes))
        .map((option) => option.value),
    chosen: (name) => select(name).options.find((option) => option.selected)?.value,
    birthDate: () => ['birthYear', 'birthMonth', 'birthDay'].map((name) => Number(field(name).options.find((option) => option.selected)?.value)),
    // The empty one is always the first.
    days: () => field('birthDay').options.length - 1,
    canConfirm: () => !profile.withText('confirm')[0].attributes.class.split(' ').includes('disabled'),
    // What the profile says about its owner, below the name.
    summary: () => profile.all((node) => node.nodeName === 'P' && node.ownText.startsWith('male . '))[0].ownText,
    picture: () => profile.all((node) => node.attributes.alt === 'user_avatar')[0].attributes.src,
    // Chooses another picture and cuts it. The upload is over once the function this returns is called with an answer.
    changePicture: async () => {
      let finish;
      window.ipcRenderer.uploadImage = () => new Promise((resolve) => (finish = resolve));
      const field = { click: () => {} };
      const mock = t.mock.method(document, 'createElement', () => field);
      await profile.click(profile.all((node) => node.attributes.class?.split(' ').includes('profile-avatar'))[0]);
      mock.mock.restore();

      await act(async () => {
        field.onchange({ target: { files: [new Blob(['picture'])] } });
        await settle();
      });

      await answer('imageCropper', new Uint8Array(1));

      return (result) =>
        act(async () => {
          finish(result);
          await settle();
        });
    },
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

const NO_BIRTH_DATE = { birthYear: null, birthMonth: null, birthDay: null };
const birthFields = (profile) => Object.keys(NO_BIRTH_DATE).map(profile.chosen);

for (const [name, saved, summary] of [
  ['with a birth date the profile tells the age', {}, 'male . 26 . taiwan'],
  ['without one it tells only the gender and the country', NO_BIRTH_DATE, 'male . taiwan'],
]) {
  test(name, async (t) => assert.equal((await editProfile(t, saved)).summary(), summary));
}

for (const [name, birthMonth, birthDay, today, age] of [
  ['the day before the birthday', 6, 16, NOW, 25],
  ['the birthday', 6, 15, NOW, 26],
  ['the day after the birthday', 6, 14, NOW, 26],
  ['less than a month before the birthday', 7, 10, NOW, 25],
  ['the month before the birthday, later in it', 7, 20, NOW, 25],
  ['the month after the birthday, earlier in it', 5, 20, NOW, 26],
  ['January, with the birthday later in it', 1, 20, new Date(2027, 0, 2), 26],
  ['January, with the birthday at the end of last year', 12, 31, new Date(2027, 0, 2), 26],
]) {
  test(`${name}: somebody who was born in 2000 is ${age}`, async (t) => {
    assert.equal((await editProfile(t, { birthMonth, birthDay }, today)).summary(), `male . ${age} . taiwan`);
  });
}

test('a profile without a birth date shows none, and saves something else without one', async (t) => {
  const profile = await editProfile(t, NO_BIRTH_DATE);
  assert.deepEqual([birthFields(profile), profile.canConfirm()], [['', '', ''], true]);
  await profile.write('name', 'Somebody else');
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ name: 'Somebody else' }]);
});

test('a birth date is filled in as a whole', async (t) => {
  const profile = await editProfile(t, NO_BIRTH_DATE);
  await profile.choose('birthMonth', 2);
  assert.deepEqual([profile.days(), profile.canConfirm()], [29, false]);
  await profile.choose('birthDay', 29);
  assert.equal(profile.canConfirm(), false);
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), []);
  await profile.choose('birthYear', 2001);
  assert.deepEqual([birthFields(profile), profile.canConfirm()], [['2001', '2', '28'], true]);
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ birthYear: 2001, birthMonth: 2, birthDay: 28 }]);
  assert.equal(profile.summary(), 'male . 25 . taiwan');
});

test('a birth date is taken away as a whole', async (t) => {
  const profile = await editProfile(t);
  await profile.choose('birthYear', '');
  await profile.choose('birthMonth', '');
  assert.deepEqual([birthFields(profile), profile.canConfirm()], [['', '', '31'], false]);
  await profile.choose('birthDay', '');
  assert.equal(profile.canConfirm(), true);
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [NO_BIRTH_DATE]);
  assert.equal(profile.summary(), 'male . taiwan');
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
  assert.deepEqual(profile.offered('country'), COUNTRIES);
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

for (const status of [403, 0]) {
  test(`changes that are ${status ? 'refused' : 'not answered'} stay in their fields, and can be confirmed again`, async (t) => {
    t.after(() => delete calls.results.editUser);
    calls.results.editUser = { ok: false, error: { status, message: 'message:invalid-request' } };
    const profile = await editProfile(t);
    await profile.write('name', 'Somebody else');
    await profile.click('confirm');
    assert.deepEqual([profile.field('name').value, profile.withText('edit-profile').length], ['Somebody else', 0]);
    delete calls.results.editUser;
    await profile.click('confirm');
    assert.deepEqual(profile.sent(), [{ name: 'Somebody else' }, { name: 'Somebody else' }]);
    assert.equal(profile.withText('edit-profile').length, 1);
  });
}

test('a picture that was changed while the profile is edited stays after "confirm"', async (t) => {
  const profile = await editProfile(t, OLD_PICTURE);
  await profile.write('name', 'Somebody else');
  const finishUpload = await profile.changePicture();
  await finishUpload(UPLOADED);
  assert.deepEqual([profile.picture(), profile.field('name').value], [NEW_PICTURE.avatarUrl, 'Somebody else']);
  await profile.choose('country', 'japan');
  await profile.click('confirm');
  assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
  assert.deepEqual(profile.sent(), [NEW_PICTURE, { name: 'Somebody else', country: 'japan' }]);
});

test('a picture that was changed while the profile is edited stays after "cancel", and nothing else does', async (t) => {
  const profile = await editProfile(t, OLD_PICTURE);
  await profile.write('name', 'Somebody else');
  const finishUpload = await profile.changePicture();
  await finishUpload(UPLOADED);
  await profile.click('cancel');
  assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
  await profile.click('edit-profile');
  assert.equal(profile.field('name').value, 'Somebody');
  assert.deepEqual(profile.sent(), [NEW_PICTURE]);
});

for (const [button, name] of Object.entries({ confirm: 'Somebody else', cancel: 'Somebody' })) {
  test(`a picture is changed although "${button}" was pressed before the upload was over`, async (t) => {
    const profile = await editProfile(t, OLD_PICTURE);
    await profile.write('name', 'Somebody else');
    const finishUpload = await profile.changePicture();
    await profile.click(button);
    assert.equal(profile.picture(), OLD_PICTURE.avatarUrl);
    await finishUpload(UPLOADED);
    assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
    await profile.click('edit-profile');
    assert.equal(profile.field('name').value, name);
    await profile.write('name', 'Another');
    await profile.click('confirm');
    assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
    assert.deepEqual(profile.sent(), [...(button === 'confirm' ? [{ name }] : []), NEW_PICTURE, { name: 'Another' }]);
  });
}

test('a profile that is edited again before the upload is over keeps the new picture', async (t) => {
  const profile = await editProfile(t, OLD_PICTURE);
  const finishUpload = await profile.changePicture();
  await profile.click('cancel');
  await profile.click('edit-profile');
  await profile.write('name', 'Somebody else');
  await finishUpload(UPLOADED);
  await profile.click('confirm');
  assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
  assert.deepEqual(profile.sent(), [NEW_PICTURE, { name: 'Somebody else' }]);
});

test('an upload that fails changes nothing', async (t) => {
  const profile = await editProfile(t, OLD_PICTURE);
  await profile.write('name', 'Somebody else');
  const finishUpload = await profile.changePicture();
  await finishUpload({ ok: false, error: { message: 'failed' } });
  assert.deepEqual([profile.picture(), profile.field('name').value], [OLD_PICTURE.avatarUrl, 'Somebody else']);
  await profile.click('confirm');
  assert.equal(profile.picture(), OLD_PICTURE.avatarUrl);
  assert.deepEqual(profile.sent(), [{ name: 'Somebody else' }]);
});

test('a picture can be changed without editing the profile', async (t) => {
  const profile = await editProfile(t, OLD_PICTURE);
  await profile.click('cancel');
  const finishUpload = await profile.changePicture();
  await finishUpload(UPLOADED);
  assert.equal(profile.picture(), NEW_PICTURE.avatarUrl);
  assert.deepEqual(profile.sent(), [NEW_PICTURE]);
});

test('a click on the account copies what is written there', async (t) => {
  const copied = [];
  navigator.clipboard = { writeText: (text) => void copied.push(text) };
  t.after(() => delete navigator.clipboard);
  const profile = await editProfile(t, { displayId: 'somebody01' });
  await profile.click(profile.withText('@somebody01')[0]);
  assert.deepEqual(copied, ['somebody01']);
});

// Answers the question for the countries in this way, and counts how often it was asked.
function answerCountries(t, answers) {
  const { fetchCountries } = window.ipcRenderer;
  const asked = { count: 0 };
  window.ipcRenderer.fetchCountries = () => answers[asked.count++];
  t.after(() => void (window.ipcRenderer.fetchCountries = fetchCountries));
  return asked;
}

const FAILED = Promise.resolve({ ok: false, error: { status: 0, message: 'message:connect-server-failed' } });

for (const [name, answer] of [
  ['could not be read', FAILED],
  ['is not there yet', new Promise(() => {})],
]) {
  test(`while the list of countries ${name}, the country is shown and everything else can be saved`, async (t) => {
    answerCountries(t, [answer]);
    const profile = await editProfile(t);
    assert.equal(profile.chosen('country'), 'taiwan');
    await profile.write('name', 'Somebody else');
    await profile.click('confirm');
    assert.deepEqual(profile.sent(), [{ name: 'Somebody else' }]);
  });
}

test('a list of countries that could not be read is read again with the next "edit", and then no more', async (t) => {
  const asked = answerCountries(t, [FAILED, Promise.resolve({ ok: true, data: COUNTRIES })]);
  const profile = await editProfile(t);
  await profile.click('cancel');
  await profile.click('edit-profile');
  await profile.choose('country', 'japan');
  await profile.click('confirm');
  assert.deepEqual(profile.sent(), [{ country: 'japan' }]);
  await profile.click('edit-profile');
  assert.deepEqual([asked.count, profile.chosen('country')], [2, 'japan']);
});
