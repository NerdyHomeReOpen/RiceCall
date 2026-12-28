export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

type MenuDirection = 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';

const WINDOW_MARGIN = 10;

// From the pointer to the corner of a tooltip at the top left, or to its lower edge when it is above.
const TOOLTIP_LEFT = -2;

const TOOLTIP_BELOW = 21;
const TOOLTIP_ABOVE = -4;

// Between min and max, and at min when there is not enough room.
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

// A menu opens from a point to the given direction and stays in the window.
export function getMenuPosition({ x, y, direction }: Position & { direction: MenuDirection }, menu: Size, window: Size): Position {
  const left = direction === 'left-top' || direction === 'left-bottom' ? x - menu.width : x;
  const top = direction === 'left-top' || direction === 'right-top' ? y - menu.height : y;
  return { x: clamp(left, WINDOW_MARGIN, window.width - menu.width - WINDOW_MARGIN), y: clamp(top, WINDOW_MARGIN, window.height - menu.height - WINDOW_MARGIN) };
}

// A submenu opens to the right of the menu it belongs to, or to the left when the window ends before. It may touch the edge of the
// window, and covers its menu only when neither side has room.
export function getSubmenuPosition(parent: { left: number; right: number; top: number }, submenu: Size, window: Size): Position {
  const roomOnRight = window.width - parent.right;
  const isOnRight = roomOnRight >= submenu.width || roomOnRight >= parent.left;
  const left = isOnRight ? parent.right : parent.left - submenu.width;
  return { x: clamp(left, 0, window.width - submenu.width), y: clamp(parent.top, WINDOW_MARGIN, window.height - submenu.height - WINDOW_MARGIN) };
}

// A tooltip is below the pointer, or above it when the window ends before. It may touch the edge of the window.
export function getTooltipPosition(pointer: Position, tooltip: Size, window: Size): Position {
  const below = pointer.y + TOOLTIP_BELOW;
  const top = below + tooltip.height <= window.height ? below : pointer.y + TOOLTIP_ABOVE - tooltip.height;
  return { x: clamp(pointer.x + TOOLTIP_LEFT, 0, window.width - tooltip.width), y: clamp(top, 0, window.height - tooltip.height) };
}
