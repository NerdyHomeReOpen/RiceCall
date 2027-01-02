import React, { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { Permission, QueuePosition } from '@/types';
import type { ChannelViewMode, MyChannel, OnlineMember } from '@/types';

import * as Store from '@/store';

import { openInviteFriend, openServerSetting } from '@/actions';

import { useContextMenu } from '@/providers/ContextMenu';
import { useLocateMeContext } from '@/providers/LocateMe';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useChannelListContextMenu } from '@/hooks/context-menus/useChannelListContextMenu';
import { useServerSettingContextMenu } from '@/hooks/context-menus/useServerSettingContextMenu';

import { getChannelDisplayName } from '@/utils/language';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

import ChannelSearch, { type SearchScope } from './ChannelSearch';
import ChannelTab from './ChannelTab';
import CategoryTab from './CategoryTab';
import QueueMemberTab from './QueueMemberTab';

const CONNECT_STATUS_POSITIONS: Record<number, string> = {
  1: 'bg-[position:-20px_0]',
  2: 'bg-[position:-40px_0]',
  3: 'bg-[position:-60px_0]',
  4: 'bg-[position:-80px_0]',
};

const VIEW_MODES = {
  users: {
    next: 'collapsed',
    label: 'view-all-channel-users',
    icon: "before:w-[12px] before:h-[14px] before:bg-[url('/channel/icon_mode_channel_user.png')] hover:before:bg-position-[-12px_0]",
  },
  collapsed: {
    next: 'channels',
    label: 'collapse-channels',
    icon: "before:w-[12px] before:h-[14px] before:bg-[url('/channel/icon_mode_channel_firstlevel.png')] hover:before:bg-position-[-12px_0]",
  },
  channels: {
    next: 'users',
    label: 'view-all-channels',
    icon: "before:w-[16px] before:h-[16px] before:bg-[url('/channel/icon_mode_channel_allonly.png')] hover:before:bg-position-[-32px_0]",
  },
} as const satisfies Record<ChannelViewMode, { next: ChannelViewMode; label: string; icon: string }>;

const ServerPageSidebar: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const { locate, locateMe } = useLocateMeContext();
  const dispatch = useAppDispatch();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector(
    (state) => ({
      serverId: state.currentServer.data.serverId,
      properties: state.currentServer.data.properties,
      receptionLobbyId: state.currentServer.data.receptionLobbyId,
      avatarUrl: state.currentServer.data.avatarUrl,
      name: state.currentServer.data.name,
      specialId: state.currentServer.data.specialId,
      displayId: state.currentServer.data.displayId,
      isVerified: state.currentServer.data.isVerified,
      receiveApply: state.currentServer.data.receiveApply,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector((state) => state.currentChannel.data, shallowEqual);
  const memberApplicationsCount = useAppSelector((state) => state.memberApplications.data.length, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const channels = useAppSelector((state) => state.channels.data, shallowEqual);
  const queueMemberIds = useAppSelector((state) => state.queueMembers.data.filter((q) => q.position !== QueuePosition.Direct).map((q) => q.userId), shallowEqual);
  const latency = useAppSelector((state) => state.socket.latency, shallowEqual);
  const rtcLatency = useAppSelector((state) => state.webrtc.latency, shallowEqual);
  const queueListRef = useRef<HTMLDivElement>(null);
  const isResizingQueueListRef = useRef<boolean>(false);
  const [selectedTabId, setSelectedTabId] = useState<'all' | 'current'>('all');
  const [viewMode, setViewMode] = useState<ChannelViewMode>('users');
  const nextViewMode = VIEW_MODES[viewMode].next;
  const [searchScope, setSearchScope] = useState<SearchScope | null>(null);
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel);

  const movableServerMemberIds = useMemo(
    () => onlineMembers.filter((om) => om.userId !== user.userId && om.properties.effectivePermissionLevel <= effectivePermissionLevel).map((om) => om.userId),
    [onlineMembers, user.userId, effectivePermissionLevel],
  );

  const sortedChannels = useMemo(() => [...channels].filter((c) => !c.categoryId).sort((a, b) => a.order - b.order), [channels]);
  const currentChannelMembersCount = onlineMembers.filter((om) => om.currentChannelId === currentChannel.channelId).length;
  const isAllTab = selectedTabId === 'all';
  const isCurrentTab = selectedTabId === 'current';
  const isCurrentChannelQueueMode = currentChannel.voiceMode === 'queue';
  const connectStatus = 4 - Math.floor(Number(Math.max(latency, rtcLatency)) / 50);
  const latencyText = `${t('latency', { 0: latency || '-' })}\n${t('audio-latency', { 0: rtcLatency || '-' })}`;
  const hasNewMemberApplications = effectivePermissionLevel >= Permission.ServerAdmin && memberApplicationsCount > 0;

  const handleLocateMe = () => {
    locateMe();
    dispatch(Store.setSelectedItemId(`user-${user.userId}`));
  };

  const { buildContextMenu: buildServerSettingContextMenu } = useServerSettingContextMenu({
    user,
    currentServer,
    onViewAdmins: () => setSearchScope('admins'),
    onLocateMe: handleLocateMe,
  });

  const { buildContextMenu: buildChannelListContextMenu } = useChannelListContextMenu({
    user,
    currentServer,
    currentChannel,
    movableServerMemberIds,
  });

  const handleQueueListHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingQueueListRef.current = true;
  };

  const handleQueueListHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingQueueListRef.current || !queueListRef.current) return;
    queueListRef.current.style.maxHeight = `${e.clientY - queueListRef.current.offsetTop}px`;
  };

  const handleInviteFriendClick = () => {
    openInviteFriend(user.userId, currentServer.serverId);
  };

  const handleServerSettingClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();
    showContextMenu(x, y, 'right-bottom', buildServerSettingContextMenu());
  };

  const handleServerAvatarClick = () => {
    openServerSetting(user.userId, currentServer.serverId);
  };

  const handleChannelListContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildChannelListContextMenu());
  };

  const handleCurrentChannelTabClick = () => {
    setSelectedTabId('current');
  };

  const handleAllChannelTabClick = () => {
    setSelectedTabId('all');
  };

  const handleViewModeClick = () => {
    setViewMode(nextViewMode);
  };

  const handleSearchClick = () => {
    setSearchScope('everyone');
  };

  const handleSearchClose = useCallback(() => {
    setSearchScope(null);
  }, []);

  const showInAllChannels = useCallback(
    (itemId: string, channelIdsToOpen: (string | null)[]) => {
      setSelectedTabId('all');
      dispatch(Store.setSelectedItemId(itemId));
      locate({ itemId, channelIdsToOpen });
    },
    [dispatch, locate],
  );

  const handleMemberSelect = useCallback(
    (member: OnlineMember) => {
      const channel = channels.find((c) => c.channelId === member.currentChannelId);
      if (channel) showInAllChannels(`user-${member.userId}`, [channel.channelId, channel.categoryId]);
    },
    [channels, showInAllChannels],
  );

  const handleChannelSelect = useCallback((channel: MyChannel) => showInAllChannels(`${channel.type}-${channel.channelId}`, [channel.categoryId]), [showInAllChannels]);

  useEffect(() => {
    setViewMode('users');
    setSearchScope(null);
  }, [currentServer.serverId]);

  useEffect(() => {
    const onPointerUp = () => {
      isResizingQueueListRef.current = false;
    };

    document.addEventListener('pointerup', onPointerUp);
    return () => document.removeEventListener('pointerup', onPointerUp);
  }, []);

  useEffect(() => {
    if (isCurrentTab) return;
    locateMe();
  }, [isCurrentTab, locateMe]);

  const renderChannelListItem = (item: MyChannel) => {
    if (item.type === 'category') return <CategoryTab key={item.channelId} category={item} initialViewMode={viewMode} />;
    return <ChannelTab key={item.channelId} channel={item} initialViewMode={viewMode} />;
  };

  return (
    <>
      <div className="flex shrink-0 gap-[5px] h-[70px] pt-[12px] pr-[5px] pl-[9px] bg-server-card">
        <div
          className="relative shrink-0 w-[48px] h-[50px] p-px pb-[3px] cursor-pointer before:absolute before:inset-0 before:z-1 before:content-[''] before:bg-[url('/channel/server_logo_border.png')] before:bg-no-repeat"
          onClick={handleServerAvatarClick}
        >
          <Image src={currentServer.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={46} height={46} loading="lazy" draggable="false" />
        </div>
        <div className="flex flex-1 flex-col min-w-0 h-[45px] mt-[4px]">
          <div className="flex shrink-0 gap-[3px] items-center min-h-[22px]">
            {!!currentServer.isVerified && (
              <div className="shrink-0 w-[12px] h-[12px] bg-[url('/icon_verify.png')] bg-no-repeat" aria-label={t('official-verified-server')} data-tooltip={t('official-verified-server')} />
            )}
            <div className="line-clamp-2 text-[12px] leading-[14px] text-text-color-quaternary wrap-anywhere">{currentServer.name}</div>
          </div>
          <div className="flex flex-1 items-center text-[12px] leading-[14px] text-text-channel-user text-shadow-[0_1px_0_var(--text-shadow-light)]">
            <div className="shrink-0 w-[12px] h-[12px] mr-[2px] bg-[url('/channel/ID.png')] bg-no-repeat" />
            <div className="mr-[15px]">{currentServer.specialId || currentServer.displayId}</div>
            <div className="shrink-0 w-[12px] h-[12px] mr-[2px] bg-[url('/channel/member.png')] bg-no-repeat" />
            <div>{onlineMembers.length}</div>
            {/* The buttons keep their place when the name takes two lines. */}
            <div className="flex items-center self-start -mt-[5px] ml-auto">
              <div
                className="w-[24px] h-[24px] cursor-pointer before:block before:w-[20px] before:h-[16px] before:mx-[2px] before:my-[4px] before:content-[''] before:bg-[url('/channel/icon_invite_friend.png')] hover:before:bg-position-[-20px_0] active:before:bg-position-[-40px_0]"
                onClick={handleInviteFriendClick}
              />
              <div className="w-[2px] h-[20px] mr-[3px] ml-[4px] bg-[url('/channel/icon_v_split.png')] bg-no-repeat" />
              <div
                className="relative w-[28px] h-[24px] cursor-pointer before:block before:w-[24px] before:h-[16px] before:mx-[2px] before:my-[4px] before:content-[''] before:bg-[url('/channel/icon_group_option.png')] hover:before:bg-position-[-24px_0] active:before:bg-position-[-48px_0]"
                onClick={handleServerSettingClick}
              >
                {hasNewMemberApplications && <div className="absolute top-[2px] left-[15px] w-[7px] h-[7px] bg-[url('/ctrl/callout_icon.png')] bg-no-repeat" />}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="shrink-0 h-[2px] bg-server-card-edge border-t border-t-server-card-border" />
      <div className="flex shrink-0 gap-[2px] items-center h-[35px] pt-[3px] pr-[5px] pl-[9px]">
        <div
          className={`shrink-0 w-[20px] h-[20px] bg-[url('/channel/NetworkStatus.png')] bg-no-repeat ${CONNECT_STATUS_POSITIONS[connectStatus] ?? 'bg-[position:0_0]'}`}
          aria-label={latencyText}
          data-tooltip={latencyText}
        />
        <div className="truncate text-[15px] text-text-color-quinary">{getChannelDisplayName(currentChannel, t)}</div>
      </div>
      {isCurrentChannelQueueMode && (
        <>
          <div className="shrink-0 h-[22px] pl-[10px] text-[12px] leading-[22px] text-text-color-senary text-shadow-[0_1px_0_var(--text-shadow-light)]">{t('mic-order')}</div>
          <div ref={queueListRef} className="flex flex-1 flex-col min-w-0 min-h-[101px] max-h-[101px] overflow-y-auto">
            <div className="flex flex-col">
              {queueMemberIds.map((queueMemberId) => (
                <QueueMemberTab key={queueMemberId} queueMemberId={queueMemberId} />
              ))}
            </div>
          </div>
          <div
            className="relative z-1 shrink-0 h-[8px] mr-[10px] -mt-[5px] cursor-ns-resize bg-[url('/channel/chn_tree_split.png')] bg-no-repeat bg-[position:50%_0]"
            onPointerDown={handleQueueListHandleDown}
            onPointerMove={handleQueueListHandleMove}
          />
        </>
      )}
      <div className="shrink-0 h-[22px] pl-[10px] text-[12px] leading-[22px] text-text-color-senary text-shadow-[0_1px_0_var(--text-shadow-light)]">
        {isCurrentTab ? `${t('users')} (${currentChannelMembersCount})` : t('all-channel')}
      </div>
      <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-y-auto" onContextMenu={handleChannelListContextMenu}>
        {/* Each mode begins the list anew, without what was opened and closed before, and the tab of the current channel has a list of its own. */}
        <div key={isCurrentTab ? 'current' : viewMode} className="flex flex-col">
          {isCurrentTab ? <ChannelTab key={currentChannel.channelId} channel={currentChannel} initialViewMode="users" /> : sortedChannels.map(renderChannelListItem)}
        </div>
      </div>
      {/* Long names take the space between the tabs and around the icons first. */}
      <div className="flex shrink-0 h-[34px] mt-[3px] [border-image:url('/channel/tab_chn_bg.png')_2_0_0_fill_/_2px_0_0]">
        <div className="flex flex-1 justify-end">
          <div
            className={`channel-tab before:w-[18px] before:h-[18px] before:mr-[-1px] before:ml-[-3px] before:content-[''] before:bg-[url('/channel/rdb_cur_channel.png')] ${isCurrentTab ? 'selected before:bg-position-[0_-18px] hover:before:bg-position-[-18px_-18px]' : 'before:bg-position-[0_0] hover:before:bg-position-[-18px_0]'}`}
            onClick={handleCurrentChannelTabClick}
          >
            {t('current-channel')}
          </div>
        </div>
        <div className="w-[15px]" />
        <div className="flex flex-1">
          <div
            className={`channel-tab before:w-[18px] before:h-[18px] before:mr-[-1px] before:ml-[-3px] before:content-[''] before:bg-[url('/channel/rdb_all_channel.png')] ${isAllTab ? 'selected before:bg-position-[0_-18px] hover:before:bg-position-[-18px_-18px]' : 'before:bg-position-[0_0] hover:before:bg-position-[-18px_0]'}`}
            onClick={handleAllChannelTabClick}
          >
            {t('all-channel')}
          </div>
          <button
            type="button"
            className={`flex flex-[1_0_17px] items-center justify-center max-w-[22px] h-[22px] mt-[7px] bg-transparent cursor-pointer before:content-[''] ${VIEW_MODES[viewMode].icon}`}
            aria-label={t(VIEW_MODES[nextViewMode].label)}
            data-tooltip={t(VIEW_MODES[nextViewMode].label)}
            onClick={handleViewModeClick}
          />
          <button
            type="button"
            className="flex flex-[1_0_16px] items-center justify-center max-w-[22px] h-[22px] mt-[6px] mr-[6px] ml-auto bg-transparent cursor-pointer before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/icon_search.png')] before:bg-position-[0_0] hover:before:bg-position-[-16px_0]"
            aria-label={t('search')}
            data-tooltip={t('search')}
            onClick={handleSearchClick}
          />
        </div>
      </div>
      {searchScope && <ChannelSearch scope={searchScope} onScopeChange={setSearchScope} onMemberSelect={handleMemberSelect} onChannelSelect={handleChannelSelect} onClose={handleSearchClose} />}
    </>
  );
});

ServerPageSidebar.displayName = 'ServerPageSidebar';

export default ServerPageSidebar;
