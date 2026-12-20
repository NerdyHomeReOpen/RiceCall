import React, { useMemo, useRef } from 'react';
import { shallowEqual } from 'react-redux';

import { Permission, RelationStatus } from '@/types';

import * as Store from '@/store';

import { openDirectMessage } from '@/actions';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useQueueMemberContextMenu } from '@/hooks/context-menus/useQueueMemberContextMenu';

import BadgeList from '@/components/features/badge-list';

import { useContextMenu } from '@/providers/ContextMenu';
import { useWebRTC } from '@/providers/WebRTC';

import { getDefaultQueueMember } from '@/utils/default';

interface QueueMemberTabProps {
  queueMemberId: string;
}

const QueueMemberTab: React.FC<QueueMemberTabProps> = React.memo(({ queueMemberId }) => {
  const { showContextMenu, showUserInfoBlock } = useContextMenu();
  const { unmuteUser, muteUser } = useWebRTC();
  const dispatch = useAppDispatch();
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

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
      lobbyId: state.currentServer.data.lobbyId,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      properties: state.currentChannel.data.properties,
      categoryId: state.currentChannel.data.categoryId,
    }),
    shallowEqual,
  );

  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const queueEntry = useAppSelector((state) => state.queueMembers.data.find((qm) => qm.userId === queueMemberId), shallowEqual);
  const queueLength = useAppSelector((state) => state.queueMembers.data.filter((qm) => qm.position >= 0).length, shallowEqual);
  const isSelected = useAppSelector((state) => state.ui.selectedItemId === `queue-${queueMemberId}`, shallowEqual);
  const isSpeaking = useAppSelector((state) => (queueMemberId === user.userId ? !!state.webrtc.speakingById['user'] : !!state.webrtc.speakingById[queueMemberId]), shallowEqual);
  const isMuted = useAppSelector((state) => !!state.webrtc.mutedById[queueMemberId], shallowEqual);
  const permissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);

  const queueMember = useMemo(() => {
    const onlineMember = onlineMembers.find((om) => om.userId === queueMemberId);
    if (!onlineMember || !queueEntry) return getDefaultQueueMember();
    return { ...queueEntry, ...onlineMember };
  }, [onlineMembers, queueEntry, queueMemberId]);

  const isFriend = useMemo(() => friends.some((f) => f.userId === queueMember.userId && f.properties.relationStatus === RelationStatus.Friend), [friends, queueMember.userId]);
  const isSelf = queueMember.userId === user.userId;
  const hasVip = queueMember.vip > 0;
  const isOnMic = queueMember.position === 0;
  const isControlled = isOnMic && queueMember.isQueueControlled && permissionLevel < Permission.ChannelMod;
  const isMemberSilenced = isMuted || queueMember.properties.isVoiceMuted || (permissionLevel < Permission.ChannelMod && isControlled);

  const getStatusIconPosition = () => {
    if (isMemberSilenced) return 'bg-[position:-12px_0]';
    if (isSpeaking) return 'bg-[position:-24px_0]';
    return 'bg-[position:-36px_0]';
  };

  const getNameClass = () => {
    if (hasVip) return 'text-text-vip-name';
    if (queueMember.properties.nickname) return 'text-text-nickname';
    return 'text-text-color-quaternary';
  };

  const { buildContextMenu: buildTabContextMenu } = useQueueMemberContextMenu({
    user,
    currentServer,
    currentChannel,
    queueMember,
    queueLength,
    isMuted,
    isFriend,
    onMuteUser: muteUser,
    onUnmuteUser: unmuteUser,
  });

  const handleTabClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`queue-${queueMember.userId}`));
  };

  const handleTabDoubleClick = () => {
    if (isSelf) return;
    openDirectMessage(queueMember.userId);
  };

  const handleTabContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildTabContextMenu());
  };

  const handleTabMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    const { right: x, top: y } = e.currentTarget.getBoundingClientRect();
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);

    hoverTimerRef.current = setTimeout(() => {
      showUserInfoBlock(x, y, 'right-bottom', queueMember);
    }, 200);
  };

  const handleTabMouseLeave = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
  };

  return (
    <div
      className={`user-info-card-container relative flex gap-[2px] items-center h-[25px] py-[2px] pr-[20px] mr-[5px] text-shadow-[0_1px_var(--text-shadow-light)] pl-[10px] ${isSelected ? 'bg-selected' : 'hover:bg-hover'}`}
      onClick={handleTabClick}
      onDoubleClick={handleTabDoubleClick}
      onMouseEnter={handleTabMouseEnter}
      onMouseLeave={handleTabMouseLeave}
      onContextMenu={handleTabContextMenu}
    >
      <div className={`left-0 min-w-[12px] min-h-[12px] bg-[url('/channel/audioState.svg')] bg-no-repeat bg-auto ${getStatusIconPosition()}`} />
      <div className={`permission-${queueMember.gender} permission-lv-${queueMember.properties.effectivePermissionLevel}`} />
      <div className="text-text-color-quaternary">{queueMember.position + 1}.</div>
      {hasVip && <div className={`vip-icon vip-${queueMember.vip}`} />}
      <div className={`truncate ${getNameClass()}`}>{queueMember.properties.nickname || queueMember.name}</div>
      <BadgeList badges={queueMember.badges} position="left-bottom" direction="right-bottom" maxDisplay={5} />
      {isOnMic && (
        <div className="flex items-center px-[3px] ml-auto text-text-color-quaternary bg-notification-toaster-background border border-notification-toaster-border rounded-[3px]">
          {queueMember.leftTime}s
        </div>
      )}
    </div>
  );
});

QueueMemberTab.displayName = 'QueueMemberTab';

export default QueueMemberTab;
