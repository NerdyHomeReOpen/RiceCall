// Copied from RiceCallBlueprint/shared/announcement-markdown.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Official announcements (the announcements table), see docs/shared/announcements.md. Admin Panel, Website and App render them only through this file, so all three show the same result.

import { Marked, Renderer, Tokenizer, type Token, type Tokens, type TokenizerAndRendererExtension } from 'marked';

type TimestampToken = { type: 'announcementTimestamp'; raw: string; epochSeconds: number; style: string };

const BANNER_LINE = /^!\[banner\]\([^)]*\)[ \t]*(?:\r?\n)*/;
const TIMESTAMP = /^<t:(\d+)(?::([tTdDfFR]))?>/;
const DEFAULT_TIMESTAMP_STYLE = 'f';
const FULL_WIDTH_MARK = /[，。、；：！？…（）「」『』《》〈〉【】]/;
const SITE_PATH_BASE = 'https://site.invalid';
const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

function isWebUrl(href: string): boolean {
  try {
    const { protocol } = new URL(href);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

// Browsers read /\evil.com as //evil.com, so a path is resolved against the site instead of checked by its prefix.
function isSitePath(href: string): boolean {
  if (href.startsWith('#')) return true;
  if (!href.startsWith('/')) return false;

  try {
    return new URL(href, SITE_PATH_BASE).origin === SITE_PATH_BASE;
  } catch {
    return false;
  }
}

function formatRelative(date: Date, locale: string): string {
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);
  const sign = Math.sign(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (abs < 60) return rtf.format(diffSeconds, 'second');
  if (abs < 3600) return rtf.format(sign * Math.round(abs / 60), 'minute');
  if (abs < 86400) return rtf.format(sign * Math.round(abs / 3600), 'hour');
  if (abs < 2592000) return rtf.format(sign * Math.round(abs / 86400), 'day');
  if (abs < 31536000) return rtf.format(sign * Math.round(abs / 2592000), 'month');
  return rtf.format(sign * Math.round(abs / 31536000), 'year');
}

const timestampExtension = (locale: string): TokenizerAndRendererExtension => ({
  name: 'announcementTimestamp',
  level: 'inline',
  start(src) {
    const index = src.indexOf('<t:');
    return index >= 0 ? index : undefined;
  },
  tokenizer(src): TimestampToken | undefined {
    const match = TIMESTAMP.exec(src);
    if (!match) return undefined;
    const epochSeconds = Number(match[1]);
    const isValidTime = Number.isFinite(new Date(epochSeconds * 1000).getTime());
    if (!isValidTime) return undefined;
    return { type: 'announcementTimestamp', raw: match[0], epochSeconds, style: match[2] ?? DEFAULT_TIMESTAMP_STYLE };
  },
  renderer(token) {
    const { epochSeconds, style } = token as unknown as TimestampToken;
    return `<time datetime="${new Date(epochSeconds * 1000).toISOString()}">${escapeHtml(formatAnnouncementTimestamp(epochSeconds, style, locale))}</time>`;
  },
});

function createMarked(locale: string): Marked {
  return new Marked({
    gfm: true,
    breaks: true,
    extensions: [timestampExtension(locale)],
    tokenizer: {
      // GFM ends a bare URL only at a space or a half-width mark, but Chinese text goes on without a space.
      url(src) {
        const end = src.search(FULL_WIDTH_MARK);
        return end === -1 ? false : Tokenizer.prototype.url.call(this, src.slice(0, end));
      },
    },
    renderer: {
      // Raw HTML is shown as text, so an author sees it in the Admin Panel preview instead of it vanishing elsewhere.
      html({ text }) {
        return escapeHtml(text);
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        if (isSitePath(href)) return `<a href="${escapeHtml(href)}"${titleAttribute}>${text}</a>`;
        if (!isWebUrl(href)) return text;
        return `<a href="${escapeHtml(href)}"${titleAttribute} target="_blank" rel="noopener noreferrer">${text}</a>`;
      },
      image({ href, title, text }) {
        if (!isWebUrl(href)) return escapeHtml(text);
        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttribute} loading="lazy">`;
      },
      // A table cannot scroll by itself, so the wrapper scrolls when the columns do not fit while the table still fills the width.
      table(token) {
        return `<div class="announcement-table">${Renderer.prototype.table.call(this, token)}</div>\n`;
      },
    },
  });
}

// Block tokens are joined with a space and inline tokens without one, so `**a**、**b**` reads `a、b`.
function collectText(tokens: Token[], locale: string, separator = ' '): string {
  return tokens
    .map((token) => {
      if (token.type === 'announcementTimestamp') {
        const { epochSeconds, style } = token as unknown as TimestampToken;
        return formatAnnouncementTimestamp(epochSeconds, style, locale);
      }

      if (token.type === 'image' || token.type === 'space' || token.type === 'hr' || token.type === 'br') return ' ';
      if (token.type === 'list') return (token as Tokens.List).items.map((item) => collectText(item.tokens, locale)).join(' ');

      if (token.type === 'table') {
        const table = token as Tokens.Table;
        return [table.header, ...table.rows].map((row) => row.map((cell) => collectText(cell.tokens, locale, '')).join(' ')).join(' ');
      }

      if ('tokens' in token && token.tokens) return collectText(token.tokens, locale, token.type === 'blockquote' ? ' ' : '');
      return 'text' in token ? String(token.text) : '';
    })
    .join(separator);
}

export function formatAnnouncementTimestamp(epochSeconds: number, style: string, locale: string): string {
  const date = new Date(epochSeconds * 1000);

  try {
    switch (style) {
      case 't':
        return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
      case 'T':
        return new Intl.DateTimeFormat(locale, { timeStyle: 'medium' }).format(date);
      case 'd':
        return new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(date);
      case 'D':
        return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
      case 'F':
        return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short' }).format(date);
      case 'R':
        return formatRelative(date, locale);
      default:
        return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(date);
    }
  } catch {
    return date.toLocaleString(locale);
  }
}

// Times are formatted in the runtime's time zone; server-rendered pages render again in the browser.
export function renderAnnouncementHtml(markdown: string, locale: string): string {
  return createMarked(locale).parse(markdown.replace(BANNER_LINE, ''), { async: false }) as string;
}

export function getAnnouncementPlainText(markdown: string, locale: string): string {
  const text = collectText(createMarked(locale).lexer(markdown.replace(BANNER_LINE, '')), locale);
  return text.replace(/\s+/g, ' ').trim();
}
