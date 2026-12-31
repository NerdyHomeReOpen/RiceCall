import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';

export const SYSTEM_FONT_LIST = ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'Noto Sans TC', 'Microsoft JhengHei', 'Heiti TC', 'LiHei Pro', 'sans-serif'];

// A font has a name of its own, only the one of the system is translated.
export const FONT_LIST: ({ label: string; value: string } | { translationKey: string; value: string })[] = [
  {
    translationKey: 'default-font',
    value: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans TC", "Microsoft JhengHei", "Heiti TC", "LiHei Pro", sans-serif',
  },
  {
    label: 'Arial',
    value: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
  },
  {
    label: 'Verdana',
    value: 'Verdana, Geneva, Tahoma, sans-serif',
  },
  {
    label: 'Tahoma',
    value: 'Tahoma, Verdana, Geneva, sans-serif',
  },
  {
    label: 'Trebuchet MS',
    value: '"Trebuchet MS", "Lucida Grande", "Lucida Sans Unicode", "Lucida Sans", sans-serif',
  },
  {
    label: 'Impact',
    value: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
  },
  {
    label: 'Segoe UI',
    value: '"Segoe UI", Frutiger, "Frutiger Linotype", "Dejavu Sans", "Helvetica Neue", Arial, sans-serif',
  },
  {
    label: 'Roboto',
    value: 'Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  {
    label: 'Times New Roman',
    value: '"Times New Roman", Times, serif',
  },
  {
    label: 'Georgia',
    value: 'Georgia, "Times New Roman", Times, serif',
  },
  {
    label: 'Garamond',
    value: '"EB Garamond", Garamond, "Palatino Linotype", "Book Antiqua", Palatino, serif',
  },
  {
    label: 'Palatino',
    value: '"Palatino Linotype", "Book Antiqua", Palatino, serif',
  },
  {
    label: 'Consolas',
    value: 'Consolas, "Andale Mono", "Lucida Console", "Liberation Mono", Monaco, monospace',
  },
  {
    label: 'Courier New',
    value: '"Courier New", Courier, "Lucida Sans Typewriter", "Lucida Typewriter", monospace',
  },
  {
    label: 'Monaco',
    value: 'Monaco, Menlo, "Ubuntu Mono", Consolas, source-code-pro, monospace',
  },
  {
    label: '微軟正黑體 (Microsoft JhengHei)',
    value: '"Microsoft JhengHei", "Heiti TC", sans-serif',
  },
  {
    label: '新細明體 (PMingLiU)',
    value: '"PMingLiU", "LiSong Pro", "Songti TC", serif',
  },
  {
    label: '標楷體 (KaiTi)',
    value: '"KaiTi", "BiauKai", "DFKai-SB", serif',
  },
];

export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const CONNECT_SERVER_FAILURE: ApiFailure = { status: 0, message: 'message:connect-server-failed' };
export const SHAKE_COOLDOWN = 3 * 1000;
export const MAX_INPUT_LENGTH = 1000;
export const MAX_BROADCAST_LENGTH = 300;
export const ALLOWED_MESSAGE_KEYS = ['guest-send-an-external-link', 'message:send-shake-window', 'message:receive-shake-window'];
export const STATUS_OPTIONS: Types.User['status'][] = ['online', 'dnd', 'idle', 'gn'];

export const VOICE_MODES: { voiceMode: Types.Channel['voiceMode']; translationKey: string }[] = [
  { voiceMode: 'free', translationKey: 'free-speech' },
  { voiceMode: 'admin', translationKey: 'admin-speech' },
  { voiceMode: 'queue', translationKey: 'queue-speech' },
];

// The widths of a list in the group and channel settings add up to the width of its box.
export const MEMBER_MANAGEMENT_TABLE_FIELDS: { translationKey: string; key: string; minWidth: number }[] = [
  {
    translationKey: 'nickname',
    key: 'name',
    minWidth: 151,
  },
  {
    translationKey: 'permission',
    key: 'permission',
    minWidth: 98,
  },
  {
    translationKey: 'contribution',
    key: 'contribution',
    minWidth: 56,
  },
  {
    translationKey: 'join-date',
    key: 'joinedAt',
    minWidth: 108,
  },
];

export const MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS: { translationKey: string; key: string; minWidth: number }[] = [
  {
    translationKey: 'nickname',
    key: 'name',
    minWidth: 135,
  },
  {
    translationKey: 'member-application-description',
    key: 'description',
    minWidth: 188,
  },
  {
    translationKey: 'create-at',
    key: 'sentAt',
    minWidth: 90,
  },
];

export const BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS: { translationKey: string; key: string; minWidth: number }[] = [
  {
    translationKey: 'nickname',
    key: 'name',
    minWidth: 180,
  },
  {
    translationKey: 'unblock-date',
    key: 'blockedUntil',
    minWidth: 233,
  },
];

export const RECOMMEND_SERVER_CATEGORY_TABS = [
  { key: 'all', translationKey: 'all' },
  { key: 'radio', translationKey: 'radio' },
  { key: 'entertainment', translationKey: 'entertainment' },
  { key: 'sing', translationKey: 'sing' },
  { key: 'game', translationKey: 'game' },
  { key: 'community', translationKey: 'community' },
];

export const ANNOUNCEMENT_SLIDE_INTERVAL = 8000;
export const REFRESH_REGION_INFO_INTERVAL = 1000 * 60 * 10;
export const MESSAGE_VIEWER_DEVIATION = 100;

export const ENVIRONMENT_OPTIONS: { translationKey: string; value: 'prod' | 'dev' }[] = [
  { translationKey: 'prod-server', value: 'prod' },
  { translationKey: 'test-server', value: 'dev' },
];

export const KICK_TIME_UNITS = {
  seconds: { translationKey: 'second', maxTime: 60, durationMs: 1000 },
  minutes: { translationKey: 'minute', maxTime: 60, durationMs: 60 * 1000 },
  hours: { translationKey: 'hour', maxTime: 24, durationMs: 60 * 60 * 1000 },
  days: { translationKey: 'day', maxTime: 30, durationMs: 24 * 60 * 60 * 1000 },
  month: { translationKey: 'month', maxTime: 12, durationMs: 30 * 24 * 60 * 60 * 1000 },
  years: { translationKey: 'year', maxTime: 100, durationMs: 12 * 30 * 24 * 60 * 60 * 1000 },
};

export const KICK_REASON_OPTIONS = [
  { translationKey: 'reason-spam', value: 'spam' },
  { translationKey: 'reason-abuse', value: 'abuse' },
  { translationKey: 'reason-harassment', value: 'harassment' },
  { translationKey: 'reason-inappropriate-content', value: 'inappropriate-content' },
  { translationKey: 'reason-other', value: 'other' },
];

export const KICK_REASON_OTHER_MAX_LENGTH = 20;

export const SERVER_TYPES: { translationKey: string; value: Types.Server['type'] }[] = [
  { translationKey: 'game', value: 'game' },
  { translationKey: 'entertainment', value: 'entertainment' },
  { translationKey: 'other', value: 'other' },
];

export const DEFAULT_FONT_SIZE = 12;

// The sizes that a text in a message or an announcement can have, in pixels.
export const TEXT_SIZES = Array.from({ length: 17 }, (_, index) => index + 8);

export const DEFAULT_USER_AVATAR_URL = '/default/userAvatar.webp';
export const DEFAULT_SERVER_AVATAR_URL = '/default/serverAvatar.webp';

export * from './emojis';
