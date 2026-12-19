// Copied from RiceCallBlueprint/shared/http-api.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
import type { table_channel_blocked_users, table_server_blocked_users, table_servers, table_user_suspensions, table_users } from './database';
import type {
  Announcement,
  Channel,
  Friend,
  FriendActivity,
  FriendApplication,
  FriendGroup,
  HistoryPage,
  Member,
  MemberApplication,
  MemberInvitation,
  Notification,
  OnlineMember,
  RecommendServer,
  Server,
  User,
} from './entities';

// query holds the values after Main Service parses them; callers turn them into a query string.
type Get<Query, Data> = { method: 'GET'; query: Query; data: Data };

type Post<Body, Data> = { method: 'POST'; body: Body; data: Data };

// Uploads are multipart, so their body is the form the caller builds.
type Upload<Data> = { method: 'POST'; body: FormData; data: Data };

export type HistoryFilter = { page?: number; sinceMs?: number; keyword?: string };

export type UserProfileUpdate = {
  name?: string;
  signature?: string;
  about?: string;
  country?: string;
  birthYear?: number;
  birthMonth?: number;
  birthDay?: number;
  gender?: 'male' | 'female';
  avatar?: string;
  avatarUrl?: string;
};

export type LoginResult = { token: string; userId: string };

export type HttpApi = {
  '/account/login': Post<{ account: string; password: string; version?: string }, LoginResult>;
  '/account/web-login': Post<{ account: string; password: string }, LoginResult>;
  '/account/register': Post<{ account: string; password: string; username: string; email: string; locale?: string }, { account: string }>;
  '/account/password-forget/send': Post<{ account: string; locale?: string }, null>;
  '/account/password/change': Post<{ code?: string; password: string }, null>;
  '/account/email-reset/send': Post<{ locale?: string }, string | null>;
  '/account/email-verification/send': Post<{ code: string; email: string; locale?: string }, null>;
  '/account/email/change': Post<{ code: string; email: string }, null>;
  '/token/verify': Post<{ token: string; version?: string }, { token: string }>;
  '/upload': Upload<{ avatar: string; avatarUrl: string }>;
  '/upload/image': Upload<{ imageName: string; imageUrl: string }>;
  '/user/edit': Post<{ update: UserProfileUpdate }, User | null>;
  '/user/suspend': Post<{ userId: string; suspendedUntil: number; reason?: string; suspendedBy: string }, table_user_suspensions | null>;
  '/user/unsuspend': Post<{ userId: string }, null>;
  '/server/block-user': Post<{ userId: string; serverId: string; blockUntil?: number }, table_server_blocked_users | null>;
  '/server/unblock-user': Post<{ userId: string; serverId: string }, null>;
  '/channel/block-user': Post<{ userId: string; serverId: string; channelId: string; blockUntil?: number }, table_channel_blocked_users | null>;
  '/channel/unblock-user': Post<{ userId: string; serverId: string; channelId: string }, null>;
  '/announcements': Get<{ region: string }, Announcement[]>;
  '/channel': Get<{ userId: string; serverId: string; channelId: string }, Channel | null>;
  '/channels': Get<{ userId: string; serverId: string }, Channel[]>;
  '/channel-members': Get<{ serverId: string; channelId: string }, Member[]>;
  '/channel-messages': Get<{ serverId: string; channelId: string } & HistoryFilter, HistoryPage>;
  '/direct-messages': Get<{ targetId: string } & HistoryFilter, HistoryPage>;
  '/friend': Get<{ userId: string; targetId: string }, Friend | null>;
  '/friends': Get<{ userId: string }, Friend[]>;
  '/friend-activities': Get<{ userId: string }, FriendActivity[]>;
  '/friend-application': Get<{ senderId: string; receiverId: string }, FriendApplication | null>;
  '/friend-applications': Get<{ receiverId: string }, FriendApplication[]>;
  '/friend-group': Get<{ userId: string; friendGroupId: string }, FriendGroup | null>;
  '/friend-groups': Get<{ userId: string }, FriendGroup[]>;
  '/member': Get<{ userId: string; serverId: string; channelId?: string }, Member | null>;
  '/member-application': Get<{ serverId: string; userId: string }, MemberApplication | null>;
  '/member-applications': Get<{ serverId: string }, MemberApplication[]>;
  '/member-invitation': Get<{ receiverId: string; serverId: string }, MemberInvitation | null>;
  '/member-invitations': Get<{ receiverId: string }, MemberInvitation[]>;
  '/notifications': Get<{ region: string }, Notification[]>;
  '/recommend-servers': Get<{ region?: string }, RecommendServer[]>;
  '/server': Get<{ userId: string; serverId: string }, Server | null>;
  '/servers': Get<{ userId: string }, Server[]>;
  '/server/search': Get<{ query: string }, table_servers[]>;
  '/server-members': Get<{ serverId: string }, Member[]>;
  '/server-online-members': Get<{ serverId: string }, OnlineMember[]>;
  '/user': Get<{ userId: string }, User | null>;
  '/user/search': Get<{ query: string }, table_users[]>;
  '/ip-monitor': Get<Record<string, never>, Record<string, number>>;
  '/ip-data-by-ip': Get<{ ip?: string }, Record<string, unknown[]>>;
  '/ip-data-by-user-id': Get<{ userId?: string }, Record<string, unknown[]>>;
};

export type HttpPath = keyof HttpApi;
export type HttpGetPath = { [P in HttpPath]: HttpApi[P]['method'] extends 'GET' ? P : never }[HttpPath];
export type HttpPostPath = { [P in HttpPath]: HttpApi[P]['method'] extends 'POST' ? P : never }[HttpPath];
export type HttpData<P extends HttpPath> = HttpApi[P]['data'];
export type HttpQuery<P extends HttpGetPath> = HttpApi[P] extends { query: infer Query extends Partial<Record<string, string | number>> } ? Query : never;
export type HttpBody<P extends HttpPostPath> = HttpApi[P] extends { body: infer Body } ? Body : never;
