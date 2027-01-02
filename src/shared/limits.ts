// Copied from RiceCallBlueprint/shared/limits.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Main Service enforces these limits; the Website and App read them only to hint before submitting.
// Also the most that a channel can allow its guests.
export const MEMBER_TEXT_MAX_LENGTH = 3000;

export const IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MAX_SIZE_BYTES = 25 * 1024 * 1024;
export const ATTACHMENT_MAX_COUNT = 10;
export const ATTACHMENT_NAME_MAX_LENGTH = 255;
export const ACCOUNT_MIN_LENGTH = 4;
export const ACCOUNT_MAX_LENGTH = 16;
export const ACCOUNT_PATTERN = /^[A-Za-z0-9_.]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 20;
export const PASSWORD_PATTERN = /^[A-Za-z0-9@$!%*#?&]+$/;
export const EMAIL_MAX_LENGTH = 255;

// The rule of zod's email(), with which Main Service checks an address.
export const EMAIL_PATTERN = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;

export const USER_NAME_MIN_LENGTH = 1;
export const USER_NAME_MAX_LENGTH = 32;
export const USER_NAME_PATTERN = /^[A-Za-z0-9\u4e00-\u9fa5]+$/;
export const USER_SIGNATURE_MAX_LENGTH = 100;
export const USER_ABOUT_MAX_LENGTH = 200;
export const USER_SUSPENSION_REASON_MAX_LENGTH = 500;
export const MEMBER_NICKNAME_MAX_LENGTH = 32;
export const FRIEND_GROUP_NAME_MAX_LENGTH = 32;
export const SERVER_NAME_MAX_LENGTH = 32;
export const SERVER_SPECIAL_ID_MAX_LENGTH = 24;
export const SERVER_SLOGAN_MAX_LENGTH = 30;
export const SERVER_DESCRIPTION_MAX_LENGTH = 200;
export const SERVER_APPLY_NOTICE_MAX_LENGTH = 200;
export const CHANNEL_NAME_MAX_LENGTH = 32;
export const CHANNEL_PASSWORD_MAX_LENGTH = 4;
export const CHANNEL_MIN_BITRATE = 1000;
export const CHANNEL_MAX_BITRATE = 1_000_000;
export const CHANNEL_MAX_USER_LIMIT = 999;
export const CHANNEL_MAX_ORDER = 9999;
export const CHANNEL_MIN_QUEUE_SECONDS = 10;
export const CHANNEL_MAX_QUEUE_SECONDS = 3600;

// A server or a user is searched by name or display ID.
export const SEARCH_QUERY_MAX_LENGTH = 100;

// The note sent with a friend application, a member application or an invitation.
export const REQUEST_NOTE_MAX_LENGTH = 200;

export const FRIEND_NOTE_MAX_LENGTH = 255;

// The announcements of a server and of a channel, counted in UTF-8 bytes like the TEXT column they are stored in.
export const ANNOUNCEMENT_MAX_BYTES = 65_535;

// Without the dot, in lower case. A program would run when it is opened.
export const ATTACHMENT_PROGRAM_EXTENSIONS: ReadonlySet<string> = new Set([
  'apk',
  'app',
  'appimage',
  'bat',
  'cmd',
  'com',
  'deb',
  'dmg',
  'exe',
  'hta',
  'jar',
  'js',
  'jse',
  'lnk',
  'msi',
  'msix',
  'pif',
  'pkg',
  'ps1',
  'reg',
  'rpm',
  'scr',
  'sh',
  'vbe',
  'vbs',
  'wsf',
]);

// Videos would take the bandwidth the voice needs.
export const ATTACHMENT_VIDEO_EXTENSIONS: ReadonlySet<string> = new Set(['3gp', 'avi', 'flv', 'm2ts', 'm4v', 'mkv', 'mov', 'mp4', 'mpeg', 'mpg', 'mts', 'ogv', 'vob', 'webm', 'wmv']);

export function getFileExtension(fileName: string): string {
  // Windows drops the dots and spaces at the end of a name.
  const keptName = fileName.replace(/[. ]+$/, '');

  return keptName.slice(keptName.lastIndexOf('.') + 1).toLowerCase();
}

export const GUEST_TEXT_WAIT_MAX_SECONDS = 9999;
export const GUEST_TEXT_GAP_MAX_SECONDS = 9999;
export const HISTORY_KEYWORD_MAX_LENGTH = 100;
export const FRIEND_GROUP_MAX_COUNT = 20;
export const SOCKET_BATCH_MAX_COUNT = 100;
const OWNED_SERVER_BASE_COUNT = 3;
const OWNED_SERVER_MAX_COUNT = 10;
const LEVELS_PER_EXTRA_OWNED_SERVER = 5;

export function getOwnedServerMaxCount(level: number): number {
  return Math.min(OWNED_SERVER_BASE_COUNT + Math.floor(level / LEVELS_PER_EXTRA_OWNED_SERVER), OWNED_SERVER_MAX_COUNT);
}
