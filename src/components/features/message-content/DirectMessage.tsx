import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { openUserInfo } from '@/actions';

import { getFormatTimestamp } from '@/utils/language';

import MessageBody from './MessageBody';

interface DirectMessageProps {
  messageGroup: Types.DirectMessage & { messages: Pick<Types.DirectMessage, 'content' | 'attachments'>[] };
}

const DirectMessage: React.FC<DirectMessageProps> = React.memo(({ messageGroup }) => {
  // getFormatTimestamp does not draw this again in another language by itself.
  useTranslation();

  const hasVip = messageGroup.sender.vip > 0;
  const formattedTimestamp = getFormatTimestamp(messageGroup.sentAt);

  const handleUsernameClick = () => {
    openUserInfo(messageGroup.sender.userId);
  };

  return (
    <div className="flex flex-col gap-[3px] items-start justify-start min-w-0">
      <div className="flex flex-row gap-[3px] items-center max-w-full overflow-hidden">
        <div
          className={`overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer select-text hover:underline ${hasVip ? 'text-text-vip-name hover:text-text-vip-name-hover' : 'text-text-username'}`}
          onClick={handleUsernameClick}
        >
          {messageGroup.sender.name}
        </div>
        <div className="min-w-fit ml-[5px] text-text-color-quinary select-text">{formattedTimestamp}</div>
      </div>
      {messageGroup.messages.map((message, index) => (
        <MessageBody key={index} message={message} />
      ))}
    </div>
  );
});

DirectMessage.displayName = 'DirectMessage';

export default DirectMessage;
