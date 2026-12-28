import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DOMPurify from 'dompurify';

import * as ipc from '@/main/ipc';

import { useImageViewer } from '@/providers/ImageViewer';

import { renderAnnouncementHtml } from '@/shared/announcement-markdown';

import { getDefaultServer } from '@/utils/default';
import { isInviteLink } from '@/utils/invite-link';
import { showFailure } from '@/utils/show-failure';

interface AnnouncementContentProps {
  content: string;
}

// The title of a link or a picture becomes the tooltip of the App.
const showTitlesAsTooltips = (content: HTMLElement): HTMLElement => {
  for (const element of content.querySelectorAll<HTMLElement>('[title]')) {
    element.dataset.tooltip = element.title;
    element.removeAttribute('title');
  }

  return content;
};

// Official announcements only, which are written in Markdown. MarkdownContent shows server and channel announcements, which an editor saved as HTML; both look the same.
const AnnouncementContent: React.FC<AnnouncementContentProps> = React.memo(({ content }) => {
  const { i18n } = useTranslation();
  const { selectImage } = useImageViewer();

  // DOMPurify drops target by default, and external links must open outside the App.
  const html = useMemo(() => {
    const sanitized = DOMPurify.sanitize(renderAnnouncementHtml(content, i18n.language), { ADD_ATTR: ['target'], RETURN_DOM: true });
    return showTitlesAsTooltips(sanitized as HTMLElement).innerHTML;
  }, [content, i18n.language]);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    if (target instanceof HTMLImageElement) {
      selectImage(target.src);
      return;
    }

    const href = target.closest('a')?.getAttribute('href') ?? '';
    if (!isInviteLink(href)) return;
    e.preventDefault();
    const serverDisplayId = new URL(href).searchParams.get('serverDisplayId');
    if (!serverDisplayId) return;

    ipc.api.searchServer({ query: serverDisplayId }).then((result) => {
      if (!result.ok) return showFailure(result.error);
      const server = result.data[0] ?? getDefaultServer();
      ipc.server.select({ serverDisplayId, serverId: server.serverId, sentAt: Date.now() });
    });
  };

  return <div className="markdown-content announcement-content" onClick={handleContentClick} dangerouslySetInnerHTML={{ __html: html }} />;
});

AnnouncementContent.displayName = 'AnnouncementContent';

export default AnnouncementContent;
