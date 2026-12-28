import type { AllowElement, Options } from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';

import { getEmbedUrl, getVideoStyle, readVideoSize } from '@/utils/tag-converter';

type MarkdownElement = Parameters<AllowElement>[0];
type MarkdownNode = MarkdownElement['children'][number];
type MarkdownRoot = { children: { type: string }[] };

export const VIDEO_TAGS = ['yt', 'tw', 'kick'];

// What a message or announcement may contain before Markdown runs.
export const ALLOWED_TAGS = [
  'span',
  'img',
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'u',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'strong',
  'em',
  'code',
  'pre',
  ...VIDEO_TAGS,
  'tag',
  'time',
];

export const ALLOWED_ATTR = [
  'id',
  'src',
  'alt',
  'class',
  'href',
  'controls',
  'width',
  'height',
  'allowfullscreen',
  'loading',
  'type',
  'style',
  'data-yt',
  'data-tw',
  'data-kick',
  'data-tag',
  'data-timestamp',
  'customlink',
];

// What is shown in the end: the same, plus what Markdown and fromTags add. The tree spells attributes as properties.
const SHOWN_ELEMENTS = new Set([...ALLOWED_TAGS, 'h4', 'h5', 'h6', 'iframe']);

const SHOWN_PROPERTIES = new Set(['id', 'src', 'alt', 'className', 'href', 'controls', 'width', 'height', 'allowFullScreen', 'loading', 'type', 'style', 'customlink', 'title', 'start']);
const EMBED_PROPERTIES = new Set(['dataYt', 'dataTw', 'dataKick', 'className', 'allow', 'src', 'width', 'height', 'style']);
const DATA_PROPERTY_REGEX = /^(data|aria)[A-Z]/;

function isEmbed({ properties }: MarkdownElement): boolean {
  const url = getEmbedUrl('yt', properties.dataYt) ?? getEmbedUrl('tw', properties.dataTw) ?? getEmbedUrl('kick', properties.dataKick);
  const size = readVideoSize(properties.width, properties.height);
  return url !== null && properties.src === url && properties.style === (size ? getVideoStyle(size) : undefined);
}

function isShown(node: MarkdownNode): boolean {
  if (node.type !== 'element') return true;
  return SHOWN_ELEMENTS.has(node.tagName) && (node.tagName !== 'iframe' || isEmbed(node));
}

// A title becomes the tooltip of the App. A text cannot ask for that tooltip in another way.
function limitChildren(parent: { children: MarkdownNode[] }): void {
  parent.children = parent.children.filter(isShown);

  for (const node of parent.children) {
    if (node.type !== 'element') continue;
    const isAllowed = (name: string) => (node.tagName === 'iframe' ? EMBED_PROPERTIES.has(name) : SHOWN_PROPERTIES.has(name) || DATA_PROPERTY_REGEX.test(name));
    const allowed = Object.entries(node.properties).filter(([name]) => name !== 'dataTooltip' && isAllowed(name));
    node.properties = Object.fromEntries(allowed.map(([name, value]) => [name === 'title' ? 'dataTooltip' : name, value]));
    limitChildren(node);
  }
}

function rehypeAllowlist() {
  return (tree: MarkdownRoot): void => limitChildren(tree as { children: MarkdownNode[] });
}

// The allowlist comes last, so it covers everything the steps before it add.
export const REHYPE_PLUGINS: Options['rehypePlugins'] = [rehypeRaw, rehypeHighlight, rehypeAllowlist];
