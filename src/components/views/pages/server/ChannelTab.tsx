import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as Store from '@/store';

import { connectChannel, moveAllMembersToChannel } from '@/actions';

import { useContextMenu } from '@/providers/ContextMenu';
import { useLocateMeContext } from '@/providers/LocateMe';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useChannelContextMenu } from '@/hooks/context-menus/useChannelContextMenu';

import { getChannelDisplayName } from '@/utils/language';

import UserTab from './UserTab';

interface ChannelTabProps {
  channel: Types.MyChannel;
  initialViewMode: Types.ChannelViewMode;
}

const ICON_POSITIONS: Record<string, [string, string]> = {
  member: ['bg-[position:0_-14px]', 'bg-[position:-14px_-14px]'],
  private: ['bg-[position:-28px_0]', 'bg-[position:-28px_-14px]'],
  readonly: ['bg-[position:-42px_0]', 'bg-[position:-42px_-14px]'],
  lobby: ['bg-[position:-56px_0]', 'bg-[position:-56px_-14px]'],
};

const DEFAULT_ICON_POSITIONS: [string, string] = ['bg-[position:0_0]', 'bg-[position:-14px_0]'];

const ChannelTab: React.FC<ChannelTabProps> = React.memo(({ channel, initialViewMode }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const { pendingItem } = useLocateMeContext();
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
      lobbyId: state.currentServer.data.lobbyId,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      properties: state.currentChannel.data.properties,
    }),
    shallowEqual,
  );

  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const isSelected = useAppSelector((state) => state.ui.selectedItemId === `channel-${channel.channelId}`, shallowEqual);
  const [isExpanded, setIsExpanded] = useState(initialViewMode === 'users');
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, channel.properties.channelPermissionLevel);
  const channelMembers = onlineMembers.filter((om) => om.currentChannelId === channel.channelId);
  const movableServerMemberIds = onlineMembers.filter((om) => om.userId !== user.userId && om.properties.effectivePermissionLevel <= effectivePermissionLevel).map((om) => om.userId);
  const movableChannelMemberIds = channelMembers.filter((cm) => cm.userId !== user.userId && cm.properties.effectivePermissionLevel <= effectivePermissionLevel).map((cm) => cm.userId);
  const sortedChannelMembers = [...channelMembers].sort((a, b) => b.properties.lastJoinChannelAt - a.properties.lastJoinChannelAt);
  const isInChannel = currentChannel.channelId === channel.channelId;
  const isLobby = currentServer.lobbyId === channel.channelId;
  const isReceptionLobby = currentServer.receptionLobbyId === channel.channelId;
  const isMemberChannel = channel.visibility === 'member';
  const isPrivateChannel = channel.visibility === 'private';
  const isReadonlyChannel = channel.visibility === 'readonly';
  const isFull = channel.userLimit > 0 && channel.userLimit <= channelMembers.length;
  const isDraggable = effectivePermissionLevel >= Permission.ChannelMod && movableChannelMemberIds.length > 0;
  const isPasswordNeeded = effectivePermissionLevel < Permission.ChannelMod && isPrivateChannel;
  const canJoin = !isInChannel && !isReadonlyChannel && !(isMemberChannel && effectivePermissionLevel < Permission.Member) && (!isFull || effectivePermissionLevel >= Permission.ChannelMod);

  const { buildContextMenu } = useChannelContextMenu({
    user,
    currentServer,
    currentChannel,
    channel,
    movableChannelMemberIds,
    movableServerMemberIds,
    canJoin,
    isPasswordNeeded,
  });

  const handleTabClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`channel-${channel.channelId}`));
  };

  const handleTabDoubleClick = () => {
    if (isInChannel || isReadonlyChannel) return;
    connectChannel(currentServer.serverId, channel, isPasswordNeeded);
  };

  const handleTabDragStart = (e: React.DragEvent) => {
    if (!isDraggable) return;
    e.dataTransfer.clearData();
    e.dataTransfer.setData('moveUserEvent/userIds', JSON.stringify(movableChannelMemberIds));
    e.dataTransfer.setData('moveUserEvent/currentChannelId', channel.channelId);
  };

  const handleTabDragOver = (e: React.DragEvent) => {
    if (effectivePermissionLevel >= Permission.ChannelMod && !isReadonlyChannel) e.preventDefault();
    else e.dataTransfer.dropEffect = 'none';
  };

  const handleTabDrop = (e: React.DragEvent) => {
    if (isReadonlyChannel) return;
    e.stopPropagation();
    const rawUserIds = e.dataTransfer.getData('moveUserEvent/userIds');
    const currentChannelId = e.dataTransfer.getData('moveUserEvent/currentChannelId');
    if (!rawUserIds || !currentChannelId) return;
    let userIds: string[];

    try {
      const parsed: unknown = JSON.parse(rawUserIds);
      if (!Array.isArray(parsed)) return;
      userIds = parsed.filter((id): id is string => typeof id === 'string');
    } catch {
      return;
    }

    if (userIds.length === 0) return;
    if (currentChannelId === channel.channelId || isReadonlyChannel) return;
    moveAllMembersToChannel(userIds, currentServer.serverId, channel.channelId);
    e.dataTransfer.clearData();
  };

  const handleTabContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  const handleTabExpandedClick = () => {
    setIsExpanded(!isExpanded);
  };

  useEffect(() => {
    if (pendingItem?.channelIdsToOpen.includes(channel.channelId)) setIsExpanded(true);
  }, [pendingItem, channel.channelId]);

  return (
    <>
      <div
        id={`channel-${channel.channelId}`}
        className={`channel-item ${isSelected ? 'selected' : ''}`}
        onClick={handleTabClick}
        onDoubleClick={handleTabDoubleClick}
        draggable={isDraggable}
        onDragStart={handleTabDragStart}
        onDragOver={handleTabDragOver}
        onDrop={handleTabDrop}
        onContextMenu={handleTabContextMenu}
      >
        <div
          className={`inline-block min-w-[14px] min-h-[14px] cursor-pointer bg-[url('/channel/channelIcon.png')] bg-no-repeat bg-auto ${(ICON_POSITIONS[isLobby ? 'lobby' : channel.visibility] ?? DEFAULT_ICON_POSITIONS)[isExpanded ? 1 : 0]}`}
          onClick={handleTabExpandedClick}
        />
        <div className={`truncate ${isReceptionLobby ? 'text-text-warning' : 'text-text-color-secondary'}`}>{getChannelDisplayName(channel, t)}</div>
        {!isReadonlyChannel && <div className="ml-[2px] text-text-muted">{`(${channelMembers.length}${channel.userLimit > 0 ? `/${channel.userLimit}` : ''})`}</div>}
        {isInChannel && !isExpanded && <div className="absolute right-[2px] w-[16px] h-[16px] cursor-pointer bg-[url('/mylocation.png')] bg-no-repeat" />}
      </div>
      <div style={isExpanded ? {} : { display: 'none' }}>
        {sortedChannelMembers.map((member) => (
          <UserTab key={member.userId} member={member} channel={channel} isPasswordNeeded={isPasswordNeeded} />
        ))}
      </div>
    </>
  );
});

ChannelTab.displayName = 'ChannelTab';

export default ChannelTab;
