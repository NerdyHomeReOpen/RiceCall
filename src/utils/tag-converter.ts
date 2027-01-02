import { Permission } from '@/types';

import { EMOJIS } from '@/constants';

import { isWebVersion } from '@/utils/platform';

const EMOJI_REGEX = /(?<![a-zA-Z0-9]):([^:]+):(?![a-zA-Z0-9])/g;
const DISCORD_TIMESTAMP_REGEX = /<time[^>]+data-timestamp=['"]([^'"]+)['"][^>]*><\/time>/g;
const USER_TAG_REGEX = /<tag[^>]+data-tag=(['"])((?:(?!\1).)+?)(?:-(\d+))?(?:-(\w+))?\1[^>]*><\/tag>/g;
const VIDEO_TAG_REGEX = /<(yt|tw|kick)[^>]+data-\1=['"]([^'"]+)['"][^>]*><\/\1>/g;
const EMOJI_BACK_REGEX = /<img[^>]+data-emoji=['"]([^'"]+)['"][^>]*>/g;
const USER_TAG_BACK_REGEX = /<span[^>]+data-name=(['"])((?:(?!\1).)+)\1[^>]*>(?:<span[^>]*?permission-([a-z]+)[^>]*?permission-lv-(\d+)[^>]*><\/span>)?[\s\S]*?<\/span><\/span>/g;
const VIDEO_TAG_BACK_REGEX = /<iframe[^>]+data-(yt|tw|kick)=['"]([^'"]+)['"][^>]*><\/iframe>/g;
const NAME_SYMBOL_REGEX = /["'`*_[\]\\:]/g;
const P_TAG_REGEX = /<p><\/p>/g;
const EMBED_ID_REGEX = /^[\w-]+$/;
const WIDTH_REGEX = /\swidth=['"]([^'"]*)['"]/;
const HEIGHT_REGEX = /\sheight=['"]([^'"]*)['"]/;
export const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';

// Twitch plays only inside the page whose domain parent names. It accepts no app:// page, so the desktop App has no domain to give.
export function getTwitchUrl(channel: string): string {
  const parent = isWebVersion() ? window.location.hostname : 'localhost';
  return `https://player.twitch.tv/?channel=${channel}&autoplay=true&parent=${parent}`;
}

const EMBED_URLS = {
  yt: (videoId: string) => `https://www.youtube.com/embed/${videoId}?autoplay=1`,
  tw: getTwitchUrl,
  kick: (username: string) => `https://player.kick.com/${username}`,
};

export type VideoSite = keyof typeof EMBED_URLS;
export type VideoSize = { width: number; height: number };

// Without a size, a video is as wide as the text allows.
export type Video = { site: VideoSite; id: string; size: VideoSize | null };

const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// Both must be whole numbers. One that is too small or too large becomes the nearest that is allowed.
export function readVideoSize(width: unknown, height: unknown): VideoSize | null {
  if (![width, height].every((value) => /^\d+$/.test(String(value)))) return null;
  return { width: limit(Number(width), 100, 1024), height: limit(Number(height), 60, 768) };
}

function readTagSize(tag: string): VideoSize | null {
  return readVideoSize(tag.match(WIDTH_REGEX)?.[1], tag.match(HEIGHT_REGEX)?.[1]);
}

// Where the text is narrower than the video, the height follows the width.
export function getVideoStyle({ width, height }: VideoSize): string {
  return `width:${width}px;aspect-ratio:${width}/${height}`;
}

export function escapeHtml(value: unknown): string {
  if (typeof value !== 'string') return value as string;
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// A name is text, also where it would end the attribute it is in, or mean something to Markdown or as an emoji. It comes from an attribute, where & is escaped already.
function escapeName(name: string): string {
  return name
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(NAME_SYMBOL_REGEX, (symbol) => `&#${symbol.charCodeAt(0)};`);
}

export function getEmbedUrl(site: VideoSite, id: unknown): string | null {
  return typeof id === 'string' && EMBED_ID_REGEX.test(id) ? EMBED_URLS[site](id) : null;
}

function createEmbed({ site, id, size }: Video): string {
  const url = getEmbedUrl(site, id);
  const sizeAttributes = size ? ` width='${size.width}' height='${size.height}' style='${getVideoStyle(size)}'` : '';
  return url ? `<iframe data-${site}='${id}'${sizeAttributes} class='markdown-embed-video' allow="${EMBED_ALLOW}" src="${url}"></iframe>` : '';
}

export function createVideoTag({ site, id, size }: Video): string {
  const sizeAttributes = size ? ` width='${size.width}' height='${size.height}'` : '';
  return `<${site} data-${site}='${escapeHtml(id)}'${sizeAttributes}></${site}>`;
}

// The first video that is shown, and the tag it was written with.
export function findVideo(raw: string): { video: Video; tag: string; index: number } | null {
  for (const { 0: tag, 1: site, 2: id, index } of raw.matchAll(VIDEO_TAG_REGEX)) {
    if (getEmbedUrl(site as VideoSite, id)) return { video: { site: site as VideoSite, id, size: readTagSize(tag) }, tag, index };
  }

  return null;
}

// Names come first here and in toTags, so nothing in them is taken for one of the others.
export function fromTags(raw: string): string {
  return raw
    .replace(USER_TAG_REGEX, (_, _quote, name, level = String(Permission.Member), gender = 'male') => {
      const safeName = escapeName(name);
      return `<span data-name='${safeName}'><span class='markdown-user-icon permission-${gender} permission-lv-${level}'></span><span class='markdown-user-name'>${safeName}</span></span>`;
    })
    .replace(EMOJI_REGEX, (match, code) => {
      const emoji = EMOJIS.find((e) => e.code === code);
      if (!emoji) return match;
      return `<img data-emoji='${code}' loading='lazy' class='markdown-emoji' alt=':${code}:' src='${emoji.path}'/>`;
    })
    .replace(DISCORD_TIMESTAMP_REGEX, (_, timestamp) => {
      const date = new Date(parseInt(timestamp) * 1000);
      return date.toLocaleString();
    })
    .replace(VIDEO_TAG_REGEX, (tag, site, id) => createEmbed({ site, id, size: readTagSize(tag) }));
}

export function toTags(raw: string): string {
  return raw
    .replace(USER_TAG_BACK_REGEX, (_: string, _quote: string, name: string, gender: string = 'male', level: string = String(Permission.Member)) => {
      return `<tag data-tag='${escapeName(name)}-${level}-${gender}'></tag>`;
    })
    .replace(EMOJI_BACK_REGEX, (_: string, code: string) => {
      return `:${escapeHtml(code)}:`;
    })
    .replace(DISCORD_TIMESTAMP_REGEX, (_, timestamp) => {
      return `<time data-timestamp='${escapeHtml(timestamp)}'></time>`;
    })
    .replace(VIDEO_TAG_BACK_REGEX, (tag, site, id) => createVideoTag({ site, id, size: readTagSize(tag) }))
    .replace(P_TAG_REGEX, '');
}
