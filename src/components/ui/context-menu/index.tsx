import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type * as Types from '@/types';

import type { Position, Size } from '@/utils/menu-position';
import { cleanMenu } from '@/utils';
import { getSubmenuPosition } from '@/utils/menu-position';

import ContextMenuItem from './ContextMenuItem';

const SUBMENU_DELAY = 300;

interface ContextMenuProps {
  getPosition: (menu: Size, window: Size) => Position;
  items: Types.ContextMenuItem[];
  onClose: () => void;
}

const ContextMenu: React.FC<ContextMenuProps> = React.memo(({ getPosition, items, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const submenuTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [position, setPosition] = useState<Position | null>(null);
  const [submenu, setSubmenu] = useState<{ itemId: string; getPosition: ContextMenuProps['getPosition'] } | null>(null);
  const filteredItems = cleanMenu(items).filter((item) => item?.isShown ?? true);

  // An open submenu waits before it changes, so the pointer can cross other items on its way to it.
  const changeSubmenu = (newSubmenu: typeof submenu) => {
    clearTimeout(submenuTimerRef.current);
    if (newSubmenu?.itemId === submenu?.itemId) return;

    if (submenu) submenuTimerRef.current = setTimeout(() => setSubmenu(newSubmenu), SUBMENU_DELAY);
    else setSubmenu(newSubmenu);
  };

  const handleItemEnter = (item: Types.ContextMenuItem, itemElement: HTMLElement) => {
    if (!menuRef.current || !item.hasSubmenu || !item.submenuItems) return changeSubmenu(null);
    const { left, right } = menuRef.current.getBoundingClientRect();
    const { top } = itemElement.getBoundingClientRect();
    changeSubmenu({ itemId: item.id, getPosition: (menu, window) => getSubmenuPosition({ left, right, top }, menu, window) });
  };

  // Runs again when the menu is shown somewhere else without closing first, and then its submenu closes.
  useLayoutEffect(() => {
    if (!menuRef.current) return;
    clearTimeout(submenuTimerRef.current);
    setSubmenu(null);
    const { offsetWidth, offsetHeight } = menuRef.current;
    setPosition(getPosition({ width: offsetWidth, height: offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
  }, [getPosition]);

  useEffect(() => () => clearTimeout(submenuTimerRef.current), []);

  return (
    <div
      ref={menuRef}
      className={`context-menu-container floating menu-box not-empty:fixed not-empty:z-10000 not-empty:flex not-empty:flex-col not-empty:justify-around not-empty:overflow-hidden not-empty:rounded-[3px] not-empty:min-w-max`}
      style={position ? { top: position.y, left: position.x } : { opacity: 0 }}
      // The text field behind keeps its focus and selection.
      onMouseDown={(e) => e.preventDefault()}
      // A submenu is inside the item that opens it, which must not take the submenu's clicks as its own.
      onClick={(e) => e.stopPropagation()}
    >
      {filteredItems.map((item, index) =>
        item.id === 'separator' ? (
          <div key={index} className="menu-separator" />
        ) : (
          <ContextMenuItem key={item.id} item={item} onClose={onClose} onMouseEnter={(element) => handleItemEnter(item, element)} onMouseLeave={() => changeSubmenu(null)}>
            {submenu?.itemId === item.id && <ContextMenu getPosition={submenu.getPosition} items={item.submenuItems ?? []} onClose={onClose} />}
          </ContextMenuItem>
        ),
      )}
    </div>
  );
});

ContextMenu.displayName = 'ContextMenu';

export default ContextMenu;
