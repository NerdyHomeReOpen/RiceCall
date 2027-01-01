import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useContextMenu } from '@/providers/ContextMenu';

import { usePromptMessageContextMenu } from '@/hooks/context-menus/usePromptMessageContextMenu';

import MarkdownContent from '@/components/features/markdown-content';

import { getPermissionText } from '@/utils/language';
import { escapeParameter } from '@/utils/markdown-text';

interface PromptMessageProps {
  message: Types.PromptMessage;
}

const PromptMessage: React.FC<PromptMessageProps> = React.memo(({ message }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();

  const content = message.content
    .split(' ')
    .map((word) =>
      word.startsWith('message:') ? t(word, { ns: 'message', ...escapeParameter(message.parameter), permissionText: getPermissionText(Number(message.parameter.userPermissionLevel)) }) : word,
    )
    .join(' ');

  const { buildContextMenu: buildMessageContextMenu } = usePromptMessageContextMenu({ contentMetadata: message.contentMetadata });

  const handleMessageContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildMessageContextMenu());
  };

  return (
    <div className="prompt-message" onContextMenu={handleMessageContextMenu}>
      <div
        className={`prompt-icon ${{ info: "bg-[url('/channel/NT_NOTIFY.png')]", event: "bg-[url('/channel/NT_NOTIFY.png')]", warn: "bg-[url('/channel/NT_WARNING.png')]", alert: "bg-[url('/channel/NT_ANNOUNCEMENT.png')]" }[message.type]}`}
      />
      <MarkdownContent markdownText={content} />
    </div>
  );
});

PromptMessage.displayName = 'PromptMessage';

export default PromptMessage;
