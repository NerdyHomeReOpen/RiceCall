import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser, and what they show does not matter here.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  'next/image': 'export default () => null;',
  '@/components/features/markdown-content': 'export default () => null;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

const DONE = { ok: true, data: null };
const REFUSED = { ok: false, error: { status: 403, message: 'message:permission-denied' } };
const NO_ANSWER = { ok: false, error: { status: 0, message: 'message:request-timeout' } };

let sent = [];
let closed = [];
let bridge = {};

// What Main Service answers, and what the window that asked says about its popup.
let result = DONE;

let isAskerDone = true;

// closePopup does not unmount: a desktop window stays until the main process destroys it, and that gap is what these tests are about.
window.ipcRenderer = new Proxy(
  {
    socketSend: async (event) => {
      sent.push(event);
      return result;
    },
    popupSubmit: async (id, data) => {
      sent.push(`submit ${id}${typeof data === 'string' ? ` ${data}` : ''}`);
      return isAskerDone;
    },
    replyToPopup: async () => null,
    getFontList: () => [],
    closePopup: (id) => void closed.push(id),
  },
  { get: (calls, name) => bridge[name] ?? calls[name] ?? (String(name).startsWith('fetch') ? async () => ({ ok: true, data: [] }) : () => noop) },
);

window.electronLog = { info: noop, warn: noop, error: noop };
Object.assign(globalThis.navigator, { userAgent: 'Electron', mediaDevices: { enumerateDevices: async () => [], addEventListener: noop, removeEventListener: noop } });
globalThis.Image = class {};
globalThis.createImageBitmap = async () => ({ close: noop });
URL.createObjectURL = () => 'blob:test';

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: i18next } = await import('i18next');
const { initReactI18next } = await import('react-i18next');
const { buildPopup } = await import('@/components/views/popups/popup-registry');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: SoundPlayerProvider } = await import('@/providers/SoundPlayer');
const { openAlertDialog, openChannelPassword } = await import('@/actions');
const { setChannels, setFriends, setUser, store } = await import('@/store');
const { getDefaultChannel, getDefaultFriendGroup, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { toOpenData } = await import('./window-records.mjs');

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
};

async function openPopup(t, type, data = {}) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  const children = [ContextMenuProvider, SoundPlayerProvider].reduceRight((child, Wrapper) => createElement(Wrapper, null, child), buildPopup(type, { type, data: toOpenData(type, data) }).node());
  await act(async () => root.render(createElement(Provider, { store }, children)));
  await act(settle);

  const close = async () => {
    if (!container.parentNode) return;
    await act(async () => root.unmount());
    document.body.removeChild(container);
  };

  t.after(close);
  const button = (label) => container.find((node) => node.nodeType === 1 && node.ownText === label);

  return {
    close,
    text: () => {
      const texts = [];
      container.find((node) => void texts.push(node.childNodes?.length ? '' : (node.textContent ?? '')));
      return texts.join(' ');
    },
    write: (name, value) =>
      act(async () => {
        const field = container.find((node) => node.attributes?.name === name || node.name === name);
        field.value = value;
        field.dispatch('input');
      }),
    choose: (id, file) =>
      act(async () => {
        const field = container.find((node) => node.attributes?.id === id || node.id === id);
        field.files = [file];
        field.dispatch('change');
        await settle();
      }),
    click: (label) => act(async () => button(label).dispatch('click')),
    press: (key) => act(async () => document.dispatch('keydown', null, { key })),
    // Both clicks reach the page before anything the first one started can answer.
    doubleClick: (label) =>
      act(async () => {
        button(label).dispatch('click');
        button(label).dispatch('click');
        await settle();
      }),
  };
}

const reset = () => {
  sent = [];
  closed = [];
  bridge = {};
  result = DONE;
  isAskerDone = true;
};

// Like the main process, takes one answer for each popup that asks.
const answerOpener = () => {
  let answer;
  bridge.askPopup = () => new Promise((resolve) => (answer = (data) => resolve({ data, replyId: 1 })));
  return (data) => answer(data);
};

// The settings can only be saved by someone who may change them.
const server = getDefaultServer({ serverId: 'server', name: 'Server', properties: { ...getDefaultServer().properties, serverPermissionLevel: 6 } });

const channel = getDefaultChannel({ channelId: 'channel', name: 'Channel', order: 5 });
const user = getDefaultUser({ userId: 'other', name: 'Other' });
const member = { ...user, properties: { serverId: 'server', nickname: '', effectivePermissionLevel: 2 } };
const friend = { ...user, properties: { note: '', friendGroupId: null, relationStatus: 2, isBlocked: false } };
const dialog = { data: { message: 'sure' }, button: 'confirm' };

// Every popup that sends something and closes: what it opens with, what is done before the button, the button, and what it sends.
const POPUPS = {
  'createChannel': { data: { serverId: 'server', parent: null }, before: (popup) => popup.write('channel-name', 'Room'), button: 'confirm', sends: ['createChannel'] },
  'createServer': { before: (popup) => popup.write('server-name', 'Room'), button: 'confirm', sends: ['createServer'] },
  'createFriendGroup': { before: (popup) => popup.write('friend-group-name', 'Group'), button: 'confirm', sends: ['createFriendGroup'] },
  'serverBroadcast': { data: { serverId: 'server', channelId: 'channel' }, before: (popup) => popup.write('content', 'Hello'), button: 'confirm', sends: ['sendActionMessage'] },
  'applyMember': { data: { server, memberApplication: null }, button: 'send-application', sends: ['sendMemberApplication'] },
  'applyMember, changing it': { data: { server, memberApplication: { description: '' } }, before: (popup) => popup.click('modify'), button: 'send-application', sends: ['editMemberApplication'] },
  'applyFriend': { data: { receiver: user, friendApplication: null }, button: 'send-request', sends: ['sendFriendApplication'] },
  'applyFriend, changing it': { data: { receiver: user, friendApplication: { description: '' } }, before: (popup) => popup.click('modify'), button: 'send-request', sends: ['editFriendApplication'] },
  'approveFriend': { data: { senderId: 'other' }, button: 'add', sends: ['approveFriendApplication'] },
  'inviteMember': { data: { serverId: 'server', receiverMember: member, memberInvitation: null }, button: 'send-invitation', sends: ['sendMemberInvitation'] },
  'inviteMember, changing it': {
    data: { serverId: 'server', receiverMember: member, memberInvitation: { description: '' } },
    before: (popup) => popup.click('modify'),
    button: 'send-invitation',
    sends: ['editMemberInvitation'],
  },
  'blockMember': { data: { serverId: 'server', member }, button: 'confirm', sends: ['blockUserFromServer', 'terminateMember'] },
  'kickMemberFromServer': { data: { serverId: 'server', member }, button: 'confirm', sends: ['blockUserFromServer', 'terminateMember'] },
  'channelPassword': { data: { channelName: 'Room' }, button: 'confirm', sends: ['submit channelPassword '] },
  'channelSetting': { data: { server, channel }, button: 'save', sends: ['editChannel'] },
  'serverSetting': { data: { server }, button: 'save', sends: ['editServer'] },
  'systemSetting': { data: { userSettings: {}, systemSettings: {} }, button: 'save', sends: ['editUserSetting'] },
  'memberApplicationSetting': { data: { server }, button: 'confirm', sends: ['editServer'] },
  'editChannelName': { data: { serverId: 'server', channel }, button: 'confirm', sends: ['editChannel'] },
  'editChannelOrder': { data: { serverId: 'server' }, button: 'confirm', sends: ['editChannel'] },
  'editFriendGroupName': { data: { friendGroup: getDefaultFriendGroup({ friendGroupId: 'group', name: 'Group' }) }, button: 'confirm', sends: ['editFriendGroup'] },
  'editFriendNote': { data: { friend }, button: 'confirm', sends: ['editFriend'] },
  'editNickname': { data: { serverId: 'server', member }, button: 'confirm', sends: ['editMember'] },
  'serverApp': { data: { server }, button: 'send-flower', sends: ['submit serverApp openShowFrame'] },
  'imageCropper': { data: { imageUint8Array: new Uint8Array(1) }, button: 'upload', sends: ['submit imageCropper'] },
  'dialogAlert': { ...dialog, sends: ['submit dialogAlert'] },
  'dialogError': { ...dialog, sends: ['submit dialogError'] },
};

Node.prototype.getContext = () => null;
Node.prototype.toBlob = (done) => void setImmediate(() => done(new Blob(['picture'])));
store.dispatch(setUser(getDefaultUser({ userId: 'me', level: 1 })));
store.dispatch(setChannels([channel]));
store.dispatch(setFriends([friend]));

for (const [name, { data, before, button, sends }] of Object.entries(POPUPS)) {
  const type = name.split(',')[0];

  test(`${name}: a double click sends once, and once more when the popup is opened again`, async (t) => {
    reset();

    for (const [times, expected] of [sends, [...sends, ...sends]].entries()) {
      const popup = await openPopup(t, type, data);
      await before?.(popup);
      await popup.doubleClick(button);

      // The window can still be there when everything the first click started is over.
      await popup.click(button);

      assert.deepEqual(sent, expected);
      assert.equal(closed.length, times + 1);
      await popup.close();
    }
  });
}

for (const [name, { data, before, button, sends }] of Object.entries(POPUPS)) {
  const [type] = name.split(',');
  const isAsked = sends[0].startsWith('submit');

  // The cropper hands its picture over and is done.
  if (type === 'imageCropper') continue;

  for (const [answer, failure] of Object.entries({ 'a refusal': REFUSED, 'no answer': NO_ANSWER })) {
    // What it asks has no input, so a refusal, which is explained elsewhere, leaves nothing to do in it.
    const isClosed = type === 'blockMember' && failure === REFUSED;

    test(`${name}: ${answer} ${isClosed ? 'closes it' : 'leaves it open, to be sent again'}`, async (t) => {
      reset();
      result = failure;
      isAskerDone = false;
      const popup = await openPopup(t, type, data);
      await before?.(popup);
      await popup.click(button);
      assert.deepEqual([sent, closed.length], [sends, isClosed ? 1 : 0]);
      if (isClosed) return;
      result = DONE;
      isAskerDone = true;
      await popup.click(button);
      assert.deepEqual([sent, closed.length], [[...sends, ...sends], 1]);
      if (isAsked) assert.equal(sends.length, 1);
    });
  }
}

for (const [name, outcome, isDone] of [
  ['is done', DONE, true],
  ['is refused', REFUSED, true],
  ['is not answered', NO_ANSWER, false],
  ['sends nothing', undefined, true],
]) {
  test(`a question whose action ${name} ${isDone ? 'is closed' : 'stays open'}`, async () => {
    reset();
    const answer = answerOpener();
    const replies = [];

    bridge.replyToPopup = async (...reply) => {
      replies.push(reply);
      return null;
    };

    openAlertDialog('sure', {}, async () => outcome);
    answer(null);
    await settle();
    assert.deepEqual(replies, [[1, isDone]]);
  });
}

test('the password of a channel can be typed again after a refusal', async () => {
  reset();
  const answer = answerOpener();
  const passwords = [];
  let outcome = REFUSED;
  const replies = [];

  bridge.replyToPopup = async (_, isDone) => {
    replies.push(isDone);
    if (isDone) return null;
    outcome = DONE;
    return { data: 'right', replyId: 2 };
  };

  openChannelPassword('Room', async (password) => {
    passwords.push(password);
    return outcome;
  });

  answer('wrong');
  await settle();

  assert.deepEqual(
    [passwords, replies],
    [
      ['wrong', 'right'],
      [false, true],
    ],
  );
});

test('the callback of a confirmation runs once on a double click', async (t) => {
  reset();
  let runs = 0;
  const answer = answerOpener();

  bridge.popupSubmit = async (_, data) => {
    answer(data);
    return true;
  };

  openAlertDialog('sure', {}, () => runs++);
  const popup = await openPopup(t, 'dialogAlert', dialog.data);
  await popup.doubleClick('confirm');
  await popup.click('confirm');
  assert.equal(runs, 1);
});

test('the notice about a server for members only leads to the application form, once', async (t) => {
  reset();

  // The link is a marked part of a sentence, which has to be there.
  await i18next.use(initReactI18next).init({ lng: 'en-US', resources: { 'en-US': { translation: { 'members-only-server-apply-label': 'To enter, <0>apply</0>.' } } } });

  const opened = [];
  bridge.openPopup = (type, id, data) => void opened.push([type, id, data]);
  const popup = await openPopup(t, 'membersOnlyServer', { userId: 'me', serverId: 'server' });
  await popup.doubleClick('apply');
  assert.deepEqual(opened, [['applyMember', 'applyMember', { userId: 'me', serverId: 'server' }]]);
  assert.deepEqual(closed, ['membersOnlyServer']);
});

for (const [name, leave] of [
  ['its button', (popup) => popup.click('close')],
  ['Escape', (popup) => popup.press('Escape')],
]) {
  test(`the notice about a server for members only is closed with ${name} and opens nothing`, async (t) => {
    reset();
    const opened = [];
    bridge.openPopup = (type) => void opened.push(type);
    const popup = await openPopup(t, 'membersOnlyServer', { userId: 'me', serverId: 'server' });
    await popup.press('a');
    assert.deepEqual(closed, []);
    await leave(popup);
    assert.deepEqual([opened, closed, sent], [[], ['membersOnlyServer'], []]);
  });
}

test('an invitation goes to each chosen friend once', async (t) => {
  reset();
  const answer = answerOpener();
  const popup = await openPopup(t, 'inviteFriend', { server });
  await popup.click('Other');
  await popup.click('invite');
  await act(async () => [answer(), answer()]);
  assert.deepEqual(sent, ['sendDirectMessage']);
  assert.deepEqual(closed, ['inviteFriend']);
});

test('a search that finds nobody leaves the popup open for another try', async (t) => {
  reset();
  const searches = [];
  let found = [];

  bridge = {
    searchUser: async ({ query }) => {
      searches.push(query);
      return { ok: true, data: found };
    },
    fetchFriend: async () => ({ ok: true, data: null }),
    fetchFriendApplication: async () => ({ ok: true, data: null }),
  };

  const popup = await openPopup(t, 'searchUser');
  await popup.write('search-query', 'other');
  await popup.doubleClick('next');
  assert.deepEqual([searches.length, closed.length], [1, 0]);
  found = [user];
  await popup.doubleClick('next');
  assert.deepEqual([searches.length, closed.length], [2, 1]);
});

test('a picture that cannot be cut leaves the popup open for another try', async (t) => {
  reset();
  let blob = null;
  t.mock.method(Node.prototype, 'toBlob', (done) => void setImmediate(() => done(blob)));
  const popup = await openPopup(t, 'imageCropper', { imageUint8Array: new Uint8Array(1) });
  await popup.doubleClick('upload');
  assert.deepEqual([sent.length, closed.length], [0, 0]);
  blob = new Blob(['picture']);
  await popup.doubleClick('upload');
  assert.deepEqual([sent.length, closed.length], [1, 1]);
});

test('a new server without a picture is sent without an address, and with the address of the picture that was uploaded', async (t) => {
  reset();
  const presets = [];
  const answer = answerOpener();

  bridge.socketSend = async (event, { preset }) => {
    presets.push(preset);
    return DONE;
  };

  bridge.uploadImage = async () => ({ ok: true, data: { imageName: 'picture', imageUrl: 'https://example.com/picture.webp' } });

  for (const isUploading of [false, true]) {
    const popup = await openPopup(t, 'createServer');
    await popup.write('server-name', 'Room');

    if (isUploading) {
      await popup.choose('avatar-upload', new Blob(['picture']));

      await act(async () => {
        answer(new Uint8Array(1));
        await settle();
      });
    }

    await popup.click('confirm');
    await popup.close();
  }

  assert.deepEqual(
    presets.map(({ name, avatarUrl }) => ({ name, avatarUrl })),
    [
      { name: 'Room', avatarUrl: null },
      { name: 'Room', avatarUrl: 'https://example.com/picture.webp' },
    ],
  );
});
