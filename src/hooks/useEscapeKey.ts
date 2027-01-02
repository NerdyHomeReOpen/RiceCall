import { useEffect } from 'react';

// What the key can close, the last one on top.
const openLayers: ((e: KeyboardEvent) => void)[] = [];

// The window hears a key before the page does, so the page never gets the one that closes a menu.
// onEscape has to stay the same between renders: a new one would put its layer above those that opened later.
export function useEscapeKey(isActive: boolean, onEscape: () => void): void {
  useEffect(() => {
    if (!isActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || openLayers.at(-1) !== onKeyDown) return;
      e.preventDefault();
      e.stopPropagation();
      onEscape();
    };

    openLayers.push(onKeyDown);
    window.addEventListener('keydown', onKeyDown, { capture: true });

    return () => {
      openLayers.splice(openLayers.indexOf(onKeyDown), 1);
      window.removeEventListener('keydown', onKeyDown, { capture: true });
    };
  }, [isActive, onEscape]);
}
