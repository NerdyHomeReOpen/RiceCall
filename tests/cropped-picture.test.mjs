import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';

import { Node, document } from './dom-stubs.mjs';
import { calls, getDefaultServer, getDefaultUser, openWindow, store, tell, actions } from './window-stubs.mjs';

const LIMIT = 5 * 1024 * 1024;

let answer;
let uploads = [];

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

// In these tests a picture is the word "picture". Every other file is no picture, or only a part of one.
let openBitmaps = 0;

globalThis.createImageBitmap = async (file) => {
  if ((await file.text()) !== 'picture') throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
  openBitmaps++;
  return { close: () => void openBitmaps-- };
};

globalThis.Image = class {};
URL.createObjectURL = () => 'blob:test';
Node.prototype.getContext = () => null;
window.ipcRenderer.getCustomThemes = () => [];
window.ipcRenderer.popupSubmit = (_, data) => void (answer = data);

window.ipcRenderer.uploadImage = async ({ imageUint8Array }) => {
  uploads.push(imageUint8Array);
  return { ok: true, data: null };
};

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));

const server = getDefaultServer({ serverId: 'server', name: 'Server', properties: { ...getDefaultServer().properties, serverPermissionLevel: 6 } });
const picture = new Blob(['picture']);

// Like a browser, the field does not say anything when the file in it is chosen once more.
const chooseInField = (find) => (window, t, file) =>
  act(async () => {
    const [field] = window.all(find);
    if (field.value && field.files[0] === file) return;
    Object.assign(field, { value: 'own.png', files: [file] });
    field.dispatch('change');
    await settle();
  });

const chooseAvatar = chooseInField((node) => node.attributes.id === 'avatar-upload');

const PLACES = {
  'a profile': {
    open: (t) => openWindow(t, 'userInfo', { target: getDefaultUser({ userId: 'me', name: 'Me' }), targetServers: { recentServers: [], joinedServers: [], favoriteServers: [] } }),
    choose: async (window, t, file) => {
      const field = { click: () => {} };
      const mock = t.mock.method(document, 'createElement', () => field);
      await window.click(window.all((node) => node.attributes.class?.split(' ').includes('profile-avatar'))[0]);
      mock.mock.restore();

      await act(async () => {
        field.onchange({ target: { files: [file] } });
        await settle();
      });
    },
  },
  'the settings of a group': { open: (t) => openWindow(t, 'serverSetting', { server, serverMembers: [], memberApplications: [] }), choose: chooseAvatar },
  'a new group': { open: (t) => openWindow(t, 'createServer'), choose: chooseAvatar },
};

// What the window that cuts a picture sends when the result has this many bytes.
async function cut(t, size) {
  Node.prototype.toBlob = (done) => done(new Blob([new Uint8Array(size)]));
  const window = await openWindow(t, 'imageCropper', { imageUint8Array: new Uint8Array(1) });
  await window.click('upload');
  await act(settle);
  return answer;
}

for (const [name, { open, choose }] of Object.entries(PLACES)) {
  test(`a cut picture over 5 MB is not uploaded from ${name}`, async (t) => {
    uploads = [];
    const tooLarge = await cut(t, LIMIT + 1);
    const window = await open(t);
    await choose(window, t, picture);
    assert.deepEqual(calls.opened, ['imageCropper']);
    await tell('popup-submit-imageCropper', tooLarge);
    assert.deepEqual([uploads.length, calls.opened.at(-1), calls.openedWith.at(-1)], [0, 'dialogAlert', { text: 'image-too-large' }]);
  });

  test(`a cut picture of 5 MB is uploaded from ${name}`, async (t) => {
    uploads = [];
    const allowed = await cut(t, LIMIT);
    const window = await open(t);
    await choose(window, t, picture);
    await tell('popup-submit-imageCropper', allowed);
    assert.deepEqual([uploads.map((upload) => upload.byteLength), calls.opened], [[LIMIT], ['imageCropper']]);
  });
}

// The theme is not uploaded, so only the way to the window that cuts a picture is the same.
const ALL_PLACES = { ...PLACES, 'the themes': { open: (t) => openWindow(t, 'changeTheme'), choose: chooseInField((node) => node.nodeName === 'INPUT') } };

const UNREADABLE = {
  'a text file with the name of a picture': new Blob(['some text']),
  'the first half of a picture': new Blob(['pict']),
  'an empty file': new Blob([]),
  'a file that the browser may not read': { arrayBuffer: async () => Promise.reject(new DOMException('The requested file could not be read', 'NotReadableError')) },
};

for (const [name, { open, choose }] of Object.entries(ALL_PLACES)) {
  for (const [description, file] of Object.entries(UNREADABLE)) {
    test(`${description} is announced and cannot be cut for ${name}`, async (t) => {
      uploads = [];
      const window = await open(t);
      await choose(window, t, file);
      assert.deepEqual([calls.opened, calls.openedWith], [['dialogError'], [{ message: 'cannot-read-image', parameter: {} }]]);
      assert.equal(uploads.length, 0);
    });
  }

  test(`the same picture can be chosen once more for ${name}`, async (t) => {
    const window = await open(t);
    await choose(window, t, picture);
    await choose(window, t, picture);
    assert.deepEqual(calls.opened, ['imageCropper', 'imageCropper']);
    assert.deepEqual(await Promise.all(calls.openedWith.map(({ imageUint8Array }) => new Blob([imageUint8Array]).text())), ['picture', 'picture']);
    assert.equal(openBitmaps, 0);
  });
}

for (const name of ['the settings of a group', 'a new group']) {
  test(`a picture chosen during an upload can be chosen again after it for ${name}`, async (t) => {
    const { open, choose } = PLACES[name];
    let finish;
    t.mock.method(window.ipcRenderer, 'uploadImage', () => new Promise((resolve) => (finish = resolve)));
    const other = new Blob(['picture']);
    const page = await open(t);
    await choose(page, t, picture);
    await tell('popup-submit-imageCropper', new Uint8Array(1));
    await choose(page, t, other);
    assert.deepEqual(calls.opened, ['imageCropper']);

    await act(async () => {
      finish({ ok: true, data: null });
      await settle();
    });

    await choose(page, t, other);
    assert.deepEqual(calls.opened, ['imageCropper', 'imageCropper']);
  });
}
