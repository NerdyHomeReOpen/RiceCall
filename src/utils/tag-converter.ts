import { Permission } from '@/types';

import { EMOJIS } from '@/constants';

const EMOJI_REGEX = /(?<![a-zA-Z0-9]):([^:]+):(?![a-zA-Z0-9])/g;
const DISCORD_TIMESTAMP_REGEX = /<time[^>]+data-timestamp=['"]([^'"]+)['"][^>]*><\/time>/g;
const USER_TAG_REGEX = /<tag[^>]+data-tag=['"](.+?)(-(\d+))?(-(\w+))?['"][^>]*><\/tag>/g;
const YT_REGEX = /<yt[^>]+data-yt=['"]([^'"]+)['"][^>]*><\/yt>/g;
const TWITCH_REGEX = /<tw[^>]+data-tw=['"]([^'"]+)['"][^>]*><\/tw>/g;
const KICK_REGEX = /<kick[^>]+data-kick=['"]([^'"]+)['"][^>]*><\/kick>/g;
const EMOJI_BACK_REGEX = /<img[^>]+data-emoji=['"]([^'"]+)['"][^>]*>/g;
const USER_TAG_BACK_REGEX = /<span[^>]+data-name=['"]([^'"]+)['"][^>]*>(?:<span[^>]*?permission-([a-z]+)[^>]*?permission-lv-(\d+)[^>]*><\/span>)?[\s\S]*?<\/span><\/span>/g;
const YT_BACK_REGEX = /<iframe[^>]+data-yt=['"]([^'"]+)['"][^>]*><\/iframe>/g;
const TWITCH_BACK_REGEX = /<iframe[^>]+data-tw=['"]([^'"]+)['"][^>]*><\/iframe>/g;
const KICK_BACK_REGEX = /<iframe[^>]+data-kick=['"]([^'"]+)['"][^>]*><\/iframe>/g;
const P_TAG_REGEX = /<p><\/p>/g;

export function escapeHtml(value: unknown): string {
  if (typeof value !== 'string') return value as string;

  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/(^|\n)&gt;\s/g, '$1> ');
}

export function fromTags(raw: string): string {
  return raw
    .replace(EMOJI_REGEX, (match, code) => {
      const emoji = EMOJIS.find((e) => e.code === code);
      if (!emoji) return match;
      return `<img data-emoji='${code}' loading='lazy' class='markdown-emoji' alt=':${code}:' src='${emoji.path}'/>`;
    })
    .replace(DISCORD_TIMESTAMP_REGEX, (_, timestamp) => {
      const date = new Date(parseInt(timestamp) * 1000);
      return date.toLocaleString();
    })
    .replace(USER_TAG_REGEX, (_, name, _level, level = String(Permission.Member), _gender, gender = 'male') => {
      return `<span data-name='${name}'><span class='markdown-user-icon permission-${gender} permission-lv-${level}'></span><span class='markdown-user-name'>${name}</span></span>`;
    })
    .replace(YT_REGEX, (_, videoId) => {
      return `<iframe data-yt='${videoId}' class='markdown-embed-video' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" src="https://www.youtube.com/embed/${videoId}?autoplay=1"></iframe>`;
    })
    .replace(TWITCH_REGEX, (_, channel) => {
      return `<iframe data-tw='${channel}' class='markdown-embed-video' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" src="https://player.twitch.tv/?channel=${channel}&autoplay=true&parent=localhost"></iframe>`;
    })
    .replace(KICK_REGEX, (_, username) => {
      return `<iframe data-kick='${username}' class='markdown-embed-video' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" src="https://player.kick.com/${username}"></iframe>`;
    });
}

export function toTags(raw: string): string {
  return raw
    .replace(EMOJI_BACK_REGEX, (_: string, code: string) => {
      return `:${escapeHtml(code)}:`;
    })
    .replace(DISCORD_TIMESTAMP_REGEX, (_, timestamp) => {
      return `<time data-timestamp='${escapeHtml(timestamp)}'></time>`;
    })
    .replace(USER_TAG_BACK_REGEX, (_: string, name: string, gender: string = 'male', level: string = String(Permission.Member)) => {
      return `<tag data-tag='${escapeHtml(name)}-${escapeHtml(level)}-${escapeHtml(gender)}'></tag>`;
    })
    .replace(YT_BACK_REGEX, (_: string, videoId: string) => {
      return `<yt data-yt='${escapeHtml(videoId)}'></yt>`;
    })
    .replace(TWITCH_BACK_REGEX, (_: string, channel: string) => {
      return `<tw data-tw='${escapeHtml(channel)}'></tw>`;
    })
    .replace(KICK_BACK_REGEX, (_: string, username: string) => {
      return `<kick data-kick='${escapeHtml(username)}'></kick>`;
    })
    .replace(P_TAG_REGEX, '');
}
