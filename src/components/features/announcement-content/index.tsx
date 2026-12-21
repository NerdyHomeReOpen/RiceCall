import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DOMPurify from 'dompurify';

import * as ipc from '@/main/ipc';

import { useApiRequest } from '@/hooks/useApiRequest';

import { useImageViewer } from '@/providers/ImageViewer';

import { renderAnnouncementHtml } from '@/shared/announcement-markdown';

import { getDefaultServer } from '@/utils/default';

import { INVITE_LINK_REGEX } from '@/constants';

interface AnnouncementContentProps {
  content: string;
}

// Official announcements only; server and channel announcements are editor HTML and use MarkdownContent.
const AnnouncementContent: React.FC<AnnouncementContentProps> = React.memo(({ content }) => {
  const { i18n } = useTranslation();
  const { request } = useApiRequest();
  const { selectImage } = useImageViewer();

  // DOMPurify drops target by default, and external links must open outside the App.
  const html = useMemo(() => DOMPurify.sanitize(renderAnnouncementHtml(content, i18n.language), { ADD_ATTR: ['target'] }), [content, i18n.language]);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    if (target instanceof HTMLImageElement) {
      selectImage(target.src);
      return;
    }

    const href = target.closest('a')?.getAttribute('href') ?? '';
    if (!INVITE_LINK_REGEX.test(href)) return;
    e.preventDefault();
    const serverDisplayId = new URL(href).searchParams.get('serverDisplayId');
    if (!serverDisplayId) return;

    request(() => ipc.api.searchServer({ query: serverDisplayId })).then((servers) => {
      const server = servers?.[0] ?? getDefaultServer();
      ipc.server.select({ serverDisplayId, serverId: server.serverId, sentAt: Date.now() });
    });
  };

  return <div className="markdown-content announcement-content" onClick={handleContentClick} dangerouslySetInnerHTML={{ __html: html }} />;
});

AnnouncementContent.displayName = 'AnnouncementContent';

export default AnnouncementContent;
