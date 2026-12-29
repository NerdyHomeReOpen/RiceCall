import React, { useMemo } from 'react';

import type * as Types from '@/types';

import ChannelMessage from './ChannelMessage';
import DirectMessage from './DirectMessage';
import PromptMessage from './PromptMessage';

type MessageGroup = (Types.ChannelMessage | Types.DirectMessage | Types.PromptMessage) & { contents: string[] };

interface MessageContentProps {
  messages: (Types.ChannelMessage | Types.DirectMessage | Types.PromptMessage)[];
  isChannelLog?: boolean;
}

const MessageContent: React.FC<MessageContentProps> = React.memo(({ messages, isChannelLog = false }) => {
  const messageGroups = useMemo(() => {
    const sortedMessages = [...messages].sort((a, b) => a.sentAt - b.sentAt);

    return sortedMessages.reduce<MessageGroup[]>((groups, message) => {
      const lastGroup = groups[groups.length - 1];
      const isNearTime = lastGroup && message.sentAt - lastGroup.sentAt <= 5 * 60 * 1000;
      const isSameType = lastGroup && message.type === lastGroup.type;
      const isPromptMessage = message.type === 'info' || message.type === 'warn' || message.type === 'event' || message.type === 'alert';
      const isSameSender = lastGroup && 'sender' in message && 'sender' in lastGroup && message.sender.userId === lastGroup.sender.userId;

      if (isSameSender && isNearTime && isSameType && !isPromptMessage) {
        lastGroup.contents.push(message.content);
      } else {
        groups.push({ ...message, contents: [message.content] });
      }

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
            return <PromptMessage key={index} messageGroup={messageGroup} messageType={messageGroup.type} />;
          default:
            return null;
        }
      })}
    </div>
  );
});

MessageContent.displayName = 'MessageContent';

export default MessageContent;
