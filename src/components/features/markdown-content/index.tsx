/* eslint-disable @next/next/no-img-element -- Markdown HTML uses arbitrary remote or blob image URLs that next/image cannot optimize */
import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import DOMPurify from 'dompurify';

import { useImageViewer } from '@/providers/ImageViewer';

import ActionLink from '@/components/features/action-link';

import { separateCodeBlocks } from '@/utils/code-block';
import { isInviteLink } from '@/utils/invite-link';
import { REHYPE_PLUGINS, SANITIZE_OPTIONS, VIDEO_TAGS } from '@/utils/markdown-allowlist';
import { unescapeSymbols } from '@/utils/markdown-text';
import { fromTags } from '@/utils/tag-converter';

import 'highlight.js/styles/github.css';

interface MarkdownContentProps {
  markdownText: string;
  isSelectable?: boolean;
  imageSize?: 'small' | 'medium' | 'big';
  hasVideos?: boolean;
}

// The tag has the name in an attribute, where a backslash is only a backslash.
// DOMPurify drops an attribute whose text looks like the end of a comment or an element, so the escapes in a name are escaped once more until it is done.
const protectUser = (user: string): string => unescapeSymbols(user).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const restoreUsers = (html: string): string => html.replace(/(?<=<tag data-tag=")[^"]*/g, (user) => user.replace(/&amp;/g, '&'));

const MarkdownContent: React.FC<MarkdownContentProps> = React.memo(({ markdownText, isSelectable = true, imageSize = 'small', hasVideos = true }) => {
  const { selectImage } = useImageViewer();

  const components: Components = {
    div: ({ ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props} />,
    span: ({ ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span {...props} />,
    h1: ({ ...props }: React.HTMLAttributes<HTMLHeadingElement>) => <h1 {...props} />,
    h2: ({ ...props }: React.HTMLAttributes<HTMLHeadingElement>) => <h2 {...props} />,
    h3: ({ ...props }: React.HTMLAttributes<HTMLHeadingElement>) => <h3 {...props} />,
    p: ({ ...props }: React.HTMLAttributes<HTMLParagraphElement>) => <p {...props} />,
    ul: ({ ...props }: React.HTMLAttributes<HTMLUListElement>) => <ul {...props} />,
    ol: ({ ...props }: React.HTMLAttributes<HTMLOListElement>) => <ol {...props} />,
    li: ({ ...props }: React.HTMLAttributes<HTMLLIElement>) => <li {...props} />,
    blockquote: ({ ...props }: React.BlockquoteHTMLAttributes<HTMLQuoteElement>) => <blockquote {...props} />,
    a: ({ ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
      if (!props.href) return <a {...props} target="_blank" rel="noreferrer" />;
      if (!isInviteLink(props.href)) return <a {...props} target="_blank" rel="noreferrer" />;
      return <ActionLink href={props.href} />;
    },
    table: ({ ...props }: React.TableHTMLAttributes<HTMLTableElement>) => <table {...props} />,
    th: ({ ...props }: React.ThHTMLAttributes<HTMLTableHeaderCellElement>) => <th {...props} />,
    td: ({ ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) => <td {...props} />,
    hr: ({ ...props }: React.HTMLAttributes<HTMLHRElement>) => <hr {...props} />,
    img: ({ alt, src, ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => (
      <img
        loading="lazy"
        alt={alt}
        src={src}
        {...props}
        onClick={() => {
          if (typeof src !== 'string') return;
          selectImage(src);
        }}
      />
    ),
    code: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => <code {...props}>{children}</code>,
    pre: ({ ...props }: React.HTMLAttributes<HTMLPreElement>) => <pre {...props} />,
  };

  const parsed = markdownText.replace(/<@([^>]+-[^>]+-[^>]+)>/g, (_, user: string) => `<tag data-tag="${protectUser(user)}"></tag>`).replace(/<t:(\d+):(.*?)>/g, '<time data-timestamp="$1"></time>');
  const sanitized = useMemo(() => DOMPurify.sanitize(parsed, { ...SANITIZE_OPTIONS, FORBID_TAGS: hasVideos ? [] : VIDEO_TAGS }), [parsed, hasVideos]);
  const converted = useMemo(() => separateCodeBlocks(fromTags(restoreUsers(sanitized))), [sanitized]);

  return (
    <div className={`markdown-content image-size-${imageSize}`} style={{ userSelect: isSelectable ? 'text' : 'none' }}>
      <ReactMarkdown remarkPlugins={[]} rehypePlugins={REHYPE_PLUGINS} components={components} skipHtml={false} unwrapDisallowed={false}>
        {converted}
      </ReactMarkdown>
    </div>
  );
});

MarkdownContent.displayName = 'MarkdownContent';

export default MarkdownContent;
