import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

const DEFAULT_USER: Types.User = {
  userId: '',
  name: '',
  displayId: '',
  avatar: '',
  avatarUrl: '/default/userAvatar.webp',
  signature: '',
  about: '',
  country: '',
  level: 0,
  vip: 0,
  xp: 0,
  requiredXp: 0,
  birthYear: null,
  birthMonth: null,
  birthDay: null,
  isVerified: false,
  status: 'online',
  gender: 'male',
  badges: [],
};

const DEFAULT_FRIEND_GROUP: Types.MyFriendGroup = {
  friendGroupId: '',
  name: '',
  order: 0,
};

const DEFAULT_SERVER: Types.Server = {
  serverId: '',
  name: '',
  avatar: `${Date.now()}`,
  avatarUrl: `/default/serverAvatar.webp`,
  announcement: '',
  applyNotice: '',
  description: '',
  displayId: '',
  specialId: null,
  slogan: '',
  level: 0,
  wealth: 0,
  receiveApply: true,
  isVerified: false,
  isShowAvailable: false,
  type: 'game',
  visibility: 'public',
  lobbyId: '',
  receptionLobbyId: null,
  ownerId: '',
  foundedAt: 0,
};

const DEFAULT_USER_SERVER: Types.UserServer = {
  isOwned: false,
  isRecent: false,
  isFavorite: false,
  lastConnectedAt: 0,
  serverPermissionLevel: Permission.Guest,
  contribution: 0,
};

const DEFAULT_CHANNEL: Types.Channel = {
  channelId: '',
  name: '',
  announcement: '',
  order: 0,
  bitrate: 64000,
  userLimit: 0,
  queueSeconds: 300,
  guestTextGapSeconds: 0,
  guestTextWaitSeconds: 0,
  guestTextMaxLength: 2000,
  isLobby: false,
  forbidText: false,
  forbidQueue: false,
  forbidGuestText: false,
  forbidGuestVoice: false,
  forbidGuestQueue: false,
  forbidGuestUrl: false,
  type: 'channel',
  visibility: 'public',
  voiceMode: 'free',
  categoryId: null,
  serverId: '',
};

const DEFAULT_USER_CHANNEL: Types.UserChannel = {
  isTextMuted: false,
  isVoiceMuted: false,
  channelPermissionLevel: Permission.Guest,
};

const DEFAULT_SERVER_ONLINE_MEMBER: Types.ServerOnlineMember = {
  serverId: '',
  nickname: null,
  contribution: 0,
  lastJoinChannelAt: 0,
  isTextMuted: false,
  isVoiceMuted: false,
  effectivePermissionLevel: Permission.Guest,
};

export function getDefaultUser(overrides: Partial<Types.MyUser> = {}): Types.MyUser {
  return {
    ...DEFAULT_USER,
    currentServerId: null,
    currentChannelId: null,
    globalPermissionLevel: Permission.Guest,
    isEmailVerified: false,
    ...overrides,
  };
}

export function getDefaultFriend(overrides: Partial<Types.MyFriend> = {}): Types.MyFriend {
  return {
    ...DEFAULT_USER,
    currentServerId: null,
    properties: { note: '', friendGroupId: null, relationStatus: RelationStatus.Stranger, isBlocked: false, hideOnline: false, notifyOnline: false, lastMessageAt: null },
    ...overrides,
  };
}

export function getDefaultFriendActivity(overrides: Partial<Types.MyFriendActivity> = {}): Types.MyFriendActivity {
  return {
    activityId: 0,
    content: '',
    occurredAt: 0,
    user: DEFAULT_USER,
    ...overrides,
  };
}

export function getDefaultFriendGroup(overrides: Partial<Types.MyFriendGroup> = {}): Types.MyFriendGroup {
  return {
    ...DEFAULT_FRIEND_GROUP,
    ...overrides,
  };
}

export function getDefaultServer(overrides: Partial<Types.MyServer> = {}): Types.MyServer {
  return {
    ...DEFAULT_SERVER,
    properties: DEFAULT_USER_SERVER,
    ...overrides,
  };
}

export function getDefaultChannel(overrides: Partial<Types.MyChannel> = {}): Types.MyChannel {
  return {
    ...DEFAULT_CHANNEL,
    password: null,
    properties: DEFAULT_USER_CHANNEL,
    ...overrides,
  };
}

export function getDefaultQueueMember(overrides: Partial<Types.QueueMember> = {}): Types.QueueMember {
  return {
    ...DEFAULT_USER,
    currentChannelId: null,
    properties: DEFAULT_SERVER_ONLINE_MEMBER,
    position: 0,
    leftTime: 0,
    isQueueControlled: false,
    ...overrides,
  };
}
