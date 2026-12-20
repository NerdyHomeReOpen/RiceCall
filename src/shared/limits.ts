// Copied from RiceCallBlueprint/shared/limits.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Main Service enforces these limits; the Website and App read them only to hint before submitting.
export const MEMBER_TEXT_MAX_LENGTH = 3000;

export const IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
export const ACCOUNT_MIN_LENGTH = 4;
export const ACCOUNT_MAX_LENGTH = 16;
export const ACCOUNT_PATTERN = /^[A-Za-z0-9_.]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 20;
export const PASSWORD_PATTERN = /^[A-Za-z0-9@$!%*#?&]+$/;
export const USER_NAME_MIN_LENGTH = 1;
export const USER_NAME_MAX_LENGTH = 32;
export const USER_NAME_PATTERN = /^[A-Za-z0-9\u4e00-\u9fa5]+$/;
export const FRIEND_GROUP_MAX_COUNT = 20;
export const SOCKET_BATCH_MAX_COUNT = 100;
