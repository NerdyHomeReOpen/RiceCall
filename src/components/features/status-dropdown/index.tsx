import React, { useLayoutEffect, useRef, useState } from 'react';

import type * as Types from '@/types';

import { STATUS_OPTIONS } from '@/constants';

import StatusItem from './StatusItem';

interface StatusDropdownProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  onClose: () => void;
  onStatusSelect: (status: Types.User['status']) => void;
}

const StatusDropdown: React.FC<StatusDropdownProps> = React.memo(({ x, y, direction, onClose, onStatusSelect }) => {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [dropdownX, setDropdownX] = useState(x);
  const [dropdownY, setDropdownY] = useState(y);

  useLayoutEffect(() => {
    if (!dropdownRef.current) return;
    const { offsetWidth: menuWidth, offsetHeight: menuHeight } = dropdownRef.current;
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

    setDropdownX(newPositionX);
    setDropdownY(newPositionY);
    setIsVisible(true);
  }, [x, y, direction]);

  return (
    <div
      ref={dropdownRef}
      // Narrower than the two sides of the frame, so the column of the icons, which looks like the middle, is left out.
      className="context-menu-container floating menu-box absolute top-[20px] z-10000 flex flex-col flex-wrap items-center justify-between w-fit h-fit overflow-hidden rounded-[3px] before:[border-image-slice:5_fill]! before:[border-image-width:5px]!"
      style={isVisible ? { top: dropdownY, left: dropdownX } : { opacity: 0 }}
    >
      {STATUS_OPTIONS.map((status) => (
        <StatusItem key={status} status={status} onStatusSelect={onStatusSelect} onClose={onClose} />
      ))}
    </div>
  );
});

StatusDropdown.displayName = 'StatusDropdown';

export default StatusDropdown;
