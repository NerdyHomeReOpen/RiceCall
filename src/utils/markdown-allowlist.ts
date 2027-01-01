import type { AllowElement, Options } from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';

import { TEXT_SIZES } from '@/constants';

import { EMBED_ALLOW, getEmbedUrl, getVideoStyle, readVideoSize } from '@/utils/tag-converter';

type MarkdownElement = Parameters<AllowElement>[0];
type MarkdownNode = MarkdownElement['children'][number];
type PropertyValue = MarkdownElement['properties'][string];
type MarkdownRoot = { children: { type: string }[] };

export const VIDEO_TAGS = ['yt', 'tw', 'kick'];

// What a message or announcement may contain before Markdown runs.
const ALLOWED_TAGS = [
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
  's',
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

const ALLOWED_ATTR = ['src', 'alt', 'class', 'href', 'width', 'height', 'loading', 'type', 'style', 'customlink', 'start'];
const ALLOWED_DATA = ['data-yt', 'data-tw', 'data-kick', 'data-tag', 'data-timestamp', 'data-image'];

// Without ADD_URI_SAFE_ATTR, DOMPurify takes the data for an address, and drops a name such as `a:b`.
export const SANITIZE_OPTIONS = {
  ALLOWED_TAGS,
  ALLOWED_ATTR: [...ALLOWED_ATTR, ...ALLOWED_DATA],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ADD_URI_SAFE_ATTR: ALLOWED_DATA,
};

// What is shown in the end: the same, plus what Markdown and fromTags add. The tree spells attributes as properties.
const SHOWN_ELEMENTS = new Set([...ALLOWED_TAGS, 'h4', 'h5', 'h6', 'iframe']);

const SHOWN_PROPERTIES = new Set(['src', 'alt', 'className', 'href', 'loading', 'type', 'style', 'customlink', 'title', 'dataName', 'dataEmoji', 'dataImage']);
const PICTURE_PROPERTIES = new Set([...SHOWN_PROPERTIES, 'width']);
const NUMBERED_LIST_PROPERTIES = new Set([...SHOWN_PROPERTIES, 'start']);
const EMBED_PROPERTIES = new Set(['dataYt', 'dataTw', 'dataKick', 'className', 'allow', 'src', 'width', 'height', 'style']);

const PROPERTIES_BY_TAG = new Map([
  ['iframe', EMBED_PROPERTIES],
  ['img', PICTURE_PROPERTIES],
  ['ol', NUMBERED_LIST_PROPERTIES],
]);

// The classes that fromTags writes, and the ones for the colours of code, such as `hljs-title class_ inherited__`.
const CLASS_REGEX = /^(?:markdown-(?:user-icon|user-name|emoji|embed-video)|permission-(?:male|female|lv-\d+)|hljs(?:-[\w-]+)?|language-.+|[a-z]+_+)$/;

const COLOR_REGEX = /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|[a-z]+|(?:rgba?|hsla?|(?:ok)?(?:lab|lch))\((?:[\d\s.,%/+-]|e-|deg|none)+\))$/i;
const FONT_NAME = `(?:"[^"]+"|'[^']+'|[\\p{L}\\d_-]+(?: +[\\p{L}\\d_-]+)*)`;
const FONT_REGEX = new RegExp(`^${FONT_NAME}(?:\\s*,\\s*${FONT_NAME})*$`, 'u');
const ALIGN_REGEX = /^(?:left|center|right|justify)$/i;
const MIN_TEXT_SIZE = Math.min(...TEXT_SIZES);
const MAX_TEXT_SIZE = Math.max(...TEXT_SIZES);
const SIZE_REGEX = /^(\d+(?:\.\d+)?|\.\d+)(px|pt|rem)$/;

// A rem is the font size that globals.css gives to <html>.
const PIXELS: Record<string, number> = { px: 1, pt: 4 / 3, rem: 12 };

// Pasted text brings the units and names of the program it comes from. A name stays, since its size depends on the font.
function limitTextSize(value: string): string | null {
  if (/^(?:(?:xx?-)?small|medium|(?:x-)?large)$/.test(value)) return value;
  if (/^xxx?-large$/.test(value)) return `${MAX_TEXT_SIZE}px`;
  const [, size, unit] = value.match(SIZE_REGEX) ?? [];
  return unit ? `${Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, Number(size) * PIXELS[unit]))}px` : null;
}

// The styles that an editor writes. Each function gives the value to show, or null.
const STYLES = new Map<string, (value: string) => string | null>([
  ['color', (value) => (COLOR_REGEX.test(value) ? value : null)],
  ['font-family', (value) => (FONT_REGEX.test(value) ? value : null)],
  ['font-size', (value) => limitTextSize(value.toLowerCase())],
  ['text-align', (value) => (ALIGN_REGEX.test(value) ? value : null)],
]);

function limitStyle(style: string): string {
  return style
    .split(';')
    .flatMap((rule) => {
      const [, name = '', value = ''] = rule.match(/^\s*([a-z-]+)\s*:(.*)$/is) ?? [];
      const shown = STYLES.get(name.toLowerCase())?.(value.trim());
      return shown ? [`${name.toLowerCase()}:${shown}`] : [];
    })
    .join(';');
}

function isEmbed({ properties }: MarkdownElement): boolean {
  const url = getEmbedUrl('yt', properties.dataYt) ?? getEmbedUrl('tw', properties.dataTw) ?? getEmbedUrl('kick', properties.dataKick);
  const size = readVideoSize(properties.width, properties.height);
  const isAllowGiven = properties.allow === undefined || properties.allow === EMBED_ALLOW;
  return url !== null && isAllowGiven && properties.src === url && properties.style === (size ? getVideoStyle(size) : undefined);
}

function isShown(node: MarkdownNode): boolean {
  if (node.type !== 'element') return true;
  return SHOWN_ELEMENTS.has(node.tagName) && (node.tagName !== 'iframe' || isEmbed(node));
}

// Gives the value to show, or null if nothing is left of it. The style of a video has been checked by isEmbed.
function limitValue(tagName: string, name: string, value: PropertyValue): PropertyValue {
  if (name === 'className') {
    const classes = [value].flat().filter((className) => CLASS_REGEX.test(String(className)));
    return classes.length > 0 ? (classes as string[]) : null;
  }

  if (name === 'start') return Number.isInteger(value) ? value : null;
  return name === 'style' && tagName !== 'iframe' ? limitStyle(String(value)) || null : value;
}

function limitProperties({ tagName, properties }: MarkdownElement): MarkdownElement['properties'] {
  const names = PROPERTIES_BY_TAG.get(tagName) ?? SHOWN_PROPERTIES;

  return Object.fromEntries(
    Object.entries(properties)
      .filter(([name]) => names.has(name))
      .map(([name, value]) => [name === 'title' ? 'dataTooltip' : name, limitValue(tagName, name, value)])
      .filter(([, value]) => value !== null),
  );
}

// A title becomes the tooltip of the App. A text cannot ask for that tooltip in another way.
function limitChildren(parent: { children: MarkdownNode[] }): void {
  parent.children = parent.children.filter(isShown);

  for (const node of parent.children) {
    if (node.type !== 'element') continue;
    node.properties = limitProperties(node);
    limitChildren(node);
  }
}

function rehypeAllowlist() {
  return (tree: MarkdownRoot): void => limitChildren(tree as { children: MarkdownNode[] });
}

// The allowlist comes last, so it covers everything the steps before it add.
export const REHYPE_PLUGINS: Options['rehypePlugins'] = [rehypeRaw, rehypeHighlight, rehypeAllowlist];
