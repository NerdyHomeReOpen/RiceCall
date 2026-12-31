import { useEffect } from 'react';

import { useEscapeKey } from './useEscapeKey';

// Closes an open menu with the Escape key and with a press beside it. `selector` finds the menu itself.
export function useMenuClose(isOpen: boolean, selector: string, onClose: () => void): void {
  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(selector)) onClose();
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen, selector, onClose]);
}
