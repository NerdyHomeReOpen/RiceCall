import type { ReactNode } from 'react';
import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface ContextMenuItemProps {
  // The submenu, while it is open.
  children?: ReactNode;
  item: Types.ContextMenuItem;
  onClose: () => void;
  onMouseEnter: (element: HTMLElement) => void;
  onMouseLeave: () => void;
}

const ContextMenuItem: React.FC<ContextMenuItemProps> = React.memo(({ children, item, onClose, onMouseEnter, onMouseLeave }) => {
  const { t } = useTranslation();

  const handleClick = () => {
    if (item.isDisabled) return;
    item.onClick?.();
    onClose();
  };

  return (
    <div
      key={item.id}
      className={`menu-item relative flex items-center justify-start w-full h-[26px] pr-[30px] pl-[31px] before:absolute before:left-[6px] before:self-center before:w-[20px] before:h-[16px] before:content-[''] before:bg-no-repeat before:bg-center before:bg-auto data-[type=system-setting]:before:bg-[url('/set.png')] data-[type=feedback]:before:bg-[url('/message.png')] data-[type=change-theme]:before:bg-[url('/skin.png')] data-[type=logout]:before:bg-[url('/exit.png')] data-[type=help-center]:before:bg-[url('/help.png')] data-[type=checked]:before:bg-[url('/ctrl/icon_menu_checked.png')] data-[type=member-management]:before:bg-[url('/channel/icon_membermgr.png')] data-[type=apply-member]:before:bg-[url('/channel/icon_memberapply.png')] data-[type=view-server-admins]:before:bg-[url('/channel/channelOption_Mgr.png')] data-[type=member-group-chat]:before:bg-[url('/channel/icon_groupchat.png')] data-[type=edit-nickname]:before:bg-[url('/channel/icon_editGroupcard.png')] data-[type=locate-me]:before:bg-[url('/channel/icon_locateme.png')] data-[type=report]:before:bg-[url('/channel/icon_report.png')] data-[type=unfavorite-server]:before:bg-[url('/channel/icon_uncollect.png')] data-[type=favorite-server]:before:bg-[url('/channel/icon_collect.png')] data-has-submenu:after:absolute data-has-submenu:after:right-[11px] data-has-submenu:after:w-[6px] data-has-submenu:after:h-[10px] data-has-submenu:after:content-[''] data-has-submenu:after:bg-[url('/ctrl/icon_submenu.png')] ${item.isDisabled ? 'disabled before:opacity-50 after:opacity-50' : ''}`}
      data-type={item.icon || ''}
      data-has-submenu={item.hasSubmenu || undefined}
      onClick={handleClick}
      onMouseEnter={(e) => onMouseEnter(e.currentTarget)}
      onMouseLeave={onMouseLeave}
    >
      {item.isLabelLiteral ? item.label : t(item.label)}
      {children}
    </div>
  );
});

ContextMenuItem.displayName = 'ContextMenuItem';

export default ContextMenuItem;
