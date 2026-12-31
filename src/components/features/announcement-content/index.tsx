import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import DOMPurify from 'dompurify';

import { selectServerByDisplayId } from '@/actions';

import { useImageViewer } from '@/providers/ImageViewer';

import { renderAnnouncementHtml } from '@/shared/announcement-markdown';

import { Env } from '@/utils/env';
import { isInviteLink } from '@/utils/invite-link';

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

    // A path of the website, which has no target. The page of the App would go there itself.
    if (/^[/#]/.test(href)) {
      e.preventDefault();
      window.open(new URL(href, Env.get().WEBSITE_PUBLIC_URL).href, '_blank');
      return;
    }

    if (!isInviteLink(href)) return;
    e.preventDefault();
    const serverDisplayId = new URL(href).searchParams.get('serverDisplayId');
    if (serverDisplayId) void selectServerByDisplayId(serverDisplayId);
  };

  return <div className="markdown-content announcement-content" onClick={handleContentClick} dangerouslySetInnerHTML={{ __html: html }} />;
});

AnnouncementContent.displayName = 'AnnouncementContent';

export default AnnouncementContent;
