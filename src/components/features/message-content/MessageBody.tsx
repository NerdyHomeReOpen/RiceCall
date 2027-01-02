import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { ALLOWED_MESSAGE_KEYS } from '@/constants';

import MarkdownContent from '@/components/features/markdown-content';
import MessageAttachments from '@/components/features/message-attachments';

interface MessageBodyProps {
  message: Pick<Types.ChannelMessage | Types.DirectMessage, 'content' | 'attachments'>;
}

const MessageBody: React.FC<MessageBodyProps> = React.memo(({ message }) => {
  const { t } = useTranslation();

  const content = message.content
    .split(' ')
    .map((word) => {
      const key = ALLOWED_MESSAGE_KEYS.find((allowedKey) => allowedKey === word);
      return key ? t(key) : word;
    })
    .join(' ');

  return (
    <>
      {content && <MarkdownContent markdownText={content} />}
      <MessageAttachments attachments={message.attachments} />
    </>
  );
});

MessageBody.displayName = 'MessageBody';

export default MessageBody;
