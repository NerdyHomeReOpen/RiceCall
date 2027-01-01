import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';
import { openTab } from './web-page-stubs.mjs';

const { findThemeImage, saveThemeImage } = await import('@/main/custom-themes/images');
const noop = () => {};

// A picture in these tests is its pixels, four bytes each. Bytes that do not come out even are no picture.
const PICTURE = new Uint8Array([10, 20, 30, 255, 200, 0, 0, 255, 10, 20, 30, 255]);

const NO_PICTURE = new Uint8Array([1, 2, 3]);
const COLORS = { mainColor: 'rgb(10, 20, 30)', secondaryColor: 'rgb(255, 255, 255)' };

let canReadPixels = true;

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
};

const bytesOf = async (url) => {
  if (url.startsWith('data:')) return Buffer.from(url.split(',')[1], 'base64');

  // The desktop App shows the pictures it has saved, but does not let a page read them, checked in Electron 39 from http://localhost and app://.
  const blob = url.startsWith('blob:') && resolveObjectURL(url);

  return blob ? Buffer.from(await blob.arrayBuffer()) : null;
};

globalThis.Image = class {
  set src(url) {
    void bytesOf(url).then((bytes) => {
      if (!bytes?.length || bytes.length % 4) return this.onerror(new Error('No picture'));
      Object.assign(this, { bytes, width: bytes.length / 4, height: 1 });
      this.onload();
    });
  }
};

globalThis.createImageBitmap = async (file) => {
  if (!file.size || file.size % 4) throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
  return { close: noop };
};

globalThis.FileReader = class {
  readAsDataURL(blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = `data:application/octet-stream;base64,${Buffer.from(buffer).toString('base64')}`;
      this.onloadend();
    });
  }
};

Node.prototype.getContext = () => {
  let data;

  return {
    drawImage: (image) => void (data = image.bytes),
    getImageData: () => {
      if (!canReadPixels) throw new Error('The canvas has been tainted');
      return { data };
    },
  };
};

const useBrowser = (userAgent) => Object.defineProperty(globalThis, 'navigator', { value: { userAgent, language: 'en-US' }, configurable: true });

let desktop;
let web;

// The screens ask for the main process once and keep it, so each test changes what is behind it.
window.ipcRenderer = new Proxy({}, { get: (_, name) => desktop[name] ?? (() => noop) });

// The facade loads the web version with require, which Node does not give an ES module.
globalThis.require = () => new Proxy({}, { get: (_, name) => web[name] });

// Every version answers what the window did to the themes, and hands the cut picture to the window.
const versions = {
  desktop: async (t) => {
    useBrowser('Electron');
    const userDataPath = mkdtempSync(join(tmpdir(), 'custom-theme-'));
    t.after(() => rmSync(userDataPath, { recursive: true, force: true }));
    const themes = [];
    const opened = [];
    let current = null;
    let answer;

    desktop = {
      getCustomThemes: () => [],
      addCustomTheme: (theme) => void themes.unshift(theme),
      setCurrentTheme: (theme) => void (current = theme),
      saveImage: async (image) => saveThemeImage(userDataPath, image),
      openPopup: (type, _, data) => void opened.push([type, data]),
      askPopup: (type, _, data) => {
        opened.push([type, data]);
        return new Promise((resolve) => (answer = (picture) => resolve({ data: picture, replyId: 1 })));
      },
      replyToPopup: async () => null,
      listen: () => noop,
    };

    const directory = join(userDataPath, 'custom_themes');

    return {
      opened,
      cut: (picture) => answer(picture),
      current: () => current,
      themes: () => themes,
      files: () => (existsSync(directory) ? readdirSync(directory) : []),
      pictureOf: (url) => readFileSync(findThemeImage(userDataPath, url)),
    };
  },
  web: async (t) => {
    useBrowser('Chrome');
    const tab = openTab(t);
    web = (await tab.load('/')).main;
    const opened = [];
    web.eventEmitter.on('open-popup', (type, _, data) => void opened.push([type, data]));

    return {
      opened,
      cut: (picture) => void web.popupSubmit('imageCropper', picture),
      current: () => web.getCurrentTheme(),
      themes: () => web.getCustomThemes().filter((theme) => theme.headerImage),
      files: () => [],
      pictureOf: (url) => Buffer.from(url.split(',')[1], 'base64'),
      reload: async () => void (web = (await tab.reload()).main),
    };
  },
};

const { createRoot } = await import('react-dom/client');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: ChangeThemePopup } = await import('@/components/views/popups/change-theme');

// Opens the window. Like a browser, the field does not say anything when the file in it is chosen once more.
async function openThemes(t, start, change = noop) {
  window.electronLog = { info: noop, warn: noop, error: noop };
  const app = await start(t);
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  change();
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await act(async () => root.render(createElement(ContextMenuProvider, null, createElement(ChangeThemePopup, { id: 'changeTheme' }))));

  t.after(async () => {
    canReadPixels = true;
    await act(async () => root.unmount());
    document.body.removeChild(container);
  });

  const field = container.find((node) => node.nodeName === 'INPUT');

  const choose = (picture) =>
    act(async () => {
      if (field.value === 'own.png') return;
      Object.assign(field, { value: 'own.png', files: [new Blob([picture])] });
      field.dispatch('change');
      await settle();
    });

  return { ...app, choose };
}

// Chooses a picture in the window, cuts it to the given result and waits for what the window does with it.
async function choosePicture(t, start, picture, change, cut = picture) {
  const app = await openThemes(t, start, change);
  await app.choose(picture);

  assert.deepEqual(
    app.opened.map(([type]) => type),
    ['imageCropper'],
  );

  app.opened.length = 0;

  await act(async () => {
    app.cut(cut);
    await settle();
  });

  return app;
}

for (const [version, start] of Object.entries(versions)) {
  test(`${version}: an own picture becomes the theme, in the colour most of its pixels have, and is kept with the own themes`, async (t) => {
    const app = await choosePicture(t, start, PICTURE);
    const { headerImage, ...colors } = app.current() ?? {};
    assert.deepEqual(colors, COLORS);
    assert.deepEqual(new Uint8Array(app.pictureOf(headerImage.match(/^url\((.*)\)$/)[1])), PICTURE);
    assert.deepEqual(app.themes(), [app.current()]);
    assert.deepEqual(app.opened, []);
  });

  test(`${version}: a file that is no picture is announced, is not cut and leaves nothing behind`, async (t) => {
    const app = await openThemes(t, start);
    await app.choose(NO_PICTURE);
    assert.deepEqual(app.opened, [['dialogError', { message: 'cannot-read-image', parameter: {} }]]);
    assert.deepEqual([app.current(), app.themes(), app.files()], [null, [], []]);
  });

  test(`${version}: a cut picture that cannot be read is announced and leaves nothing behind`, async (t) => {
    const app = await choosePicture(t, start, PICTURE, noop, NO_PICTURE);
    assert.deepEqual(app.opened, [['dialogAlert', { message: 'cannot-read-image', parameter: {} }]]);
    assert.deepEqual([app.current(), app.themes(), app.files()], [null, [], []]);
  });

  test(`${version}: a picture whose pixels are out of reach is announced too`, async (t) => {
    const app = await choosePicture(t, start, PICTURE, () => void (canReadPixels = false));
    assert.deepEqual(app.opened, [['dialogAlert', { message: 'cannot-read-image', parameter: {} }]]);
    assert.deepEqual([app.current(), app.themes(), app.files()], [null, [], []]);
  });
}

test('web: the own theme is still there after the page was loaded again', async (t) => {
  const app = await choosePicture(t, versions.web, PICTURE);
  const theme = app.current();
  await app.reload();
  assert.deepEqual([app.current(), app.themes()], [theme, [theme]]);
  assert.equal(theme.mainColor, COLORS.mainColor);
});

const FAILURES = {
  'an answer without an address': async () => null,
  'an error': async () => {
    throw new Error('No space left on device');
  },
};

for (const [name, saveImage] of Object.entries(FAILURES)) {
  test(`desktop: a picture that could not be saved is announced and does not become the theme: ${name}`, async (t) => {
    const app = await choosePicture(t, versions.desktop, PICTURE, () => void (desktop.saveImage = saveImage));
    assert.deepEqual(app.opened, [['dialogAlert', { message: 'message:upload-image-failed', parameter: {} }]]);
    assert.deepEqual([app.current(), app.themes()], [null, []]);
  });
}

test('the same picture can be chosen twice in a row, for example after it could not be read', async (t) => {
  const { opened, choose } = await openThemes(t, versions.desktop);
  await choose(PICTURE);
  await choose(PICTURE);

  assert.deepEqual(
    opened.map(([type]) => type),
    ['imageCropper', 'imageCropper'],
  );
});
