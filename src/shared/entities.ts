// Copied from RiceCallBlueprint/shared/entities.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Rules (docs/shared/entities.md#實體型別): an outer type lists the whole object by name, leaving out only private fields, duplicated data and fields with no meaning to the reader;
// a properties type lists only the fields a caller reads; no type carries the database record columns createdAt and updatedAt.
import type {
  table_announcements,
  table_badges,
  table_channel_muted_users,
  table_channels,
  table_friend_applications,
  table_friend_groups,
  table_friends,
  table_member_applications,
  table_member_invitations,
  table_members,
  table_messages,
  table_notifications,
  table_recommend_servers,
  table_servers,
  table_user_activities,
  table_user_badges,
  table_user_servers,
  table_user_settings,
  table_users,
} from './database';
import type { Permission } from './enums';

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

// A partial update of a type built as entity fields plus properties: outer keys replace, properties merge key by key.
export type EntityUpdate<T extends { properties: object }> = Partial<Omit<T, 'properties'>> & { properties?: Partial<T['properties']> };

// ---------------------------------------------------------------------------
// Users and badges
// ---------------------------------------------------------------------------

// A badge itself, the same for every holder; sent only inside User.badges.
export type Badge = Pick<table_badges, 'badgeId' | 'name' | 'description' | 'iconUrl'>;

// How one user holds a badge (nickname shown with it, display order, end of display); the properties of a badge in User.badges.
export type UserBadge = Pick<table_user_badges, 'displayNickname' | 'order' | 'showEndsAt'>;

// A user's public data, readable by any signed-in user and the base of every other user shape; never carries location, settings or activity times.
export type User = Pick<
  table_users,
  | 'userId'
  | 'name'
  | 'displayId'
  | 'avatar'
  | 'avatarUrl'
  | 'signature'
  | 'about'
  | 'country'
  | 'level'
  | 'vip'
  | 'xp'
  | 'requiredXp'
  | 'birthYear'
  | 'birthMonth'
  | 'birthDay'
  | 'isVerified'
  | 'status'
  | 'gender'
> & { badges: (Badge & { properties: UserBadge })[] };

// The signed-in user: public data plus location, global permission and email state; only the user gets it (GET /user for self, /user/edit, userUpdate).
export type MyUser = User &
  Pick<table_users, 'currentServerId' | 'currentChannelId'> & {
    globalPermissionLevel: Permission;
    isEmailVerified: boolean;
  };

// The signed-in user's privacy, contact and history settings; only the user gets it (GET /user-setting).
export type MyUserSetting = Pick<
  table_user_settings,
  | 'forbidFriendApplications'
  | 'forbidShakeMessages'
  | 'forbidMemberInvitations'
  | 'forbidStrangerMessages'
  | 'shareCurrentServer'
  | 'shareRecentServers'
  | 'shareJoinedServers'
  | 'shareFavoriteServers'
  | 'disableMessageHistory'
>;

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

// The signed-in user's side of a friends row: note, relation, block and group; the properties of MyFriend.
export type UserFriend = Pick<table_friends, 'note' | 'relationStatus' | 'isBlocked' | 'friendGroupId'>;

// The other user of one of the signed-in user's friends rows, only for the owner; currentServerId is null unless that user shares it (share_current_server), both friends rows say Friend and neither side blocks.
export type MyFriend = User &
  Pick<table_users, 'currentServerId'> & {
    properties: UserFriend;
  };

// A friend group of the signed-in user; only the owner gets it.
export type MyFriendGroup = Pick<table_friend_groups, 'friendGroupId' | 'name' | 'order'>;

// One activity of a friend in the last seven days, with the friend who did it; only the owner of the friends list gets it.
export type MyFriendActivity = Pick<table_user_activities, 'activityId' | 'content' | 'occurredAt'> & {
  user: User;
};

// A friend application with the user who sent it and when it was sent; the sender and the receiver can read it.
export type FriendApplication = Pick<table_friend_applications, 'description' | 'sentAt'> & {
  sender: User;
};

// ---------------------------------------------------------------------------
// Servers
// ---------------------------------------------------------------------------

// A server itself, the same for every reader (GET /server without userId, and the outer part of MyServer).
export type Server = Pick<
  table_servers,
  | 'serverId'
  | 'name'
  | 'avatar'
  | 'avatarUrl'
  | 'announcement'
  | 'applyNotice'
  | 'description'
  | 'displayId'
  | 'specialId'
  | 'slogan'
  | 'level'
  | 'wealth'
  | 'receiveApply'
  | 'isVerified'
  | 'isShowAvailable'
  | 'type'
  | 'visibility'
  | 'lobbyId'
  | 'receptionLobbyId'
  | 'ownerId'
  | 'foundedAt'
>;

// The signed-in user's relation to a server: list state, server-level permission and contribution; the properties of MyServer.
export type UserServer = Pick<table_user_servers, 'isOwned' | 'isRecent' | 'isFavorite' | 'lastConnectedAt'> & {
  serverPermissionLevel: Permission;
  contribution: number;
};

// A server with the signed-in user's relation to it; only the user gets it (GET /servers, GET /server with userId, serverAdd).
export type MyServer = Server & { properties: UserServer };

// A server in another user's profile lists, with the part of that user's relation the profile reads; anyone signed in can read it.
export type SharedServer = Server & {
  properties: Pick<UserServer, 'isOwned' | 'serverPermissionLevel' | 'contribution'>;
};

// A user's recent, joined and favorite servers as their share settings allow; a list is null when that user does not share it (GET /shared-servers).
export type SharedServerLists = {
  recentServers: SharedServer[] | null;
  joinedServers: SharedServer[] | null;
  favoriteServers: SharedServer[] | null;
};

// A server on the home page recommendation list with its tags and online count; public, no sign-in needed.
export type RecommendServer = Server &
  Pick<table_recommend_servers, 'tags'> & {
    online: number;
  };

// ---------------------------------------------------------------------------
// Channels (a category is a channel with type 'category')
// ---------------------------------------------------------------------------

// A channel or category itself, the same for every reader in the server (the outer part of MyChannel and of public channelUpdate).
export type Channel = Pick<
  table_channels,
  | 'channelId'
  | 'type'
  | 'name'
  | 'announcement'
  | 'order'
  | 'bitrate'
  | 'userLimit'
  | 'queueSeconds'
  | 'guestTextGapSeconds'
  | 'guestTextWaitSeconds'
  | 'guestTextMaxLength'
  | 'isLobby'
  | 'forbidText'
  | 'forbidQueue'
  | 'forbidGuestText'
  | 'forbidGuestVoice'
  | 'forbidGuestQueue'
  | 'forbidGuestUrl'
  | 'visibility'
  | 'voiceMode'
  | 'categoryId'
  | 'serverId'
>;

// The signed-in user's channel-level permission and mutes in one channel; the properties of MyChannel.
export type UserChannel = Pick<table_channel_muted_users, 'isTextMuted' | 'isVoiceMuted'> & {
  channelPermissionLevel: Permission;
};

// A channel or category with the signed-in user's relation to it, only for that user (GET /channel(s), channelAdd); password is null below ChannelMod effective permission.
export type MyChannel = Channel & { password: string | null; properties: UserChannel };

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

// A user's membership in one server: nickname, contribution, join time, server-level permission and server block; the properties of Member.
export type ServerMember = Pick<table_members, 'serverId' | 'nickname' | 'contribution' | 'joinedAt'> & {
  serverPermissionLevel: Permission;
  serverBlockedUntil: number;
};

// A member's channel-level permission and channel block in one channel; added to Member properties by GET /channel-members.
export type ChannelMember = {
  channelPermissionLevel: Permission;
  channelBlockedUntil: number;
};

// A user as a member of one server (GET /member, /server-members); GET /channel-members returns Member<ServerMember & ChannelMember>.
export type Member<P extends ServerMember = ServerMember> = User & {
  properties: P;
};

// An online member's state in the server: nickname, contribution, last channel join, mutes in the current channel and effective permission; the properties of OnlineMember.
export type ServerOnlineMember = Pick<table_members, 'serverId' | 'nickname' | 'contribution' | 'lastJoinChannelAt'> &
  Pick<table_channel_muted_users, 'isTextMuted' | 'isVoiceMuted'> & {
    effectivePermissionLevel: Permission;
  };

// A user connected to a server as its channel tree shows them to everyone connected there; currentChannelId is in this server, so share_current_server does not apply.
export type OnlineMember = User &
  Pick<table_users, 'currentChannelId'> & {
    properties: ServerOnlineMember;
  };

// One queue slot in a channel, sent as a whole list by queueMembersSet to everyone in the channel.
export type QueueMemberEntry = { userId: string; position: number; leftTime: number; isQueueControlled: boolean };

// A member application with the user who sent it and when it was sent; the applicant and the server's admins can read it.
export type MemberApplication = Pick<table_member_applications, 'serverId' | 'description' | 'sentAt'> & {
  sender: User;
};

// A member invitation with the inviting server and when it was sent; the receiver and the server's admins can read it.
export type MemberInvitation = Pick<table_member_invitations, 'description' | 'sentAt'> & {
  server: Server;
};

// ---------------------------------------------------------------------------
// Official content
// ---------------------------------------------------------------------------

// An official announcement for one region with its display window; public, no sign-in needed.
export type Announcement = Pick<table_announcements, 'announcementId' | 'title' | 'attachmentUrl' | 'link' | 'content' | 'category' | 'publishedAt' | 'showStartsAt' | 'showEndsAt'>;

// A marquee or system notification for one region with its display window; public, no sign-in needed.
export type Notification = Pick<table_notifications, 'notificationId' | 'content' | 'showStartsAt' | 'showEndsAt'>;

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

// Fields every live message carries; sentAt is when Main Service handled the send (the same value it stores in messages.sent_at).
export type Message = {
  type: 'general' | 'info' | 'warn' | 'event' | 'alert' | 'dm';
  content: string;
  parameter: Record<string, string | number | null>;
  contentMetadata: Record<string, string>;
  sentAt: number;
};

// The sender of a channel message as everyone in the channel sees it, taken when the message was sent: public user data plus the nickname and effective permission the message shows; no location (the App reads live positions from the online members).
export type ChannelMessageSender = User & { properties: Pick<ServerOnlineMember, 'nickname' | 'effectivePermissionLevel'> };

// A message a member sent to a channel; everyone in the channel gets it.
export type ChannelMessage = Message & { type: 'general'; sender: ChannelMessageSender };

// A direct message between two users; both get it. userId1 < userId2 names the conversation.
export type DirectMessage = Message & {
  type: 'dm';
  userId1: string;
  userId2: string;
  sender: User;
};

// A notice Main Service shows in a channel, server or conversation; it has no sender. actionMessage sets displaySeconds.
export type PromptMessage = Message & { type: 'alert' | 'info' | 'warn' | 'event'; displaySeconds?: number };

// Sent in place of a DirectMessage so the sender sees why the target did not get it.
export type DirectMessageNotice = PromptMessage & { userId1: string; userId2: string };

// A stored message from GET /direct-messages or /channel-messages; sender.properties.nickname is the sender's nickname in the channel's server (null in direct messages or when the sender is no longer a member).
export type HistoryMessage = Pick<table_messages, 'messageId' | 'content' | 'sentAt'> & {
  sender: User & { properties: Pick<ServerMember, 'nickname'> };
};

// Someone the signed-in user has private messages with, a stranger too but nobody they block; lastMessageAt is the sentAt of the newest message or shake. Only the user gets it.
export type MyDirectMessageConversation = { lastMessageAt: number; target: User };

// Page 1 holds the newest messages; total counts every message that matches the filter; page echoes the requested page.
export type HistoryPage = { messages: HistoryMessage[]; total: number; page: number; pageSize: number };

// ---------------------------------------------------------------------------
// Socket partial updates (the `update` of each <entity>Update event)
// ---------------------------------------------------------------------------

// userUpdate: changed fields of the signed-in user.
export type MyUserUpdate = Partial<MyUser>;

// friendUpdate: changed fields of the friend (outer, filtered like MyFriend) or of the owner's friends row (properties).
export type MyFriendUpdate = EntityUpdate<MyFriend>;

// friendGroupUpdate: changed fields of one friend group.
export type MyFriendGroupUpdate = Partial<MyFriendGroup>;

// friendApplicationUpdate: changed fields of the application; the sender and sentAt do not change.
export type FriendApplicationUpdate = Partial<Omit<FriendApplication, 'sender' | 'sentAt'>>;

// serverUpdate: changed server fields (outer, sent to every member) or changed relation fields (properties, sent to that user only).
export type MyServerUpdate = EntityUpdate<MyServer>;

// channelUpdate: changed channel fields (outer, sent to the server room; password only to ChannelMod+) or changed relation fields (properties, sent to that user only).
export type MyChannelUpdate = EntityUpdate<MyChannel>;

// serverMemberUpdate: changed public user fields or membership fields of one member.
export type MemberUpdate = EntityUpdate<Member>;

// channelMemberUpdate: changed channel-level fields of one member in one channel.
export type ChannelMemberUpdate = { properties: Partial<ChannelMember> };

// serverOnlineMemberUpdate: changed public user fields, current channel or server state of one online member.
export type OnlineMemberUpdate = EntityUpdate<OnlineMember>;

// serverMemberApplicationUpdate: changed fields of the application; the sender, the server and sentAt do not change.
export type MemberApplicationUpdate = Partial<Omit<MemberApplication, 'sender' | 'serverId' | 'sentAt'>>;

// memberInvitationUpdate: changed fields of the invitation; the server and sentAt do not change.
export type MemberInvitationUpdate = Partial<Omit<MemberInvitation, 'server' | 'sentAt'>>;
