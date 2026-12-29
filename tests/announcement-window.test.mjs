import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};

// These need a real browser.
const STUBS = {
  '@tiptap/react': `export * from "${import.meta.resolve('@tiptap/react')}"; export const useEditor = () => null; export const EditorContent = () => null;`,
  '@/components/features/markdown-content': `import { createElement } from "${import.meta.resolve('react')}"; export default ({ markdownText }) => createElement('article', null, markdownText);`,
};

registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length)], shortCircuit: true } : nextLoad(url, context)),
});

window.ipcRenderer = new Proxy({ listen: () => noop, getStoreState: () => null }, { get: (calls, name) => calls[name] ?? (() => noop) });
window.electronLog = { info: noop, warn: noop, error: noop };

const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { default: AnnouncementEditor } = await import('@/components/features/announcement-editor');
const { default: ServerAnnouncementPopup } = await import('@/components/views/popups/server-announcement');
const { store } = await import('@/store');

const SCREENS = {
  'the window of an announcement': () => createElement(ServerAnnouncementPopup, { id: 'serverAnnouncement', serverAnnouncement: 'text' }),
  'the preview of an announcement': () => createElement(AnnouncementEditor, { announcement: 'text', showPreview: true, onChange: noop }),
};

for (const [name, createScreen] of Object.entries(SCREENS)) {
  test(`${name} can be scrolled, selected and clicked`, async (t) => {
    const container = document.body.appendChild(new Node(1, 'DIV'));
    const root = createRoot(container);
    await act(async () => root.render(createElement(Provider, { store }, createElement(ContextMenuProvider, null, createScreen()))));

    t.after(async () => {
      await act(async () => root.unmount());
      document.body.removeChild(container);
    });

    const text = container.find((node) => node.nodeName === 'ARTICLE');
    assert.ok(text);

    // The style of a read-only control keeps the pointer away, and pulling something that is draggable moves the window.
    for (let node = text; node; node = node.parentNode) {
      assert.notEqual(node.attributes?.datatype, 'read-only');
      assert.equal('data-draggable' in (node.attributes ?? {}), false);
    }
  });
}
