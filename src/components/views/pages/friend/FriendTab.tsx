import Image from 'next/image';
import React, { useEffect, useState, useMemo } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { openDirectMessage } from '@/actions';

import { useContextMenu } from '@/providers/ContextMenu';
import { useLoading } from '@/providers/Loading';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useFriendTabContextMenu } from '@/hooks/context-menus/useFriendTabContextMenu';

import BadgeList from '@/components/features/badge-list';
import LevelIcon from '@/components/features/level-icon';

import { getDefaultFriendGroup } from '@/utils/default';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface FriendTabProps {
  friend: Types.MyFriend;
}

const FriendTab: React.FC<FriendTabProps> = React.memo(({ friend }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const { getIsLoading, loadServer } = useLoading();
  const dispatch = useAppDispatch();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      currentServerId: state.user.data.currentServerId,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector((state) => {
    const { serverId, name, specialId, displayId } = state.currentServer.data;
    return { serverId, name, specialId, displayId };
  }, shallowEqual);

  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const isSelected = useAppSelector((state) => state.ui.selectedItemId === `friend-${friend.userId}`, shallowEqual);
  const [friendCurrentServer, setFriendCurrentServer] = useState<Types.Server | null>(null);
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ name: t('my-friends'), order: -1 }), [t]);
  const isOnline = friend.status === 'online';
  const isOffline = friend.status === 'offline';
  const isPending = friend.properties.relationStatus === RelationStatus.Pending;
  const isFriend = friend.properties.relationStatus === RelationStatus.Friend;
  const isAvailable = isFriend && !isOffline && !friend.properties.isBlocked;
  const displayedServer = isPending ? null : friendCurrentServer;
  const isSignatureVisible = !isPending && !displayedServer;
  const hasVip = friend.vip > 0;
  const hasNote = friend.properties.note !== '' && friend.properties.note !== null;
  const isSameServer = user.currentServerId === friendCurrentServer?.serverId;

  const handleServerNameClick = () => {
    if (getIsLoading() || !friendCurrentServer || isSameServer) return;
    loadServer(friendCurrentServer.serverId, friendCurrentServer.specialId || friendCurrentServer.displayId);
  };

  const { buildContextMenu: buildFriendTabContextMenu } = useFriendTabContextMenu({
    user,
    friend,
    friendGroups,
    defaultFriendGroup,
    currentServer,
    canJoinFriendServer: !!displayedServer && !isSameServer,
    onJoinFriendServer: handleServerNameClick,
  });

  const handleTabClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`friend-${friend.userId}`));
  };

  const handleTabDoubleClick = () => {
    openDirectMessage(friend.userId);
  };

  const handleTabContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildFriendTabContextMenu());
  };

  // Main Service leaves currentServerId null unless the friend shares it, so the App does not filter it again.
  useEffect(() => {
    const serverId = friend.currentServerId;

    if (!serverId) {
      setFriendCurrentServer(null);
      return;
    }

    ipc.api.fetchServer({ serverId }).then((result) => {
      if (result.ok && result.data) setFriendCurrentServer(result.data);
    });
  }, [friend.currentServerId]);

  return (
    <div
      className={`friend-item relative flex gap-[10px] items-center justify-start h-[54px] pl-[4px] mr-[2px] ${isSelected ? 'selected' : ''}`}
      onClick={handleTabClick}
      onDoubleClick={handleTabDoubleClick}
      onContextMenu={handleTabContextMenu}
    >
      <div
        className={`friend-avatar ${isAvailable ? '' : 'offline'} after:absolute after:right-px after:bottom-px after:w-[13px] after:h-[13px] after:content-[''] after:bg-[url('/user_state.png')] after:bg-no-repeat after:bg-position-[0_0] [&[datatype='']]:after:bg-none [&[datatype=dnd]]:after:bg-position-[-13px_0] [&[datatype=idle]]:after:bg-position-[-26px_0] [&[datatype=gn]]:after:bg-position-[-39px_0]`}
        datatype={isAvailable && !isOnline ? friend.status : ''}
      >
        <Image src={friend.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="friend_avatar" width={40} height={40} loading="lazy" draggable="false" />
      </div>
      <div className="flex flex-col justify-between h-[40px] overflow-hidden">
        <div className="flex gap-[2px] items-center">
          {hasVip && <div className={`vip-icon vip-${friend.vip}`} />}
          <div className={`truncate font-bold ${hasVip ? 'text-text-vip-name' : 'text-text-friend-name'}`}>
            {friend.properties.note || friend.name} {hasNote ? `(${friend.name})` : ''}
          </div>
          <LevelIcon level={friend.level} xp={friend.xp} requiredXp={friend.requiredXp} showTooltip={false} />
          <BadgeList badges={friend.badges} position="left-bottom" direction="right-bottom" maxDisplay={5} />
        </div>
        {isPending && <div className="max-w-full min-h-[18px] truncate text-text-color-quaternary select-none">{`(${t('pending')})`}</div>}
        {displayedServer && (
          <div className="flex gap-[2px] items-center cursor-pointer" onClick={handleServerNameClick}>
            <div className="w-[16px] h-[18px] content-[''] bg-[url('/mylocation.png')] bg-no-repeat bg-center bg-auto" />
            <div className="min-h-[18px] truncate leading-[18px] text-text-friend-server">{displayedServer.name}</div>
          </div>
        )}
        {isSignatureVisible && <div className="max-w-full min-h-[18px] truncate text-text-color-quaternary select-none">{friend.signature}</div>}
      </div>
    </div>
  );
});

FriendTab.displayName = 'FriendTab';

export default FriendTab;
