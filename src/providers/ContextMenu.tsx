import type { ReactNode } from 'react';
import React, { useEffect, useContext, createContext, useCallback, useMemo } from 'react';

import type * as Types from '@/types';

import { useEscapeKey } from '@/hooks/useEscapeKey';

import ContextMenu from '@/components/ui/context-menu';
import MicContextMenu from '@/components/features/mic-context-menu';
import NotificationMenu from '@/components/features/notification-menu';
import UserInfoCard from '@/components/features/user-info-card';
import BadgeInfoCard from '@/components/features/badge-info-card';
import EmojiPicker from '@/components/ui/emoji-picker';
import ColorPicker from '@/components/ui/color-picker';
import StatusDropdown from '@/components/features/status-dropdown';

import { getMenuPosition } from '@/utils/menu-position';
import { isTextField } from '@/utils/text-field';

interface ContextMenuContextType {
  showContextMenu: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.ContextMenuItem[]) => void;
  showMicContextMenu: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.ContextMenuItem[]) => void;
  showNotificationMenu: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.NotificationMenuItem[]) => void;
  // Both give the function that closes the card, as long as it is the one that is shown.
  showUserInfoBlock: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', member: Types.OnlineMember) => () => void;
  showBadgeInfoCard: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', badge: Types.User['badges'][number]) => () => void;
  showEmojiPicker: (
    x: number,
    y: number,
    position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom',
    anchorElement?: HTMLElement | null,
    shouldShowFontbar?: boolean,
    fontSize?: string,
    textColor?: string,
    onEmojiSelect?: (code: string, full: string) => void,
    onFontSizeChange?: (size: string) => void,
    onTextColorChange?: (color: string) => void,
  ) => void;
  showColorPicker: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', onColorSelect: (color: string) => void) => void;
  showStatusDropdown: (x: number, y: number, position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', onStatusSelect: (status: Types.User['status']) => void) => void;
  closeContextMenu: () => void;
  closeMicContextMenu: () => void;
  closeNotificationMenu: () => void;
  closeUserInfoBlock: () => void;
  closeBadgeInfoCard: () => void;
  closeEmojiPicker: () => void;
  closeColorPicker: () => void;
  closeStatusDropdown: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextType | null>(null);

export const useContextMenu = (): ContextMenuContextType => {
  const context = useContext(ContextMenuContext);
  if (!context) throw new Error('useContextMenu must be used within a ContextMenuProvider');
  return context;
};

interface ContextMenuProviderProps {
  children: ReactNode;
}

const ContextMenuProvider = ({ children }: ContextMenuProviderProps): React.JSX.Element => {
  const [contextMenu, setContextMenu] = React.useState<React.ReactNode | null>(null);
  const [micContextMenu, setMicContextMenu] = React.useState<React.ReactNode | null>(null);
  const [notificationMenu, setNotificationMenu] = React.useState<React.ReactNode | null>(null);
  const [userInfo, setUserInfo] = React.useState<React.ReactNode | null>(null);
  const [badgeInfo, setBadgeInfo] = React.useState<React.ReactNode | null>(null);
  const [emojiPicker, setEmojiPicker] = React.useState<React.ReactNode | null>(null);
  const [colorPicker, setColorPicker] = React.useState<React.ReactNode | null>(null);
  const [statusDropdown, setStatusDropdown] = React.useState<React.ReactNode | null>(null);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const showContextMenu = useCallback(
    (x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.ContextMenuItem[]) => {
      setContextMenu(<ContextMenu getPosition={(menu, window) => getMenuPosition({ x, y, direction }, menu, window)} items={items} onClose={closeContextMenu} />);
    },
    [closeContextMenu],
  );

  const closeMicContextMenu = useCallback(() => {
    setMicContextMenu(null);
  }, []);

  const showMicContextMenu = useCallback(
    (x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.ContextMenuItem[]) => {
      setMicContextMenu(<MicContextMenu x={x} y={y} direction={direction} items={items} onClose={closeMicContextMenu} />);
    },
    [closeMicContextMenu],
  );

  const closeNotificationMenu = useCallback(() => {
    setNotificationMenu(null);
  }, []);

  const showNotificationMenu = useCallback(
    (x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', items: Types.NotificationMenuItem[]) => {
      setNotificationMenu(<NotificationMenu x={x} y={y} direction={direction} items={items} onClose={closeNotificationMenu} />);
    },
    [closeNotificationMenu],
  );

  const closeUserInfoBlock = useCallback(() => {
    setUserInfo(null);
  }, []);

  const showUserInfoBlock = useCallback((x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', member: Types.OnlineMember) => {
    const card = <UserInfoCard x={x} y={y} direction={direction} member={member} />;
    setUserInfo(card);
    return () => setUserInfo((shown) => (shown === card ? null : shown));
  }, []);

  const closeBadgeInfoCard = useCallback(() => {
    setBadgeInfo(null);
  }, []);

  const showBadgeInfoCard = useCallback((x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', badge: Types.User['badges'][number]) => {
    const card = <BadgeInfoCard x={x} y={y} direction={direction} badge={badge} />;
    setBadgeInfo(card);
    return () => setBadgeInfo((shown) => (shown === card ? null : shown));
  }, []);

  const closeEmojiPicker = useCallback(() => {
    setEmojiPicker(null);
  }, []);

  const showEmojiPicker = useCallback(
    (
      x: number,
      y: number,
      direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom',
      anchorElement?: HTMLElement | null,
      shouldShowFontbar?: boolean,
      fontSize?: string,
      textColor?: string,
      onEmojiSelect?: (code: string, full: string) => void,
      onFontSizeChange?: (size: string) => void,
      onTextColorChange?: (color: string) => void,
    ) => {
      setEmojiPicker(
        <EmojiPicker
          x={x}
          y={y}
          direction={direction}
          anchorElement={anchorElement}
          shouldShowFontbar={shouldShowFontbar}
          fontSize={fontSize}
          textColor={textColor}
          onEmojiSelect={onEmojiSelect}
          onFontSizeChange={onFontSizeChange}
          onTextColorChange={onTextColorChange}
        />,
      );
    },
    [],
  );

  const closeColorPicker = useCallback(() => {
    setColorPicker(null);
  }, []);

  const showColorPicker = useCallback(
    (x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', onColorSelect: (color: string) => void) => {
      setColorPicker(<ColorPicker x={x} y={y} direction={direction} onColorSelect={onColorSelect} onClose={closeColorPicker} />);
    },
    [closeColorPicker],
  );

  const closeStatusDropdown = useCallback(() => {
    setStatusDropdown(null);
  }, []);

  const showStatusDropdown = useCallback(
    (x: number, y: number, direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom', onStatusSelect: (status: Types.User['status']) => void) => {
      setStatusDropdown(<StatusDropdown x={x} y={y} direction={direction} onStatusSelect={onStatusSelect} onClose={closeStatusDropdown} />);
    },
    [closeStatusDropdown],
  );

  const closeMenus = useCallback(() => {
    closeContextMenu();
    closeMicContextMenu();
    closeNotificationMenu();
    closeEmojiPicker();
    closeStatusDropdown();
  }, [closeContextMenu, closeMicContextMenu, closeNotificationMenu, closeEmojiPicker, closeStatusDropdown]);

  const closeAllMenus = useCallback(() => {
    closeMenus();
    closeColorPicker();
  }, [closeMenus, closeColorPicker]);

  const isMenuOpen = [contextMenu, micContextMenu, notificationMenu, emojiPicker, colorPicker, statusDropdown].some((menu) => menu !== null);
  useEscapeKey(isMenuOpen, closeAllMenus);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.user-info-card-container')) {
        closeUserInfoBlock();
      }

      if (!(e.target as HTMLElement).closest('.badge-info-card-container')) {
        closeBadgeInfoCard();
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.context-menu-container')) {
        closeMenus();
      }

      if (!(e.target as HTMLElement).closest('.color-picker-container')) {
        closeColorPicker();
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('mousemove', onMouseMove);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mousemove', onMouseMove);
    };
  }, [closeMenus, closeUserInfoBlock, closeBadgeInfoCard, closeColorPicker]);

  // The focus would go from the field in which somebody types to the page, and what they type next would be lost.
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2 && isTextField(document.activeElement) && !isTextField(e.target)) e.preventDefault();
    };

    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const contextValue = useMemo(
    () => ({
      showContextMenu,
      showMicContextMenu,
      showNotificationMenu,
      showUserInfoBlock,
      showBadgeInfoCard,
      showEmojiPicker,
      showColorPicker,
      showStatusDropdown,
      closeContextMenu,
      closeMicContextMenu,
      closeNotificationMenu,
      closeUserInfoBlock,
      closeBadgeInfoCard,
      closeEmojiPicker,
      closeColorPicker,
      closeStatusDropdown,
    }),
    [
      showContextMenu,
      showMicContextMenu,
      showNotificationMenu,
      showUserInfoBlock,
      showBadgeInfoCard,
      showEmojiPicker,
      showColorPicker,
      showStatusDropdown,
      closeContextMenu,
      closeMicContextMenu,
      closeNotificationMenu,
      closeUserInfoBlock,
      closeBadgeInfoCard,
      closeEmojiPicker,
      closeColorPicker,
      closeStatusDropdown,
    ],
  );

  return (
    <ContextMenuContext.Provider value={contextValue}>
      {children}
      {contextMenu}
      {micContextMenu}
      {notificationMenu}
      {userInfo}
      {badgeInfo}
      {emojiPicker}
      {colorPicker}
      {statusDropdown}
    </ContextMenuContext.Provider>
  );
};

ContextMenuProvider.displayName = 'ContextMenuProvider';

export default ContextMenuProvider;
