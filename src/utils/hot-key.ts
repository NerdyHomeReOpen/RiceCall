// A press of one of these alone is only the beginning of a combination.
export const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta']);

type KeyPress = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>;

// With Option held, macOS gives the character that the key types then, as √ for V, or none at all. Elsewhere Alt changes no character, and AltGr has to keep its own.
function toKeyWithoutOption(key: string, code: string): string {
  const isPlain = /^[\x20-\x7e]$/.test(key) || (key.length > 1 && key !== 'Dead');
  if (isPlain || !navigator.userAgent.includes('Mac')) return key;
  if (code === 'Space') return ' ';
  return code.replace(/^(Key|Digit)/, '');
}

// A key that would write its character into a field, with Shift another one. Any other combination writes nothing.
export function isTypedKey(hotKey: string): boolean {
  return /^(Shift\+)?(.|Space)$/u.test(hotKey);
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
