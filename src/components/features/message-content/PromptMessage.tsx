import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useContextMenu } from '@/providers/ContextMenu';

import { usePromptMessageContextMenu } from '@/hooks/context-menus/usePromptMessageContextMenu';

import MarkdownContent from '@/components/features/markdown-content';

import { escapeHtml } from '@/utils/tag-converter';
import { getPermissionText } from '@/utils/language';

interface PromptMessageProps {
  messageGroup: Types.PromptMessage & { contents: string[] };
  messageType?: Types.PromptMessage['type'];
}

const PromptMessage: React.FC<PromptMessageProps> = React.memo(({ messageGroup, messageType = 'info' }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const escapedMessageParameter = Object.fromEntries(Object.entries(messageGroup.parameter).map(([key, value]) => [key, escapeHtml(value)]));

  const formattedMessagesContents = useMemo(
    () =>
      messageGroup.contents.map((content) =>
        content
          .split(' ')
          .map((c) =>
            c.startsWith('message:') ? t(c, { ns: 'message', ...{ ...escapedMessageParameter, permissionText: getPermissionText(Number(messageGroup.parameter.userPermissionLevel)) } }) : c,
          )
          .join(' '),
      ),
    [messageGroup.contents, escapedMessageParameter, messageGroup.parameter, t],
  );

  const { buildContextMenu: buildMessageContextMenu } = usePromptMessageContextMenu({ contentMetadata: messageGroup.contentMetadata });

  const handleMessageContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildMessageContextMenu());
  };

  return (
    <div className="prompt-message" onContextMenu={handleMessageContextMenu}>
      <div
        className={`prompt-icon ${{ info: "bg-[url('/channel/NT_NOTIFY.png')]", event: "bg-[url('/channel/NT_NOTIFY.png')]", warn: "bg-[url('/channel/NT_WARNING.png')]", alert: "bg-[url('/channel/NT_ANNOUNCEMENT.png')]" }[messageType]}`}
      />
      {formattedMessagesContents.map((content, index) => (
        <MarkdownContent key={index} markdownText={content} />
      ))}
    </div>
  );
});

PromptMessage.displayName = 'PromptMessage';

export default PromptMessage;
