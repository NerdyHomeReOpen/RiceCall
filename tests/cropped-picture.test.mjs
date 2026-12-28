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

globalThis.Image = class {};
URL.createObjectURL = () => 'blob:test';
Node.prototype.getContext = () => null;
window.ipcRenderer.popupSubmit = (_, data) => void (answer = data);

window.ipcRenderer.uploadImage = async ({ imageUint8Array }) => {
  uploads.push(imageUint8Array);
  return { ok: true, data: null };
};

store.dispatch(actions.setUser(getDefaultUser({ userId: 'me' })));

const server = getDefaultServer({ serverId: 'server', name: 'Server', properties: { ...getDefaultServer().properties, serverPermissionLevel: 6 } });
const picture = new Blob(['picture']);

const chooseInField = (window) =>
  act(async () => {
    const [field] = window.all((node) => node.attributes.id === 'avatar-upload');
    field.files = [picture];
    field.dispatch('change');
    await settle();
  });

const PLACES = {
  'a profile': {
    open: (t) => openWindow(t, 'userInfo', { target: getDefaultUser({ userId: 'me', name: 'Me' }), targetServers: { recentServers: [], joinedServers: [], favoriteServers: [] } }),
    choose: async (window, t) => {
      const field = { click: () => {} };
      const mock = t.mock.method(document, 'createElement', () => field);
      await window.click(window.all((node) => node.attributes.class?.split(' ').includes('profile-avatar'))[0]);
      mock.mock.restore();

      await act(async () => {
        field.onchange({ target: { files: [picture] } });
        await settle();
      });
    },
  },
  'the settings of a group': { open: (t) => openWindow(t, 'serverSetting', { server, serverMembers: [], memberApplications: [] }), choose: chooseInField },
  'a new group': { open: (t) => openWindow(t, 'createServer'), choose: chooseInField },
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
    await choose(window, t);
    assert.deepEqual(calls.opened, ['imageCropper']);
    await tell('popup-submit-imageCropper', tooLarge);
    assert.deepEqual([uploads.length, calls.opened.at(-1), calls.openedWith.at(-1)], [0, 'dialogAlert', { text: 'image-too-large' }]);
  });

  test(`a cut picture of 5 MB is uploaded from ${name}`, async (t) => {
    uploads = [];
    const allowed = await cut(t, LIMIT);
    const window = await open(t);
    await choose(window, t);
    await tell('popup-submit-imageCropper', allowed);
    assert.deepEqual([uploads.map((upload) => upload.byteLength), calls.opened], [[LIMIT], ['imageCropper']]);
  });
}
