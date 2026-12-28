import React, { useMemo } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { openUserInfo } from '@/actions';

import { ALLOWED_MESSAGE_KEYS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector } from '@/hooks/useStore';
import { useMessageContextMenu } from '@/hooks/context-menus/useMessageContextMenu';

import MarkdownContent from '@/components/features/markdown-content';

import { getFormatTimestamp } from '@/utils/language';

interface ChannelMessageProps {
  messageGroup: Types.ChannelMessage & { contents: string[] };
}

const ChannelMessage: React.FC<ChannelMessageProps> = React.memo(({ messageGroup }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();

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
      lobbyId: state.currentServer.data.lobbyId,
      properties: state.currentServer.data.properties,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      categoryId: state.currentChannel.data.categoryId,
      properties: state.currentChannel.data.properties,
    }),
    shallowEqual,
  );

  const sender = messageGroup.sender;
  const senderOnlineMember = useAppSelector((state) => state.onlineMembers.data.find((onlineMember) => onlineMember.userId === sender.userId), shallowEqual);
  const hasVip = sender.vip > 0;
  const hasPermissionIcon = sender.properties.effectivePermissionLevel >= Permission.ChannelMod;
  const formattedTimestamp = getFormatTimestamp(messageGroup.sentAt);

  const formattedMessageContents = useMemo(
    () =>
      messageGroup.contents.map((content) =>
        content
          .split(' ')
          .map((c) => (ALLOWED_MESSAGE_KEYS.includes(c) ? t(c) : c))
          .join(' '),
      ),
    [messageGroup.contents, t],
  );

  const { buildContextMenu: buildMessageContextMenu } = useMessageContextMenu({
    user,
    currentServer,
    currentChannel,
    sender,
    onlineMember: senderOnlineMember,
  });

  const handleMessageContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildMessageContextMenu());
  };

  const handleUsernameClick = () => {
    openUserInfo(sender.userId);
  };

  return (
    <div className="flex flex-col items-start min-w-0">
      <div className={`flex items-end max-w-full pl-[13px] overflow-hidden ${hasPermissionIcon || hasVip ? 'min-h-[20px]' : ''}`} onContextMenu={handleMessageContextMenu}>
        {hasPermissionIcon && <div className={`self-start mt-px permission-${sender.gender} permission-lv-${sender.properties.effectivePermissionLevel}`} />}
        {hasVip && <div className={`self-start mt-[2px] mr-[5px] vip-icon vip-${sender.vip}`} />}
        <div
          className={`overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer select-text hover:underline ${hasVip ? 'text-text-vip-name hover:text-text-vip-name-hover' : 'text-text-message-name'}`}
          onClick={handleUsernameClick}
        >
          {sender.properties.nickname || sender.name}
        </div>
        <div className="min-w-fit ml-[5px] text-text-message-time select-text">{formattedTimestamp}</div>
      </div>
      <div className="flex flex-col gap-[3px] items-start max-w-full pl-[30px]">
        {formattedMessageContents.map((content, index) => (
          <MarkdownContent key={index} markdownText={content} />
        ))}
      </div>
    </div>
  );
});

ChannelMessage.displayName = 'ChannelMessage';

export default ChannelMessage;
