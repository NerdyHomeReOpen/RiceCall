import { t } from 'i18next';
import type { TFunction } from 'i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

// Every lobby is called "lobby" in the database, and any other channel can have that name too.
// The caller passes the t of useTranslation, which also makes it render again when the language changes.
export function getChannelDisplayName(channel: Pick<Types.Channel, 'name' | 'isLobby'>, t: TFunction): string {
  return channel.isLobby ? t('lobby') : channel.name;
}

export function getPermissionText(permission: Permission): string {
  const permissionMap: Record<Permission, string> = {
    [Permission.Guest]: t('guest'),
    [Permission.Member]: t('member'),
    [Permission.ChannelMod]: t('channel-mod'),
    [Permission.ChannelAdmin]: t('channel-admin'),
    [Permission.ServerAdmin]: t('server-admin'),
    [Permission.ServerOwner]: t('server-owner'),
    [Permission.Staff]: t('staff'),
    [Permission.SuperAdmin]: t('super-admin'),
  };

  return permissionMap[permission] || t('unknown-user');
}

export function getFormatTimeDiff(timestamp: number): string {
  const now = Date.now();
  const diff = Math.floor((timestamp - now) / 1000);
  const isFuture = diff > 0;
  const absDiff = Math.abs(diff);

  const intervals = [
    { translationKey: 'years', seconds: 31536000 },
    { translationKey: 'months', seconds: 2592000 },
    { translationKey: 'weeks', seconds: 604800 },
    { translationKey: 'days', seconds: 86400 },
    { translationKey: 'hours', seconds: 3600 },
    { translationKey: 'minutes', seconds: 60 },
    { translationKey: 'seconds', seconds: 1 },
  ] as const;

  if (absDiff > 10) {
    for (const interval of intervals) {
      const count = Math.floor(absDiff / interval.seconds);

      if (count >= 1) {
        const translationKey = `${interval.translationKey}-${isFuture ? 'later' : 'ago'}` as const;
        return t(translationKey, { 0: count.toString() });
      }
    }
  }

  return t('just-now');
}

export function getFormatDate(timestamp: number, type: 'd' | 't' | 'minute' | 'all' = 'd'): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');

  switch (type) {
    case 'd':
      return `${year}-${month}-${day}`;
    case 't':
      return `${hours}:${minutes}:${seconds}`;
    case 'minute':
      return `${hours}:${minutes}`;
    default:
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }
}

// The number is left out until the list is there, since 0 would say that it is empty.
export function getCountedTitle(title: string, items: unknown[] | null): string {
  return items ? `${title} (${items.length})` : title;
}

export function getFormatFileSize(sizeBytes: number): string {
  const sizeKb = Math.ceil(sizeBytes / 1024);
  return sizeKb < 1024 ? `${sizeKb} KB` : `${Math.round((sizeBytes / 1024 / 1024) * 10) / 10} MB`;
}

export function getFormatTimeFromSecond(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function getFormatTimestamp(timestamp: number): string {
  const timezoneLanguage = navigator.language;
  const now = new Date();
  const messageDate = new Date(timestamp);
  const messageDay = new Date(messageDate.getFullYear(), messageDate.getMonth(), messageDate.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const hours = messageDate.getHours().toString().padStart(2, '0');
  const minutes = messageDate.getMinutes().toString().padStart(2, '0');
  const seconds = messageDate.getSeconds().toString().padStart(2, '0');
  const timeString = `${hours}:${minutes}:${seconds}`;

  if (messageDay.getTime() === today.getTime()) {
    return timeString;
  } else if (messageDay.getTime() === yesterday.getTime()) {
    return t('yesterday-at', { '0': timeString });
  }

  return `${messageDate.toLocaleDateString(timezoneLanguage)} ${timeString}`;
}

// The words before and after the element that belongs into a sentence at <0/>. With Trans, the element would be a new one in a language that puts it elsewhere, and a field would lose the focus.
// What holds the sentence needs dir="auto": the parts of one from right to left would be in the wrong order.
export function splitAtElement(sentence: string): [before: string, after: string] {
  const [before, after = ''] = sentence.split('<0/>');
  return [before, after];
}
