import type React from 'react';
import { useRef } from 'react';

interface ResizeHandle {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
}

// For the line at the end of an element: dragging it changes the width or the height of that element, which sets its smallest and largest size itself.
// The size is always counted from where the drag began, so the line keeps its distance to the pointer, also after it has waited at a limit.
export const useResizeHandle = (targetRef: React.RefObject<HTMLElement | null>, side: 'width' | 'height'): ResizeHandle => {
  const distanceRef = useRef<number>(0);
  const getPosition = (e: React.PointerEvent<HTMLElement>) => (side === 'width' ? e.clientX : e.clientY);

  return {
    onPointerDown: (e) => {
      if (!targetRef.current) return;
      distanceRef.current = targetRef.current.getBoundingClientRect()[side] - getPosition(e);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    // The capture ends by itself when the pointer is released.
    onPointerMove: (e) => {
      if (!targetRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      targetRef.current.style[side] = `${Math.round(getPosition(e) + distanceRef.current)}px`;
    },
  };
};
