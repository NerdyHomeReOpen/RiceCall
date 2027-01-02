// A document that knows only what React needs to render and to hear the mouse, for tests that run real screens in Node.
const noop = () => {};

export class Node {
  constructor(nodeType, name) {
    Object.assign(this, { nodeType, nodeName: name, tagName: name, namespaceURI: 'http://www.w3.org/1999/xhtml', childNodes: [], attributes: {}, style: { setProperty: noop }, parentNode: null });
  }

  listeners = [];

  // Tells React that text fields report what is typed.
  oninput = null;

  offsetWidth = 0;
  offsetHeight = 0;
  scrollTop = 0;
  clientHeight = 100;

  get ownerDocument() {
    return document;
  }

  get parentElement() {
    return this.parentNode;
  }

  get lastChild() {
    return this.childNodes.at(-1) ?? null;
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  get ownText() {
    return this.childNodes.length ? this.childNodes.map((child) => child.nodeValue ?? '').join('') : (this.textContent ?? '');
  }

  get options() {
    return this.childNodes.flatMap((child) => (child.nodeName === 'OPTION' ? [child] : child.options));
  }

  getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0 });

  find(matches) {
    if (matches(this)) return this;

    for (const child of this.childNodes) {
      const found = child.find(matches);
      if (found) return found;
    }

    return null;
  }

  get selected() {
    return this.isSelected === true;
  }

  // As in a browser, choosing an option of a list leaves the one that was chosen before.
  set selected(isSelected) {
    let list = this.parentNode;
    while (list && list.nodeName !== 'SELECT') list = list.parentNode;
    if (isSelected && !list?.multiple) list?.options.forEach((option) => (option.isSelected = false));
    this.isSelected = isSelected;
  }

  // After a click on a radio button, React looks this way for the others with its name. Knows selectors like [name] too.
  querySelectorAll(selector) {
    const name = selector.match(/name=("[^"]*")/)?.[1];
    const attribute = selector.slice(1, -1);
    const isMatch = name ? (node) => node.nodeName === 'INPUT' && node.name === JSON.parse(name) : (node) => attribute in node.attributes;
    const matches = [];

    this.find((node) => {
      if (isMatch(node)) matches.push(node);
      return false;
    });

    return matches;
  }

  insertBefore(node, before) {
    node.parentNode?.removeChild(node);
    const index = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(index, 0, node);
    node.parentNode = this;
    return node;
  }

  appendChild(node) {
    return this.insertBefore(node, null);
  }

  removeChild(node) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
    return node;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);

    // React looks for the chosen option by this property.
    if (this.nodeName === 'OPTION' && name === 'value') this.value = String(value);
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  focus() {
    document.activeElement = this;
  }

  capturedPointers = new Set();
  setPointerCapture = (pointerId) => void this.capturedPointers.add(pointerId);
  hasPointerCapture = (pointerId) => this.capturedPointers.has(pointerId);

  // None for an element that is hidden or not on the page. Knows the style of an element, not its classes.
  getClientRects() {
    if (this === document.body) return [this.getBoundingClientRect()];
    return this.style.display !== 'none' && this.parentNode?.getClientRects().length ? [this.getBoundingClientRect()] : [];
  }

  contains(node) {
    return !!node && (node === this || this === document || this.contains(node.parentNode));
  }

  // Knows selectors like [name] and .name only.
  closest(selector) {
    const isMatch = selector.startsWith('.') ? this.attributes.class?.split(' ').includes(selector.slice(1)) : selector.slice(1, -1) in this.attributes;
    return isMatch ? this : (this.parentNode?.closest(selector) ?? null);
  }

  addEventListener(type, listener, options) {
    this.listeners.push({ type, listener, isCapture: options === true || !!options?.capture });
  }

  removeEventListener(type, listener) {
    this.listeners = this.listeners.filter((entry) => entry.type !== type || entry.listener !== listener);
  }

  dispatch(type, relatedTarget = null, details = {}) {
    let isStopped = false;
    const event = { preventDefault: noop, ...details, type, target: this, relatedTarget, bubbles: true, timeStamp: 0, stopPropagation: () => void (isStopped = true) };
    const path = [];
    for (let node = this; node; node = node.parentNode) path.push(node);

    for (const [nodes, isCapture] of [
      [path.toReversed(), true],
      [path, false],
    ]) {
      for (const node of nodes) {
        if (isStopped) return;
        node.listeners.filter((entry) => entry.type === type && entry.isCapture === isCapture).forEach((entry) => entry.listener.call(node, event));
      }
    }
  }
}

export const document = new Node(9, '#document');

Object.assign(document, {
  documentElement: new Node(1, 'HTML'),
  body: new Node(1, 'BODY'),
  createElement: (name) => new Node(1, name.toUpperCase()),
  createElementNS: (_, name) => new Node(1, name),
  createTextNode: (text) => Object.assign(new Node(3, '#text'), { nodeValue: text }),
  createComment: () => new Node(8, '#comment'),
  getElementById: (id) => document.body.find((node) => node.attributes.id === id),
  querySelector: (selector) => document.body.find((node) => node.attributes['data-popup-id'] === selector.match(/data-popup-id="([^"]+)"/)?.[1]),
});

const location = { href: 'http://localhost/', search: '', pathname: '/', replace: noop };
const localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
const window = { document, location, localStorage, innerWidth: 1280, innerHeight: 860, addEventListener: noop, removeEventListener: noop, HTMLIFrameElement: class {} };

class AudioStub {
  play = async () => {};
  pause = noop;
}

// Nothing changes its size here by itself.
class ResizeObserverStub {
  observe = noop;
  disconnect = noop;
}

// The page is asked only about its first picture, which is there soon.
class PerformanceObserverStub {
  constructor(callback) {
    this.callback = callback;
  }

  observe() {
    this.report = setImmediate(() => this.callback({ getEntriesByName: (name) => [{ name }] }));
  }

  disconnect() {
    clearImmediate(this.report);
  }
}

const globals = {
  ResizeObserver: ResizeObserverStub,
  window,
  document,
  location,
  localStorage,
  navigator: { userAgent: 'Chrome', language: 'zh-TW', languages: ['zh-TW'] },
  Audio: AudioStub,
  IS_REACT_ACT_ENVIRONMENT: true,
  PerformanceObserver: PerformanceObserverStub,
  requestAnimationFrame: (callback) => setImmediate(callback),
  cancelAnimationFrame: (frame) => clearImmediate(frame),
};

for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
