import type React from 'react';
import { useLayoutEffect } from 'react';

interface FittingFontSizeOptions {
  text: string;
  max: number;
  min: number;
}

// Gives a text the largest size from `max` down to `min` in which one line of it fits into its parent. The element itself has to be as wide as its text.
export function useFittingFontSize(textRef: React.RefObject<HTMLElement | null>, { text, max, min }: FittingFontSizeOptions): void {
  useLayoutEffect(() => {
    const element = textRef.current;
    const parent = element?.parentElement;
    if (!parent) return;

    const fit = () => {
      // In a larger size the text could make its parent wider, which would then seem to have the room.
      element.style.fontSize = `${min}px`;

      const largest = Math.floor((min * parent.getBoundingClientRect().width) / element.getBoundingClientRect().width);
      element.style.fontSize = `${Math.max(min, Math.min(max, largest))}px`;
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [textRef, text, max, min]);
}
