// Copied from RiceCallBlueprint/shared/entities.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
import type {
  table_announcements,
  table_badges,
  table_channel_muted_users,
  table_channel_permissions,
  table_channels,
  table_friend_applications,
  table_friend_groups,
  table_friends,
  table_global_permissions,
  table_member_applications,
  table_member_invitations,
  table_members,
  table_notifications,
  table_recommend_servers,
  table_server_blocked_users,
  table_server_permissions,
  table_servers,
  table_user_activities,
  table_user_badges,
  table_user_servers,
  table_user_settings,
  table_users,
} from './database';

export type Announcement = table_announcements;
export type Notification = table_notifications;
export type User = table_users & table_global_permissions & table_user_settings & { badges: string };
export type UserSetting = table_user_settings;
export type Badge = table_badges & table_user_badges;
export type Friend = table_friends & table_users & table_user_settings & { badges: string };
export type FriendActivity = table_users & table_user_activities;
export type FriendGroup = table_friend_groups;
export type FriendApplication = table_friend_applications & table_users;
export type Server = table_servers & table_user_servers & table_server_permissions & { contribution: number };
export type RecommendServer = table_servers & table_recommend_servers & { online: number };
export type Category = table_channels & table_channel_muted_users & table_channel_permissions & { type: 'category' };
export type Channel = table_channels & table_channel_muted_users & table_channel_permissions & { type: 'channel' };
export type OnlineMember = table_members & table_users & table_channel_muted_users & table_server_permissions & { badges: string };
export type QueueMemberEntry = { userId: string; position: number; leftTime: number; isQueueControlled: boolean };
export type QueueMember = QueueMemberEntry & OnlineMember;
export type Member = table_members & table_users & table_server_blocked_users & table_server_permissions;
export type MemberApplication = table_member_applications & table_users;
export type MemberInvitation = table_member_invitations & table_servers;

export type Message = {
  parameter: Record<string, string | number | null>;
  contentMetadata: Record<string, string>;
  content: string;
  type: 'general' | 'info' | 'warn' | 'event' | 'alert' | 'dm';
  timestamp: number;
};

export type ChannelMessage = Message & Member & { type: 'general' };
export type DirectMessage = Message & User & { type: 'dm'; user1Id: string; user2Id: string };
export type PromptMessage = Message & { type: 'alert' | 'info' | 'warn' | 'event'; displaySeconds?: number };

// Sent in place of a DirectMessage so the sender sees why the target did not get it.
export type DirectMessageNotice = PromptMessage & { user1Id: string; user2Id: string };

// A stored message from GET /direct-messages or /channel-messages; nickname is the sender's nickname in the channel's server.
export type HistoryMessage = { messageId: number; content: string; createdAt: number; sender: { userId: string; name: string; nickname: string | null; avatarUrl: string | null } };

// Page 1 holds the newest messages; total counts every message that matches the filter.
export type HistoryPage = { messages: HistoryMessage[]; total: number; page: number; pageSize: number };

export type ShowAction = 'heart' | 'flower';

// nickname is the anchor's or sender's nickname in the channel's server; Show displays nickname ?? name.
export type ShowProfile = { userId: string; name: string; nickname: string | null; avatarUrl: string | null; hearts: number; flowers: number };

export type ShowViewer = { userId: string; isHeartUsed: boolean; availableFlowers: number; nextRestoreAt: number | null; totalSentFlowers: number; maxFlowers: number };
