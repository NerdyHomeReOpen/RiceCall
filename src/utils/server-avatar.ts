import { DEFAULT_SERVER_CARD_AVATAR_URL } from '@/constants';

// Main Service saves the path of the default picture for a group that has none of its own.
const DEFAULT_AVATAR_PATH_PREFIX = '/default/serverAvatar.';

// The card of the current group has a default picture of its own; every other place uses DEFAULT_SERVER_AVATAR_URL.
export function getServerCardAvatarUrl(avatarUrl: string | null | undefined): string {
  if (!avatarUrl || avatarUrl.startsWith(DEFAULT_AVATAR_PATH_PREFIX)) return DEFAULT_SERVER_CARD_AVATAR_URL;
  return avatarUrl;
}
