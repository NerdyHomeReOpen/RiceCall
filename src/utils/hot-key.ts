// A press of one of these alone is only the beginning of a combination.
export const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta']);

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>;

// The name of a key or a combination, as the settings save it and as every later press is compared with it.
export function toHotKey({ key, ctrlKey, shiftKey, altKey, metaKey }: KeyPress): string {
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
