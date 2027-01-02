import { isMac } from './platform';

// A press of one of these alone is only the beginning of a combination.
export const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta']);

// What Electron calls the keys that it does not know by the name that toHotKey gives them. The names of signs come from macOS with Option held.
const ACCELERATOR_KEYS: Record<string, string | undefined> = {
  '+': 'Plus',
  'ArrowUp': 'Up',
  'ArrowDown': 'Down',
  'ArrowLeft': 'Left',
  'ArrowRight': 'Right',
  'Minus': '-',
  'Equal': '=',
  'BracketLeft': '[',
  'BracketRight': ']',
  'Backslash': '\\',
  'Semicolon': ';',
  'Quote': "'",
  'Backquote': '`',
  'Comma': ',',
  'Period': '.',
  'Slash': '/',
};

type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>;

// With Option held, macOS gives the character that the key types then, as √ for V, or none at all. Elsewhere Alt changes no character, and AltGr has to keep its own.
function toKeyWithoutOption(key: string, code: string): string {
  const isPlain = /^[\x20-\x7e]$/.test(key) || (key.length > 1 && key !== 'Dead');
  if (isPlain || !isMac()) return key;
  if (code === 'Space') return ' ';
  return code.replace(/^(Key|Digit)/, '');
}

// A key that would write its character into a field, with Shift another one. Any other combination writes nothing.
export function isTypedKey(hotKey: string): boolean {
  return /^(Shift\+)?(.|Space)$/u.test(hotKey);
}

// A global hot key is taken from every other program, so it must not be one that they need on its own. Outside macOS Electron drops the Windows key and takes the rest of the combination.
export function isGlobalHotKey(hotKey: string): boolean {
  if (hotKey.includes('Cmd+') && !isMac()) return false;
  return /(Ctrl|Alt|Cmd)\+|F\d+$/.test(hotKey);
}

export function toAccelerator(hotKey: string): string {
  return hotKey
    .split(/\+(?=.)/)
    .map((key) => ACCELERATOR_KEYS[key] ?? key)
    .join('+');
}

// The name of a key or a combination, as the settings save it and as every later press is compared with it.
export function toHotKey({ key: typedKey, code, ctrlKey, shiftKey, altKey, metaKey }: KeyPress): string {
  const key = altKey ? toKeyWithoutOption(typedKey, code) : typedKey;
  const parts: string[] = [];
  if (ctrlKey) parts.push('Ctrl');
  if (shiftKey) parts.push('Shift');
  if (altKey) parts.push('Alt');
  if (metaKey) parts.push('Cmd');

  if (key === ' ') parts.push('Space');
  else if (/^f\d+$/i.test(key)) parts.push(key.toUpperCase());
  else parts.push(key.length === 1 ? key.toLowerCase() : key);

  return parts.join('+');
}
