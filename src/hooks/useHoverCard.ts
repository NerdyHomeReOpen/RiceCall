import { useEffect, useRef } from 'react';

const HOVER_DELAY_MS = 200;

// Opens a card while the mouse rests on an element, and closes it when the element goes away, as the row of a member does who leaves the channel.
// `showCard` gives the function that closes its card.
export function useHoverCard(showCard: (area: DOMRect) => () => void): { onMouseEnter: (e: React.MouseEvent) => void; onMouseLeave: () => void } {
  const timerRef = useRef<NodeJS.Timeout>(undefined);
  const closeCardRef = useRef<() => void>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      closeCardRef.current?.();
    },
    [],
  );

  return {
    onMouseEnter: (e) => {
      const area = e.currentTarget.getBoundingClientRect();
      clearTimeout(timerRef.current);

      timerRef.current = setTimeout(() => {
        closeCardRef.current = showCard(area);
      }, HOVER_DELAY_MS);
    },
    onMouseLeave: () => clearTimeout(timerRef.current),
  };
}
