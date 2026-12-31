const UNTYPED_INPUTS: ReadonlySet<string> = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']);

// Whether a key that is pressed there writes something.
export function isTextField(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  if (element.isContentEditable || element.nodeName === 'TEXTAREA') return true;
  return element.nodeName === 'INPUT' && !UNTYPED_INPUTS.has((element as HTMLInputElement).type);
}
