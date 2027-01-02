import React, { useMemo } from 'react';

import type * as Types from '@/types';

import ChannelMessage from './ChannelMessage';
import DirectMessage from './DirectMessage';
import PromptMessage from './PromptMessage';

type SentMessage = Types.ChannelMessage | Types.DirectMessage;
type MessageGroup = Types.PromptMessage | (SentMessage & { messages: SentMessage[] });

interface MessageContentProps {
  messages: (SentMessage | Types.PromptMessage)[];
  isChannelLog?: boolean;
}

const MessageContent: React.FC<MessageContentProps> = React.memo(({ messages, isChannelLog = false }) => {
  const messageGroups = useMemo(() => {
    const sortedMessages = [...messages].sort((a, b) => a.sentAt - b.sentAt);

    return sortedMessages.reduce<MessageGroup[]>((groups, message) => {
      if (message.type !== 'general' && message.type !== 'dm') {
        groups.push(message);
        return groups;
      }

      const lastGroup = groups.at(-1);
      const isSameSender = lastGroup?.type === message.type && lastGroup.sender.userId === message.sender.userId;
      const isNearTime = !!lastGroup && message.sentAt - lastGroup.sentAt <= 5 * 60 * 1000;

      if (isSameSender && isNearTime) lastGroup.messages.push(message);
      else groups.push({ ...message, messages: [message] });

      return groups;
    }, []);
  }, [messages]);

  return (
    <div className={`relative flex flex-1 flex-col min-w-0 max-w-full ${isChannelLog ? 'channel-log' : 'gap-[5px]'}`}>
      {messageGroups.map((messageGroup, index) => {
        switch (messageGroup.type) {
          case 'general':
            return <ChannelMessage key={index} messageGroup={messageGroup} />;
          case 'dm':
            return <DirectMessage key={index} messageGroup={messageGroup} />;
          case 'info':
          case 'warn':
          case 'event':
          case 'alert':
            return <PromptMessage key={index} message={messageGroup} />;
          default:
            return null;
        }
      })}
    </div>
  );
});

MessageContent.displayName = 'MessageContent';

export default MessageContent;
