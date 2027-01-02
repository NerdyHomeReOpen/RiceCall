// Runs the real editor boxes in Node: the settings and the handlers come from the components, and only the page they draw on is replaced.
import { registerHooks } from 'node:module';
import { act, createElement } from 'react';

import { Node, document } from './dom-stubs.mjs';

const noop = () => {};
const VOID_ELEMENTS = ['br', 'img', 'hr'];

const STUBS = {
  '@tiptap/react': `
    import { useRef } from "${import.meta.resolve('react')}";
    export * from "${import.meta.resolve('@tiptap/react')}";
    // The library calls the onUpdate of the latest render.
    export const useEditor = (options) => { const ref = useRef(null), latest = useRef(options); latest.current = options; ref.current ??= globalThis.createEditor({ ...options, onUpdate: (event) => latest.current.onUpdate?.(event) }); return ref.current; };
    export const EditorContent = (props) => { globalThis.editorBox = props; return null; };
  `,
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

let sent = [];

const DONE = { ok: true, data: null };

let sendAnswer = DONE;

// What Main Service answers to the messages from now on, or a promise of it.
export const setSendAnswer = (answer = DONE) => void (sendAnswer = answer);

const socketSend = async (event, data) => {
  sent.push(data.preset?.content);
  return await sendAnswer;
};

window.ipcRenderer = new Proxy({ socketSend }, { get: (calls, name) => calls[name] ?? (() => noop) });
window.electronLog = { info: noop, warn: noop, error: noop };
globalThis.navigator.userAgent = 'Electron';
Node.prototype.scrollTo = noop;

// The editor library writes its HTML by filling an element with a fragment and reading the element's innerHTML.
const toHtml = (node) => {
  if (node.nodeType === 3) return node.nodeValue;
  const content = node.childNodes.map(toHtml).join('');
  if (node.nodeType === 11) return content;
  const name = node.nodeName.toLowerCase();

  const attributes = Object.entries({ ...node.attributes, ...(node.style.cssText && { style: node.style.cssText }) }).map(
    ([key, value]) => ` ${key}="${String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`,
  );

  return `<${name}${attributes.join('')}>${VOID_ELEMENTS.includes(name) ? '' : `${content}</${name}>`}`;
};

Object.defineProperty(Node.prototype, 'innerHTML', {
  get() {
    return this.childNodes.map(toHtml).join('');
  },
});

document.createDocumentFragment = () => new Node(11, '#fragment');
document.implementation = { createHTMLDocument: () => document };

// Reads the HTML that the editor wrote. It is always well-formed, so elements, attributes and text are all there is.
class HtmlNode extends Node {
  constructor(name, attributes) {
    super(name === '#text' ? 3 : 1, name.toUpperCase());
    const styles = (attributes.style ?? '').split(';').flatMap((rule) => (rule.trim() ? [rule.split(':').map((part) => part.trim())] : []));
    const camelCase = Object.fromEntries(styles.map(([key, value]) => [key.replace(/-(.)/g, (_, letter) => letter.toUpperCase()), value]));
    const dataset = Object.fromEntries(Object.entries(attributes).flatMap(([key, value]) => (key.startsWith('data-') ? [[key.slice('data-'.length), value]] : [])));
    Object.assign(this, { attributes, dataset });
    this.style = { ...styles.map(([key]) => key), length: styles.length, getPropertyValue: (key) => styles.find(([name]) => name === key)?.[1] ?? '', ...camelCase };
  }

  get children() {
    return this.childNodes.filter((node) => node.nodeType === 1);
  }

  get nextSibling() {
    return this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null;
  }

  getAttribute = (name) => this.attributes[name] ?? null;
  hasAttribute = (name) => name in this.attributes;

  matches(selector) {
    return selector.split(',').some((part) => {
      const [, name, attribute] = part.trim().match(/^(\w*)(?:\[([\w-]+)[^\]]*\])?/);
      return (!name || name.toUpperCase() === this.nodeName) && (!attribute || attribute in this.attributes);
    });
  }
}

window.DOMParser = class {
  parseFromString(html) {
    const root = new HtmlNode('div', {});
    let parent = root;

    for (const [, closing, name, attributes, text] of html.matchAll(/<(\/?)(\w+)([^>]*)>|([^<]+)/g)) {
      if (closing) parent = parent.parentNode;
      else if (text) parent.appendChild(Object.assign(new HtmlNode('#text', {}), { nodeValue: text }));
      else {
        const node = parent.appendChild(new HtmlNode(name, Object.fromEntries([...attributes.matchAll(/([\w-]+)=["']([^"']*)["']/g)].map(([, key, value]) => [key, value]))));
        if (!VOID_ELEMENTS.includes(name)) parent = node;
      }
    }

    return { body: root.firstChild };
  }
};

const { Editor } = await import('@tiptap/core');
const { createRoot } = await import('react-dom/client');
const { Provider } = await import('react-redux');
const { default: AnnouncementEditor } = await import('@/components/features/announcement-editor');
const { default: MessageInputBox } = await import('@/components/views/pages/server/MessageInputBox');
const { default: DirectMessagePopup } = await import('@/components/views/popups/direct-message');
const { default: ContextMenuProvider } = await import('@/providers/ContextMenu');
const { useAttachments } = await import('@/hooks/useAttachments');
const { setCurrentChannel, setCurrentServer, setUser, store } = await import('@/store');
const { getDefaultChannel, getDefaultServer, getDefaultUser } = await import('@/utils/default');
const { settle, toOpenData } = await import('./window-records.mjs');

store.dispatch(setUser(getDefaultUser({ userId: 'me' })));
store.dispatch(setCurrentServer(getDefaultServer({ serverId: 'server', properties: { serverPermissionLevel: 5 } })));
store.dispatch(setCurrentChannel(getDefaultChannel({ channelId: 'channel', properties: { channelPermissionLevel: 5 } })));

// Asks the plugins the way the editor library does: the first one that answers wins.
class View {
  constructor(editor) {
    Object.assign(this, { editor, state: editor.state, composing: false, isDestroyed: false, dom: { focus: noop } });
  }

  get editable() {
    return this.editor.options.editable;
  }

  hasFocus = () => true;
  setProps = noop;
  destroy = () => void (this.isDestroyed = true);
  updateState = (state) => void (this.state = state);
  dispatch = (tr) => this.editor.dispatchTransaction(tr);

  someProp(name, ask) {
    for (const { props } of this.state.plugins) {
      const answer = props[name] && ask(props[name]);
      if (answer) return answer;
    }
  }
}

let view;

globalThis.createEditor = (options) => {
  const editor = new Editor({ ...options, element: null });
  view = editor.editorView = new View(editor);
  view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }));
  return editor;
};

let announcement = '';
let isVideoValid = true;
let changeCount = 0;

const handleAnnouncementChange = (value, isValid) => {
  announcement = value;
  isVideoValid = isValid;
  changeCount++;
};

// The page of the channel takes what is dropped on its messages too, so the files are its own.
const MessageBox = () => createElement(MessageInputBox, { attachments: useAttachments() });

const BOXES = {
  // Only the announcement of a channel has a field for a video.
  announcement: () => createElement(AnnouncementEditor, { announcement, hasVideoField: true, onChange: handleAnnouncementChange }),
  serverAnnouncement: () => createElement(AnnouncementEditor, { announcement, onChange: handleAnnouncementChange }),
  message: () => createElement(MessageBox),
  directMessage: () => createElement(DirectMessagePopup, { id: 'directMessage-other', ...toOpenData('directMessage', { target, answers }) }),
};

let target = getDefaultUser({ userId: 'other' });

// The person that the next window for private messages is opened for.
export const setTarget = (user) => void (target = getDefaultUser({ userId: 'other', ...user }));

// How Main Service answers the question about the other person of the private chat, instead of with their data.
let answers = {};

export const setAnswers = (next) => void (answers = next);

// Opens one of the boxes, an announcement editor with what was saved before. `saved` is the announcement that would be saved, or what a press of Enter sends.
export async function openBox(t, name, content = '') {
  for (const method of ['log', 'info', 'warn', 'error']) t.mock.method(console, method, noop);
  const container = document.body.appendChild(new Node(1, 'DIV'));
  const root = createRoot(container);
  announcement = content;
  isVideoValid = true;
  changeCount = 0;
  sent = [];
  await act(async () => root.render(createElement(Provider, { store }, createElement(ContextMenuProvider, null, BOXES[name]()))));
  await act(settle);
  let isOpen = true;

  const close = async () => {
    if (!isOpen) return;
    isOpen = false;
    await act(async () => root.unmount());
    document.body.removeChild(container);

    // What the library does when the box is gone.
    view.editor.destroy();
  };

  t.after(async () => {
    setSendAnswer();
    await close();
  });

  const press = async (key, modifiers = {}) => {
    const event = { key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: noop, ...modifiers };

    await act(async () => {
      const isHandled = view.someProp('handleKeyDown', (handle) => handle(view, event));
      const { empty, from, $from } = view.state.selection;
      if (!isHandled && key === 'Backspace' && empty && $from.parentOffset > 0) view.dispatch(view.state.tr.delete(from - 1, from));
      if (!isHandled && key === 'Delete' && empty && $from.nodeAfter) view.dispatch(view.state.tr.delete(from, from + 1));
      globalThis.editorBox.onKeyDown?.(event);
    });
  };

  // React sets the name of an input as a property, and the one of a list as an attribute.
  const field = (name) => container.find((node) => (node.name ?? node.attributes?.name) === name);

  // The buttons with a title in the order of the page. One that cannot be used is grey and takes neither the mouse nor the keyboard.
  const buttons = () => {
    const found = [];
    container.find((node) => void (node.nodeName === 'BUTTON' && node.attributes['aria-label'] && found.push(node)));
    return found;
  };

  return {
    close,
    press,
    field,
    buttons: () => buttons().map((node) => `${node.attributes['aria-label']}${'disabled' in node.attributes ? ' (grey)' : ''}`),
    // The last one: a window has its own button to close it in front of all others. A grey button does not take the mouse, so the press reaches what lies around
    // it. Tells whether the cursor stays where it was.
    pressButton: (title) =>
      act(async () => {
        const button = buttons().findLast((node) => node.attributes['aria-label'] === title);
        const pressed = 'disabled' in button.attributes ? button.parentNode : button;
        let isCursorKept = false;
        pressed.dispatch('mousedown', null, { preventDefault: () => void (isCursorKept = true) });
        pressed.dispatch('click');
        return isCursorKept;
      }),
    // An input method starts and ends to compose a text.
    startComposing: () => act(async () => globalThis.editorBox.onCompositionStart()),
    endComposing: () => act(async () => globalThis.editorBox.onCompositionEnd()),
    // Every message so far. The window sends other events too.
    messages: () => sent.filter(Boolean),
    isValid: () => isVideoValid,
    changes: () => changeCount,
    text: () => {
      const texts = [];
      container.find((node) => void texts.push(node.childNodes.length ? '' : (node.nodeValue ?? node.textContent ?? '')));
      return texts.join(' ');
    },
    fill: (name, value) =>
      act(async () => {
        field(name).value = value;
        field(name).dispatch('input');
      }),
    choose: (name, value) =>
      act(async () => {
        field(name).value = value;
        field(name).dispatch('change');
      }),
    leave: (name) => act(async () => field(name).dispatch('focusout')),
    // A browser changes the check box before it reports the click.
    click: (name) =>
      act(async () => {
        field(name).checked = !field(name).checked;
        field(name).dispatch('click');
      }),
    commands: (run) => act(async () => run(view.editor)),
    type: (text) =>
      act(async () => {
        for (const character of text) {
          const { from, to } = view.state.selection;
          const isHandled = view.someProp('handleTextInput', (handle) => handle(view, from, to, character));
          if (!isHandled) view.dispatch(view.state.tr.insertText(character));
        }
      }),
    paste: (text) =>
      act(async () => {
        const slice = view.someProp('clipboardTextParser', (parse) => parse(text, view.state.selection.$from, false, view));
        view.dispatch(view.state.tr.replaceSelection(slice).setMeta('paste', true));
      }),
    // What the editor library gets to read when formatted content is pasted.
    pastedHtml: (html) => {
      view.someProp('transformPastedHTML', (transform) => void (html = transform(html, view)));
      return html;
    },
    // Puts the cursor behind the first appearance of the text.
    moveBehind: (text) =>
      act(async () => {
        view.state.doc.descendants((node, pos) => {
          if (node.isText && node.text.includes(text)) view.editor.commands.setTextSelection(pos + node.text.indexOf(text) + text.length);
        });
      }),
    // What the box shows while it is edited.
    shown: () => view.editor.getHTML(),
    saved: async () => {
      if (/announcement/i.test(name)) return announcement;
      await press('Enter');
      return sent.at(-1) ?? null;
    },
  };
}
