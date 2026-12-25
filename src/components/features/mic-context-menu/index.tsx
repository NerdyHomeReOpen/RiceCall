import React, { useLayoutEffect, useRef, useState } from 'react';

import type * as Types from '@/types';

import { cleanMenu } from '@/utils';

import MicContextMenuItem from './MicContextMenuItem';

interface MicContextMenuProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  items: Types.ContextMenuItem[];
  onClose: () => void;
}

const MicContextMenu: React.FC<MicContextMenuProps> = React.memo(({ x, y, direction, items, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [menuX, setMenuX] = useState(x);
  const [menuY, setMenuY] = useState(y);
  const filteredItems = cleanMenu(items).filter((item) => item?.isShown ?? true);

  useLayoutEffect(() => {
    if (!menuRef.current) return;
    const { offsetWidth: menuWidth, offsetHeight: menuHeight } = menuRef.current;
    const { innerWidth: windowWidth, innerHeight: windowHeight } = window;
    const marginEdge = 10;
    let newPositionX = x;
    let newPositionY = y;

    if (direction === 'left-top' || direction === 'right-top') {
      newPositionY -= menuHeight;
    }

    if (direction === 'left-top' || direction === 'left-bottom') {
      newPositionX -= menuWidth;
    }

    if (newPositionX + menuWidth + marginEdge > windowWidth) {
      newPositionX = windowWidth - menuWidth - marginEdge;
    }

    if (newPositionX < marginEdge) {
      newPositionX = marginEdge;
    }

    if (newPositionY + menuHeight + marginEdge > windowHeight) {
      newPositionY = windowHeight - menuHeight - marginEdge;
    }

    if (newPositionY < marginEdge) {
      newPositionY = marginEdge;
    }

    setMenuX(newPositionX);
    setMenuY(newPositionY);
    setIsVisible(true);
  }, [x, y, direction]);

  return (
    <div
      ref={menuRef}
      className={`context-menu-container not-empty:fixed not-empty:z-10000 not-empty:flex not-empty:flex-col not-empty:justify-around not-empty:overflow-hidden not-empty:bg-background not-empty:rounded-[3px] not-empty:shadow-box-shadow not-empty:min-w-[154px] not-empty:max-w-[154px]`}
      style={isVisible ? { top: menuY, left: menuX } : { opacity: 0 }}
      // A submenu is inside the item that opens it, which must not take the submenu's clicks as its own.
      onClick={(e) => e.stopPropagation()}
    >
      {filteredItems.map((item, index) => {
        return item.id === 'separator' ? (
          <div key={index} className="block min-w-full min-h-px my-[2px] bg-[url('/ctrl/menu_spliter.svg')] bg-no-repeat bg-size-[100%_100%]" />
        ) : (
          <MicContextMenuItem key={item.id} direction={direction} item={item} onClose={onClose} />
        );
      })}
    </div>
  );
});

MicContextMenu.displayName = 'MicContextMenu';

export default MicContextMenu;
