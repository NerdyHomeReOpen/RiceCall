import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

const MAX_PICTURES = 3;

interface NotificationMenuItemProps {
  item: Types.NotificationMenuItem;
  onClose: () => void;
}

const NotificationMenuItem: React.FC<NotificationMenuItemProps> = React.memo(({ item, onClose }) => {
  const { label, icon, count, pictures = [], onClick } = item;

  const handleClick = () => {
    if (item.isDisabled) return;
    onClick?.();
    onClose();
  };

  // Without a kind it only says that there is nothing.
  if (!icon) {
    return (
      <div className="flex items-center h-[46px] px-[9px]" onClick={handleClick}>
        {label}
      </div>
    );
  }

  return (
    <div className={`notice-item ${onClick ? 'cursor-pointer' : ''} ${item.isDisabled ? 'disabled' : ''}`} onClick={handleClick}>
      <div className={`notice-title ${icon}`}>
        <div className="flex-1 min-w-0 truncate">
          {label} ({count})
        </div>
        {onClick && <div className="shrink-0 w-[16px] h-[16px] bg-[url('/icon_notice_nore.png')]" />}
      </div>
      <div className="flex gap-[5px] items-center h-[48px] pb-[10px] pl-[34px]">
        {pictures.slice(0, MAX_PICTURES).map((picture, index) => (
          <Image
            key={index}
            className={icon === 'friend' ? 'border border-request-avatar-border' : ''}
            src={picture}
            alt="notification_image"
            width={32}
            height={32}
            loading="lazy"
            draggable="false"
          />
        ))}
        {pictures.length > MAX_PICTURES && <span>...({pictures.length - MAX_PICTURES})</span>}
      </div>
    </div>
  );
});

NotificationMenuItem.displayName = 'NotificationMenuItem';

export default NotificationMenuItem;
