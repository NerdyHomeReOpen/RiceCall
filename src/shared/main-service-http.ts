// Copied from RiceCallBlueprint/shared/main-service-http.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
import type { table_channels, table_servers } from './database';
import type {
  Announcement,
  Attachment,
  ChannelMember,
  FriendApplication,
  HistoryPage,
  Member,
  MemberApplication,
  MemberInvitation,
  MyChannel,
  MyFriend,
  MyFriendActivity,
  MyFriendGroup,
  MyServer,
  MyUser,
  MyUserSetting,
  Notification,
  OnlineMember,
  RecommendServer,
  Server,
  ServerMember,
  SharedServer,
  User,
} from './entities';
import type { Get, HttpBody, HttpData, HttpGetPath, HttpPostPath, HttpQuery, Post } from './http';

// Uploads are multipart, so their body is the form the caller builds.
type Upload<Data> = Post<FormData, Data>;

export type HistoryFilter = { page?: number; sinceMs?: number; keyword?: string };

export type UserProfileUpdate = {
  name?: string;
  signature?: string;
  about?: string;
  country?: string;
  birthYear?: number | null;
  birthMonth?: number | null;
  birthDay?: number | null;
  gender?: 'male' | 'female';
  avatar?: string;
  avatarUrl?: string | null;
};

// What the admins of a server may change in the App. Blocking a server has its own paths.
export type ServerUpdate = Partial<
  Pick<table_servers, 'name' | 'avatar' | 'avatarUrl' | 'announcement' | 'applyNotice' | 'description' | 'slogan' | 'receiveApply' | 'type' | 'receptionLobbyId'> & {
    visibility: Exclude<table_servers['visibility'], 'blocked'>;
  }
>;

export type ChannelUpdate = Partial<Omit<table_channels, 'channelId' | 'serverId' | 'isLobby' | 'updatedAt' | 'createdAt'>>;
export type LoginResult = { token: string; userId: string };

// GET /user answers MyUser for the operator and User for anyone else; GET /server answers MyServer with userId (only the operator's, else 403) and Server without it.
export type MainServiceHttp = {
  '/account/login': Post<{ account: string; password: string; version?: string }, LoginResult>;
  '/account/web-login': Post<{ account: string; password: string }, LoginResult>;
  '/account/register': Post<{ account: string; password: string; name: string; email: string; locale?: string }, { account: string }>;
  '/account/password-forget/send': Post<{ account: string; locale?: string }, null>;
  // The code from the mail, or the present password of whoever is signed in.
  '/account/password/change': Post<{ code: string; password: string } | { currentPassword: string; password: string }, null>;
  // An account without an address gets the code in the answer and not in a mail, so its password has to prove who asks.
  '/account/email-reset/send': Post<{ currentPassword?: string; locale?: string }, string | null>;
  '/account/email-verification/send': Post<{ code: string; email: string; locale?: string }, null>;
  '/account/email/change': Post<{ code: string; email: string }, null>;
  '/token/verify': Post<{ token: string; version?: string }, { token: string }>;
  '/upload/image': Upload<{ imageName: string; imageUrl: string }>;
  // One entry for each file, in the same order. The file itself goes to its uploadUrl with PUT and no other headers; sendChannelMessage or sendDirectMessage then names the ids.
  '/attachments/create': Post<{ files: Pick<Attachment, 'fileName' | 'sizeBytes'>[] }, { attachmentId: string; uploadUrl: string }[]>;
  '/user/edit': Post<{ update: UserProfileUpdate }, MyUser | null>;
  '/user/suspend': Post<{ userId: string; suspendedUntil: number; reason?: string; suspendedBy: string }, null>;
  '/user/unsuspend': Post<{ userId: string }, null>;
  '/user/create': Post<{ account: string; password: string; name: string; email: string; locale?: string }, { userId: string }>;
  '/user/edit-profile': Post<{ userId: string; update: UserProfileUpdate & { isVerified?: boolean; email?: string } }, null>;
  '/server/create': Post<{ ownerId: string; preset: Omit<ServerUpdate, 'receptionLobbyId'> & { name: string } }, { serverId: string }>;
  '/server/edit': Post<{ serverId: string; update: ServerUpdate & { specialId?: string | null; isVerified?: boolean; isShowAvailable?: boolean } }, null>;
  '/server/transfer-ownership': Post<{ userId: string; serverId: string }, null>;
  '/server/block': Post<{ serverId: string }, null>;
  '/server/unblock': Post<{ serverId: string; visibility: Exclude<table_servers['visibility'], 'blocked'> }, null>;
  '/server/block-user': Post<{ userId: string; serverId: string; blockedUntil?: number }, { serverBlockedUntil: number } | null>;
  '/server/unblock-user': Post<{ userId: string; serverId: string }, null>;
  '/channel/kick-user': Post<{ userId: string; serverId: string; channelId: string }, null>;
  '/channel/create': Post<{ serverId: string; preset: ChannelUpdate & { name: string } }, { channelId: string }>;
  '/channel/edit': Post<{ serverId: string; channelId: string; update: ChannelUpdate }, null>;
  '/channel/delete': Post<{ serverId: string; channelId: string }, null>;
  '/announcements': Get<{ region: string }, Announcement[]>;
  '/channel': Get<{ userId: string; serverId: string; channelId: string }, MyChannel | null>;
  '/channels': Get<{ userId: string; serverId: string }, MyChannel[]>;
  '/channel-members': Get<{ serverId: string; channelId: string }, Member<ServerMember & ChannelMember>[]>;
  '/channel-messages': Get<{ serverId: string; channelId: string } & HistoryFilter, HistoryPage>;
  '/direct-messages': Get<{ targetId: string } & HistoryFilter, HistoryPage>;
  '/friend': Get<{ userId: string; targetId: string }, MyFriend | null>;
  '/friends': Get<{ userId: string }, MyFriend[]>;
  '/friend-activities': Get<{ userId: string }, MyFriendActivity[]>;
  '/friend-application': Get<{ senderId: string; receiverId: string }, FriendApplication | null>;
  '/friend-applications': Get<{ receiverId: string }, FriendApplication[]>;
  '/friend-group': Get<{ userId: string; friendGroupId: string }, MyFriendGroup | null>;
  '/friend-groups': Get<{ userId: string }, MyFriendGroup[]>;
  '/member': Get<{ userId: string; serverId: string }, Member | null>;
  '/member-application': Get<{ serverId: string; userId: string }, MemberApplication | null>;
  '/member-applications': Get<{ serverId: string }, MemberApplication[]>;
  '/member-invitation': Get<{ receiverId: string; serverId: string }, MemberInvitation | null>;
  '/member-invitations': Get<{ receiverId: string }, MemberInvitation[]>;
  '/notifications': Get<{ region: string }, Notification[]>;
  '/recommend-servers': Get<{ region?: string }, RecommendServer[]>;
  '/server': Get<{ userId?: string; serverId: string }, MyServer | Server | null>;
  '/servers': Get<{ userId: string }, MyServer[]>;
  // Anyone signed in reads the three lists of a user's profile; null when that user does not share the list.
  '/servers/recent': Get<{ userId: string }, SharedServer[] | null>;
  '/servers/joined': Get<{ userId: string }, SharedServer[] | null>;
  '/servers/favorite': Get<{ userId: string }, SharedServer[] | null>;
  '/server/search': Get<{ query: string }, Server[]>;
  '/server-members': Get<{ serverId: string }, Member[]>;
  '/server-online-members': Get<{ serverId: string }, OnlineMember[]>;
  '/user': Get<{ userId: string }, MyUser | User | null>;
  '/user-setting': Get<{ userId: string }, MyUserSetting | null>;
  '/user/search': Get<{ query: string }, User[]>;
  '/ip-monitor': Get<Record<string, never>, Record<string, number>>;
  '/ip-data-by-ip': Get<{ ip: string }, Record<string, { userId: string; timestamp: string }[]>>;
  '/ip-data-by-user-id': Get<{ userId: string }, Record<string, { userId: string; timestamp: string }[]>>;
};

export type MainServiceGetPath = HttpGetPath<MainServiceHttp>;
export type MainServicePostPath = HttpPostPath<MainServiceHttp>;
export type MainServiceData<P extends keyof MainServiceHttp> = HttpData<MainServiceHttp, P>;
export type MainServiceQuery<P extends MainServiceGetPath> = HttpQuery<MainServiceHttp, P>;
export type MainServiceBody<P extends MainServicePostPath> = HttpBody<MainServiceHttp, P>;
