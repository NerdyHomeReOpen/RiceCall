import React, { useState, useMemo, useEffect } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { editUserStatus, openUserInfo, openFriendVerification, openMemberInvitation } from '@/actions';

import { useContextMenu } from '@/providers/ContextMenu';
import { useActionScanner } from '@/providers/ActionScanner';

import { useAppSelector } from '@/hooks/useStore';
import { useHeaderContextMenu } from '@/hooks/context-menus/useHeaderContextMenu';

import { DEFAULT_SERVER_AVATAR_URL, DEFAULT_USER_AVATAR_URL } from '@/constants';

import MainTabItem from './MainTabItem';

interface HeaderProps {
  selectedTab: 'home' | 'friends' | 'server';
  onTabSelect: (tabId: 'home' | 'friends' | 'server') => void;
}

const Header: React.FC<HeaderProps> = React.memo(({ selectedTab, onTabSelect }) => {
  const { t } = useTranslation();
  const { showStatusDropdown, showContextMenu, showNotificationMenu } = useContextMenu();
  const { isIdling, isManualIdling, setIsManualIdling } = useActionScanner();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      name: state.user.data.name,
      status: state.user.data.status,
      currentServerId: state.currentServer.data.serverId,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector(
    (state) => ({
      name: state.currentServer.data.name,
    }),
    shallowEqual,
  );

  const friendApplications = useAppSelector((state) => state.friendApplications.data, shallowEqual);
  const memberInvitations = useAppSelector((state) => state.memberInvitations.data, shallowEqual);
  const systemNotifications = useAppSelector((state) => state.systemNotifications.data, shallowEqual);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const safeFriendApplications = friendApplications ?? [];
  const safeMemberInvitations = memberInvitations ?? [];
  const safeSystemNotifications = systemNotifications ?? [];
  const hasNotification = !!safeFriendApplications.length || !!safeMemberInvitations.length || !!safeSystemNotifications.length;
  const hasFriendApplication = !!safeFriendApplications.length;
  const hasMemberInvitation = !!safeMemberInvitations.length;
  const hasSystemNotification = !!safeSystemNotifications.length;

  const mainTabs = useMemo(
    () => [
      { id: 'home' as const, label: t('home') },
      { id: 'friends' as const, label: t('friends') },
      { id: 'server' as const, label: currentServer.name },
    ],
    [currentServer.name, t],
  );

  const logout = () => {
    ipc.auth.logout();
  };

  const exit = () => {
    ipc.exit();
  };

  const changeLocale = (locale: Types.Locale) => {
    ipc.systemSettings.locale.set(locale);
  };

  const { buildContextMenu: buildHeaderContextMenu } = useHeaderContextMenu({
    user,
    onChangeLocale: changeLocale,
    onLogout: logout,
    onExit: exit,
  });

  // TODO(backlog#7): Make a NotificationMenuBuilder
  const buildNotificationMenuItems = () => [
    {
      id: 'no-unread-notify',
      label: t('no-unread-notify'),
      isShown: !hasNotification,
      className: 'readonly',
    },
    {
      id: 'friend-verification',
      label: t('friend-verification'),
      icon: 'notification',
      isShown: hasFriendApplication,
      contentType: 'image',
      showContentLength: true,
      showContent: true,
      contents: safeFriendApplications.map((fa) => fa.sender.avatarUrl || DEFAULT_USER_AVATAR_URL),
      onClick: () => openFriendVerification(),
    },
    {
      id: 'member-invitation',
      label: t('member-invitation'),
      icon: 'notification',
      isShown: hasMemberInvitation,
      contentType: 'image',
      showContentLength: true,
      showContent: true,
      contents: safeMemberInvitations.map((mi) => mi.server.avatarUrl || DEFAULT_SERVER_AVATAR_URL),
      onClick: () => openMemberInvitation(),
    },
    {
      id: 'system-notify',
      label: t('system-notify'),
      icon: 'notification',
      isShown: hasSystemNotification,
      showContentLength: true,
      showContent: false,
      contents: safeSystemNotifications.map((sn) => sn),
      onClick: () => {},
    },
  ];

  const handleMaximizeButtonClick = () => {
    if (isFullscreen) return;
    ipc.window.maximize();
  };

  const handleUnmaximizeButtonClick = () => {
    if (!isFullscreen) return;
    ipc.window.unmaximize();
  };

  const handleMinimizeButtonClick = () => {
    ipc.window.minimize();
  };

  const handleCloseButtonClick = () => {
    const isCloseToTray = ipc.systemSettings.closeToTray.get();

    if (isCloseToTray) ipc.window.close();
    else ipc.exit();
  };

  const handleStatusDropdownClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();

    showStatusDropdown(x, y, 'right-bottom', (status) => {
      setIsManualIdling(status !== 'online');
      editUserStatus(status);
    });
  };

  const handleMenuClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { right: x, bottom: y } = e.currentTarget.getBoundingClientRect();
    showContextMenu(x + 50, y, 'left-bottom', buildHeaderContextMenu());
  };

  const handleNotificationMenuClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();
    showNotificationMenu(x, y, 'right-bottom', buildNotificationMenuItems());
  };

  const handleNameClick = () => {
    openUserInfo(user.userId);
  };

  const handleTabSelect = (tabId: 'home' | 'friends' | 'server') => {
    onTabSelect(tabId);
  };

  useEffect(() => {
    const next = isIdling ? 'idle' : 'online';

    if (user.status !== next && !isManualIdling) {
      editUserStatus(next);
    }
  }, [isIdling, isManualIdling, user.status]);

  useEffect(() => {
    const unsubscribes = [ipc.window.onMaximize(() => setIsFullscreen(true)), ipc.window.onUnmaximize(() => setIsFullscreen(false))];

    // A window that opens maximized is so before this header listens.
    setIsFullscreen(ipc.window.getIsMaximized());

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, []);

  return (
    <header className="z-10 flex items-center h-[43px] min-h-[43px] pt-[3px] pr-[11px] pl-[2px] text-secondary-color bg-main-color bg-(image:--header-image) bg-no-repeat bg-position-[0_0] bg-cover border-none [-webkit-app-region:drag]">
      {/* Takes the space that the tabs leave, up to its full width. */}
      <div className="flex flex-1 items-center max-w-[285px] pl-[10px]">
        <div className="relative -top-px shrink-0 w-[20px] h-[20px] mr-[5px] bg-[url('/rc_logo_small.png')] bg-no-repeat bg-center" />
        <div
          className="relative -top-[2px] min-w-[30px] max-w-[200px] h-[26px] pr-[2px] pl-[3px] truncate text-[12px] font-bold leading-[26px] text-title-color [text-shadow:0_0_4px_var(--header-text-glow)] [-webkit-app-region:no-drag] cursor-pointer hover:[text-shadow:0_0_4px_var(--header-text-glow-hover)] hover:bg-header-hover hover:rounded-[3px] active:[text-shadow:0_0_4px_var(--header-text-glow-hover)] active:bg-header-active"
          onClick={handleNameClick}
        >
          {user.name}
        </div>
        <div
          className="group/status relative -top-px flex shrink-0 items-center w-[30px] h-[24px] pt-[2px] pl-[5px] -ml-[2px] [-webkit-app-region:no-drag] cursor-pointer hover:bg-header-hover hover:rounded-[3px] active:bg-header-active"
          onClick={handleStatusDropdownClick}
        >
          <div
            className="w-[13px] h-[14px] bg-[url('/user_state.png')] bg-no-repeat bg-position-[0_0] [&[datatype=dnd]]:bg-position-[-13px_0] [&[datatype=idle]]:bg-position-[-26px_0] [&[datatype=gn]]:bg-position-[-39px_0]"
            datatype={user.status}
          />
          <div className="absolute top-[8px] right-0 w-[9px] h-[7px] bg-[url('/state_triangle.png')] bg-no-repeat bg-position-[0_0] group-hover/status:bg-position-[-9px_0] group-active/status:bg-position-[-18px_0]" />
        </div>
      </div>
      <div className="flex self-end min-w-0 mr-auto">
        {mainTabs.map((tab) => (
          <MainTabItem key={tab.id} tab={tab} currentServerId={user.currentServerId} isSelected={selectedTab === tab.id} onTabSelect={handleTabSelect} />
        ))}
      </div>
      <div className="flex shrink-0 gap-[6px] items-center [-webkit-app-region:no-drag]">
        <div className="w-[28px] h-[28px] cursor-pointer bg-[url('/gift.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-28px_0] active:bg-position-[-56px_0]" />
        <div className="w-[28px] h-[28px] cursor-pointer bg-[url('/game.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-28px_0] active:bg-position-[-56px_0]" />
        <div className="group/notice flex items-center justify-center w-[28px] h-[28px] cursor-pointer" onClick={handleNotificationMenuClick}>
          <div className="w-[24px] h-[24px] bg-[url('/icon_notice.png')] bg-no-repeat bg-position-[0_0] group-hover/notice:bg-position-[-24px_0] group-active/notice:bg-position-[-48px_0]">
            <div className={`w-[24px] h-[24px] bg-[url('/icon_notice_overlay.png')] bg-no-repeat ${hasNotification ? 'bg-position-[-24px_0]' : 'bg-position-[0_0]'}`} />
          </div>
        </div>
        <div className="w-[2px] h-[19px] mr-[5px] ml-[6px] bg-[url('/mf_spliter.png')] bg-no-repeat" />
        <div className="w-[20px] h-[20px] cursor-pointer bg-[url('/BtnMenu.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-20px_0] active:bg-position-[-40px_0]" onClick={handleMenuClick} />
      </div>
      <div className="flex shrink-0 gap-[5px] items-center ml-[5px] [-webkit-app-region:no-drag]">
        <div
          className="w-[20px] h-[20px] cursor-pointer bg-[url('/Button_Minsize.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-20px_0] active:bg-position-[-40px_0]"
          onClick={handleMinimizeButtonClick}
        />
        {isFullscreen ? (
          <div
            className="w-[20px] h-[20px] cursor-pointer bg-[url('/Button_Restore.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-20px_0] active:bg-position-[-40px_0]"
            onClick={handleUnmaximizeButtonClick}
          />
        ) : (
          <div
            className="w-[20px] h-[20px] cursor-pointer bg-[url('/Button_Maxsize.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-20px_0] active:bg-position-[-40px_0]"
            onClick={handleMaximizeButtonClick}
          />
        )}
        <div
          className="w-[20px] h-[20px] cursor-pointer bg-[url('/Button_Close.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-20px_0] active:bg-position-[-40px_0]"
          onClick={handleCloseButtonClick}
        />
      </div>
    </header>
  );
});

Header.displayName = 'Header';

export default Header;
