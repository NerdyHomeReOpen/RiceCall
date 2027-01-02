import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as Store from '@/store';

import { connectChannel, moveAllMembersToChannel } from '@/actions';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useChannelContextMenu } from '@/hooks/context-menus/useChannelContextMenu';

import { useContextMenu } from '@/providers/ContextMenu';
import { useLocateMeContext } from '@/providers/LocateMe';

import ChannelTab from './ChannelTab';
import UserTab from './UserTab';

interface CategoryTabProps {
  category: Types.MyChannel;
  initialViewMode: Types.ChannelViewMode;
}

const ICON_POSITIONS: Record<string, [string, string]> = {
  member: ['bg-[position:0_-14px]', 'bg-[position:-14px_-14px]'],
  private: ['bg-[position:-28px_0]', 'bg-[position:-28px_-14px]'],
  readonly: ['bg-[position:-42px_0]', 'bg-[position:-42px_-14px]'],
  lobby: ['bg-[position:-56px_0]', 'bg-[position:-56px_-14px]'],
};

const DEFAULT_ICON_POSITIONS: [string, string] = ['bg-[position:0_0]', 'bg-[position:-14px_0]'];

const CategoryTab: React.FC<CategoryTabProps> = React.memo(({ category, initialViewMode }) => {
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

  const channels = useAppSelector((state) => state.channels.data, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const isSelected = useAppSelector((state) => state.ui.selectedItemId === `category-${category.channelId}`, shallowEqual);
  const [viewMode, setViewMode] = useState<Types.ChannelViewMode>(initialViewMode);
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, category.properties.channelPermissionLevel);
  const categoryChannels = channels.filter((c) => c.type === 'channel').filter((c) => c.categoryId === category.channelId);
  const categoryMembers = onlineMembers.filter((om) => om.currentChannelId === category.channelId);
  const movableServerMemberIds = onlineMembers.filter((om) => om.userId !== user.userId && om.properties.effectivePermissionLevel <= effectivePermissionLevel).map((om) => om.userId);
  const movableCategoryMemberIds = categoryMembers.filter((cm) => cm.userId !== user.userId && cm.properties.effectivePermissionLevel <= effectivePermissionLevel).map((cm) => cm.userId);
  const sortedCategoryChannels = [...categoryChannels].sort((a, b) => a.order - b.order);
  const sortedCategoryMembers = [...categoryMembers].sort((a, b) => b.properties.lastJoinChannelAt - a.properties.lastJoinChannelAt);
  const isInChannel = currentChannel.channelId === category.channelId;
  const isInCategory = isInChannel || categoryChannels.some((c) => c.channelId === currentChannel.channelId);
  const isExpanded = viewMode !== 'collapsed';
  const isMeHidden = isExpanded ? viewMode === 'channels' && isInChannel : isInCategory;
  const isReceptionLobby = currentServer.receptionLobbyId === category.channelId;
  const isMemberChannel = category.visibility === 'member';
  const isPrivateChannel = category.visibility === 'private';
  const isReadonlyChannel = category.visibility === 'readonly';
  const isFull = category.userLimit > 0 && category.userLimit <= categoryMembers.length;
  const isDraggable = effectivePermissionLevel >= Permission.ChannelMod && movableCategoryMemberIds.length > 0;
  const isPasswordNeeded = effectivePermissionLevel < Permission.ChannelMod && isPrivateChannel;
  const canJoin = !isInChannel && !isReadonlyChannel && !(isMemberChannel && effectivePermissionLevel < Permission.Member) && (!isFull || effectivePermissionLevel >= Permission.ChannelMod);

  const { buildContextMenu } = useChannelContextMenu({
    user,
    currentServer,
    currentChannel,
    channel: category,
    category,
    movableChannelMemberIds: movableCategoryMemberIds,
    movableServerMemberIds,
    canJoin,
    isPasswordNeeded,
  });

  const handleTabClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`category-${category.channelId}`));
  };

  const handleTabDoubleClick = () => {
    if (isInChannel || isReadonlyChannel) return;
    connectChannel(currentServer.serverId, category, isPasswordNeeded);
  };

  const handleTabDragStart = (e: React.DragEvent) => {
    if (!isDraggable) return;
    e.dataTransfer.clearData();
    e.dataTransfer.setData('moveUserEvent/userIds', JSON.stringify(movableCategoryMemberIds));
    e.dataTransfer.setData('moveUserEvent/currentChannelId', category.channelId);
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
    if (currentChannelId === category.channelId || isReadonlyChannel) return;
    moveAllMembersToChannel(userIds, currentServer.serverId, category.channelId);
    e.dataTransfer.clearData();
  };

  const handleTabContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  const handleTabExpandedClick = () => {
    setViewMode(isExpanded ? 'collapsed' : 'users');
  };

  useEffect(() => {
    if (pendingItem?.channelIdsToOpen.includes(category.channelId)) setViewMode('users');
  }, [pendingItem, category.channelId]);

  return (
    <>
      <div
        id={`category-${category.channelId}`}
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
          className={`inline-block min-w-[14px] min-h-[14px] cursor-pointer bg-[url('/channel/channelIcon.png')] bg-no-repeat bg-auto ${(ICON_POSITIONS[category.visibility] ?? DEFAULT_ICON_POSITIONS)[isExpanded ? 1 : 0]}`}
          onClick={handleTabExpandedClick}
        />
        <div className={`truncate ${isReceptionLobby ? 'text-text-warning' : 'text-text-color-secondary'}`}>{category.name}</div>
        {!isReadonlyChannel && <div className="ml-[2px] text-text-muted">{`(${categoryMembers.length}${category.userLimit > 0 ? `/${category.userLimit}` : ''})`}</div>}
        {isMeHidden && <div className="absolute right-[2px] w-[16px] h-[16px] cursor-pointer bg-[url('/mylocation.png')] bg-no-repeat" />}
      </div>
      <div style={viewMode === 'users' ? {} : { display: 'none' }}>
        {sortedCategoryMembers.map((member) => (
          <UserTab key={member.userId} member={member} channel={category} isPasswordNeeded={isPasswordNeeded} />
        ))}
      </div>
      <div className="flex flex-col [--channel-indent:15px]" style={isExpanded ? {} : { display: 'none' }}>
        {sortedCategoryChannels.map((channel) => (
          <ChannelTab key={channel.channelId} channel={channel} initialViewMode={initialViewMode} />
        ))}
      </div>
    </>
  );
});

CategoryTab.displayName = 'CategoryTab';

export default CategoryTab;
