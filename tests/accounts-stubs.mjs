// Runs the desktop account handlers in Node: Electron and the App's entry point are replaced, the handlers are the App's own.
import { registerHooks } from 'node:module';

const STUBS = {
  'electron': 'export const { ipcMain, safeStorage } = globalThis.accountStubs;',
  '@/main/electron': 'export const { store, broadcast, authWindow } = globalThis.accountStubs;',
};

// Each importing module gets its own copy, so handlers loaded anew see the current stubs.
registerHooks({
  resolve: (specifier, context, nextResolve) => (STUBS[specifier] ? { url: `stub:${specifier}#${context.parentURL}`, format: 'module', shortCircuit: true } : nextResolve(specifier, context)),
  load: (url, context, nextLoad) => (url.startsWith('stub:') ? { format: 'module', source: STUBS[url.slice('stub:'.length, url.indexOf('#'))], shortCircuit: true } : nextLoad(url, context)),
});

const REVERSED = 'encrypted:';

// Reverses the text, so what is saved differs from the password and can be read back.
export function createSafeStorage(overrides = {}) {
  const reverse = (text) => [...text].reverse().join('');

  return {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (text) => Buffer.from(REVERSED + reverse(text)),
    decryptString: (encrypted) => {
      const text = encrypted.toString();
      if (!text.startsWith(REVERSED)) throw new Error('Error while decrypting the ciphertext provided to safeStorage.decryptString.');
      return reverse(text.slice(REVERSED.length));
    },
    ...overrides,
  };
}

// Any use at all fails, reading a method included.
export const untouchableSafeStorage = new Proxy({}, { get: (_, name) => assertUntouched(name) });

function assertUntouched(name) {
  throw new Error(`safeStorage.${String(name)} was used`);
}

export function createStore(accounts) {
  let saved = JSON.stringify(accounts);
  let writes = 0;

  return {
    get: () => JSON.parse(saved),
    set: (_, value) => {
      saved = JSON.stringify(value);
      writes += 1;
    },
    text: () => saved,
    writes: () => writes,
  };
}

export function captureErrors(t) {
  const logged = [];
  t.mock.method(console, 'error', (...lines) => logged.push(lines.join(' ')));
  return logged;
}
