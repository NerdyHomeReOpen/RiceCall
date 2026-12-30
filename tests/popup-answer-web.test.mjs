import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser. The dialogs and the frames around them are the real ones.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  'next/image': 'export default () => null;',
  '@/components/features/markdown-content': 'export default ({ markdownText }) => markdownText;',
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true };
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return nextLoad(url, context);
  },
});

navigator.userAgent = 'Chrome';
globalThis.Image = class {};
Node.prototype.getContext = () => null;
globalThis.createImageBitmap = async () => ({ close: noop });

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const web = await import('@/main/web');
const ipc = await import('@/main/ipc');
const actions = await import('@/actions/popup');
const { store } = await import('@/store');
const { default: InAppPopupProvider } = await import('@/providers/InAppPopup');

// The bundler resolves the one require of the App, which picks the web version.
globalThis.require = () => web;

const perform = (run) =>
  act(async () => {
    run();
    for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
  });

// The page with its popups, and what the user does in the one that is open.
async function openPage(t) {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  await perform(() => root.render(createElement(Provider, { store }, createElement(InAppPopupProvider))));

  t.after(async () => {
    await perform(() => root.unmount());
    document.body.removeChild(container);
  });

  const click = async (find) => {
    const button = container.find(find);
    assert.notEqual(button, null, 'the button is there');
    await perform(() => button.dispatch('click'));
  };

  return {
    perform,
    confirm: () => click((node) => node.attributes?.class === 'button' && node.ownText === 'confirm'),
    cancel: () => click((node) => node.attributes?.class === 'button' && node.ownText === 'cancel'),
    closeWithCross: () => click((node) => node.attributes?.class?.includes('Button_Close.png')),
    // What the cropper does with the picture it has cut.
    answer: (id, data) =>
      perform(() => {
        ipc.popup.submit(id, data);
        ipc.popup.close(id);
      }),
  };
}

const QUESTIONS = {
  dialogAlert: (run) => actions.openAlertDialog('sure?', {}, run),
  dialogError: (run) => actions.openErrorDialog(new Error('wrong'), run),
};

const NOTICES = {
  'of the main module': (id) => web.openFailureDialog({ type: id, data: { message: 'message:web-version-too-low' } }),
  'of a screen': (id) => ipc.popup.open(id, id, { message: 'message:service-unavailable' }),
  'that would leave an open one alone': (id) => ipc.popup.open(id, id, { message: 'message:service-unavailable' }, false),
};

for (const leave of ['cancel', 'closeWithCross']) {
  for (const [name, notice] of Object.entries(NOTICES)) {
    test(`an action refused with ${leave} does not run when a notice ${name} is confirmed`, async (t) => {
      const page = await openPage(t);

      for (const [id, ask] of Object.entries(QUESTIONS)) {
        let runs = 0;
        await page.perform(() => ask(() => runs++));
        await page[leave]();
        await page.perform(() => notice(id));
        await page.confirm();
        assert.equal(runs, 0, id);
      }
    });
  }
}

for (const leave of ['cancel', 'closeWithCross']) {
  test(`asking is over once the popup is gone after ${leave}`, async (t) => {
    const page = await openPage(t);
    let runs = 0;
    let asked;
    await page.perform(() => (asked = ipc.popup.ask({ type: 'dialogAlert', id: 'dialogAlert', initialData: { message: 'sure?' } }, () => runs++)));
    await page[leave]();
    await asked;
    assert.equal(runs, 0);
  });
}

test('a question that is confirmed runs its action once, also when it is asked again', async (t) => {
  const page = await openPage(t);
  const runs = [];

  for (const name of ['first', 'second']) {
    await page.perform(() => actions.openAlertDialog('sure?', {}, () => runs.push(name)));
    await page.confirm();
    await page.perform(() => NOTICES['of a screen']('dialogAlert'));
    await page.confirm();
  }

  assert.deepEqual(runs, ['first', 'second']);
});

test('a question that is replaced never runs its action', async (t) => {
  const page = await openPage(t);
  const runs = [];
  for (const name of ['first', 'second']) await page.perform(() => actions.openAlertDialog('sure?', {}, () => runs.push(name)));
  await page.confirm();
  assert.deepEqual(runs, ['second']);
});

test('a cut picture reaches only the one who asked for it', async (t) => {
  const page = await openPage(t);
  const pictures = [];

  for (const place of ['group', 'theme', 'profile']) {
    await page.perform(() => actions.openImageCropper(new Blob(['picture']), (data) => pictures.push([place, ...data])));
    await page.answer('imageCropper', new Uint8Array([pictures.length]));
  }

  assert.deepEqual(pictures, [
    ['group', 0],
    ['theme', 1],
    ['profile', 2],
  ]);
});
