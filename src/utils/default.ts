import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

const DEFAULT_TABLE_USER: Types.table_users = {
  userId: '',
  name: '',
  displayId: '',
  avatar: '',
  avatarUrl: '/default/userAvatar.svg',
  signature: '',
  about: '',
  country: '',
  level: 0,
  vip: 0,
  xp: 0,
  requiredXp: 0,
  progress: 0,
  birthYear: 0,
  birthMonth: 0,
  birthDay: 0,
  isVerified: false,
  status: 'online',
  gender: 'male',
  currentChannelId: null,
  currentServerId: null,
  lastActiveAt: 0,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_USER_SETTINGS: Types.table_user_settings = {
  userId: '',
  forbidFriendApplications: false,
  forbidShakeMessages: false,
  forbidMemberInvitations: false,
  forbidStrangerMessages: false,
  shareCurrentServer: false,
  shareRecentServers: false,
  shareJoinedServers: false,
  shareFavoriteServers: false,
  disableMessageHistory: false,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_GLOBAL_PERMISSION: Types.table_global_permissions = {
  userId: '',
  permissionLevel: Permission.Guest,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_FRIEND: Types.table_friends = {
  userId: '',
  targetId: '',
  note: '',
  relationStatus: RelationStatus.Stranger,
  isBlocked: false,
  friendGroupId: null,
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_FRIEND_GROUP: Types.table_friend_groups = {
  friendGroupId: '',
  name: '',
  order: 0,
  userId: '',
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_FRIEND_APPLICATION: Types.table_friend_applications = {
  senderId: '',
  receiverId: '',
  description: '',
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_USER_ACTIVITY: Types.table_user_activities = {
  activityId: 0,
  userId: '',
  content: '',
  occurredAt: 0,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_SERVER: Types.table_servers = {
  serverId: '',
  name: '',
  avatar: `${Date.now()}`,
  avatarUrl: `/default/serverAvatar.svg`,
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
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_USER_SERVER: Types.table_user_servers = {
  userId: '',
  serverId: '',
  isOwned: false,
  isRecent: false,
  isFavorite: false,
  lastConnectedAt: 0,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_MEMBER: Types.table_members = {
  userId: '',
  serverId: '',
  nickname: null,
  contribution: 0,
  lastJoinChannelAt: 0,
  joinedAt: 0,
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_SERVER_PERMISSION: Types.table_server_permissions = {
  userId: '',
  serverId: '',
  permissionLevel: Permission.Guest,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_SERVER_BLOCKED: Types.table_server_blocked_users = {
  userId: '',
  serverId: '',
  blockedUntil: 0,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_CHANNEL: Types.table_channels = {
  channelId: '',
  name: '',
  announcement: '',
  password: '',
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
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_CHANNEL_MUTE: Types.table_channel_muted_users = {
  userId: '',
  channelId: '',
  isTextMuted: false,
  isVoiceMuted: false,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_CHANNEL_PERMISSION: Types.table_channel_permissions = {
  userId: '',
  channelId: '',
  permissionLevel: Permission.Guest,
  updatedAt: 0,
  createdAt: 0,
};

const DEFAULT_TABLE_MEMBER_APPLICATIONS: Types.table_member_applications = {
  userId: '',
  serverId: '',
  description: '',
  createdAt: 0,
  updatedAt: 0,
};

const DEFAULT_TABLE_MEMBER_INVITATIONS: Types.table_member_invitations = {
  receiverId: '',
  serverId: '',
  description: '',
  createdAt: 0,
  updatedAt: 0,
};

export function getDefaultUser(overrides: Partial<Types.User> = {}): Types.User {
  return {
    ...DEFAULT_TABLE_USER,
    ...DEFAULT_TABLE_USER_SETTINGS,
    ...DEFAULT_TABLE_GLOBAL_PERMISSION,
    badges: '',
    ...overrides,
  };
}

export function getDefaultFriend(overrides: Partial<Types.Friend> = {}): Types.Friend {
  return {
    ...DEFAULT_TABLE_FRIEND,
    ...DEFAULT_TABLE_USER,
    ...DEFAULT_TABLE_USER_SETTINGS,
    badges: '',
    ...overrides,
  };
}

export function getDefaultFriendActivity(overrides: Partial<Types.FriendActivity> = {}): Types.FriendActivity {
  return {
    ...DEFAULT_TABLE_USER,
    ...DEFAULT_TABLE_USER_ACTIVITY,
    ...overrides,
  };
}

export function getDefaultFriendGroup(overrides: Partial<Types.FriendGroup> = {}): Types.FriendGroup {
  return {
    ...DEFAULT_TABLE_FRIEND_GROUP,
    ...overrides,
  };
}

export function getDefaultFriendApplication(overrides: Partial<Types.FriendApplication> = {}): Types.FriendApplication {
  return {
    ...DEFAULT_TABLE_FRIEND_APPLICATION,
    ...DEFAULT_TABLE_USER,
    ...overrides,
  };
}

export function getDefaultServer(overrides: Partial<Types.Server> = {}): Types.Server {
  return {
    ...DEFAULT_TABLE_SERVER,
    ...DEFAULT_TABLE_USER_SERVER,
    ...DEFAULT_TABLE_SERVER_PERMISSION,
    contribution: 0,
    ...overrides,
  };
}

export function getDefaultChannel(overrides: Partial<Types.Channel> = {}): Types.Channel {
  return {
    ...DEFAULT_TABLE_CHANNEL,
    ...DEFAULT_TABLE_CHANNEL_MUTE,
    ...DEFAULT_TABLE_CHANNEL_PERMISSION,
    type: 'channel',
    ...overrides,
  };
}

export function getDefaultMember(overrides: Partial<Types.Member> = {}): Types.Member {
  return {
    ...DEFAULT_TABLE_MEMBER,
    ...DEFAULT_TABLE_USER,
    ...DEFAULT_TABLE_SERVER_BLOCKED,
    ...DEFAULT_TABLE_GLOBAL_PERMISSION,
    ...overrides,
  };
}

export function getDefaultMemberApplication(overrides: Partial<Types.MemberApplication> = {}): Types.MemberApplication {
  return {
    ...DEFAULT_TABLE_MEMBER_APPLICATIONS,
    ...DEFAULT_TABLE_USER,
    ...overrides,
  };
}

export function getDefaultMemberInvitation(overrides: Partial<Types.MemberInvitation> = {}): Types.MemberInvitation {
  return {
    ...DEFAULT_TABLE_MEMBER_INVITATIONS,
    ...DEFAULT_TABLE_SERVER,
    ...overrides,
  };
}

export function getDefaultQueueMember(overrides: Partial<Types.QueueMember> = {}): Types.QueueMember {
  return {
    ...DEFAULT_TABLE_MEMBER,
    ...DEFAULT_TABLE_USER,
    ...DEFAULT_TABLE_SERVER_BLOCKED,
    ...DEFAULT_TABLE_CHANNEL_MUTE,
    ...DEFAULT_TABLE_SERVER_PERMISSION,
    badges: '[]',
    position: 0,
    leftTime: 0,
    isQueueControlled: false,
    ...overrides,
  };
}
