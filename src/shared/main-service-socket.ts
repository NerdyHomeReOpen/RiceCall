// Copied from RiceCallBlueprint/shared/main-service-socket.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
import type {
  table_channel_muted_users,
  table_channel_permissions,
  table_channels,
  table_friend_applications,
  table_friend_groups,
  table_friends,
  table_member_applications,
  table_member_invitations,
  table_members,
  table_server_permissions,
  table_servers,
  table_user_settings,
  table_users,
} from './database';
import type {
  Category,
  Channel,
  ChannelMessage,
  DirectMessage,
  DirectMessageNotice,
  Friend,
  FriendApplication,
  FriendGroup,
  Member,
  MemberApplication,
  MemberInvitation,
  Message,
  OnlineMember,
  PromptMessage,
  QueueMemberEntry,
  Server,
  User,
} from './entities';
import type { ShowAction, ShowViewer } from './show-events';

export type ACK<T = unknown> = { ok: true; data: T } | { ok: false; error: string };
export type DialogPopupData = { message?: string; parameter?: Message['parameter'] };
export type ServerDialogRequest = { type: 'dialogAlert' | 'dialogSuccess'; id: string; initialData: DialogPopupData };
export type ServerApplyMemberRequest = { type: 'applyMember'; id: string; initialData: { userId: string; serverId: string } };

// Limited to these because the data of every other popup are App-only types.
export type ServerPopupRequest = ServerDialogRequest | ServerApplyMemberRequest;

// initialData rides only on the copy sent to the receiver, who opens the conversation with targetId (backlog#2 removes it).
export type DirectMessageEvent = (DirectMessage | DirectMessageNotice) & { initialData?: { targetId: string } & Record<string, unknown> };

// Variadic because one event can batch several payloads.
export type ClientToServerEvents = {
  editUser: (...args: { update: Partial<table_users> }[]) => void;
  editUserSetting: (...args: { update: Partial<table_user_settings> }[]) => void;
  editFriend: (...args: { targetId: string; update: Partial<table_friends> }[]) => void;
  deleteFriend: (...args: { targetId: string }[]) => void;
  blockUser: (...args: { targetId: string }[]) => void;
  unblockUser: (...args: { targetId: string }[]) => void;
  stranger: (...args: { targetId: string }[]) => void;
  createFriendGroup: (...args: { preset: Partial<table_friend_groups> }[]) => void;
  editFriendGroup: (...args: { friendGroupId: string; update: Partial<table_friend_groups> }[]) => void;
  deleteFriendGroup: (...args: { friendGroupId: string }[]) => void;
  sendFriendApplication: (...args: { receiverId: string; preset: Partial<table_friend_applications>; friendGroupId: string | null }[]) => void;
  editFriendApplication: (...args: { receiverId: string; update: Partial<table_friend_applications> }[]) => void;
  deleteFriendApplication: (...args: { receiverId: string }[]) => void;
  approveFriendApplication: (...args: { senderId: string; friendGroupId: string | null; note: string }[]) => void;
  rejectFriendApplication: (...args: { senderId: string }[]) => void;
  favoriteServer: (...args: { serverId: string }[]) => void;
  connectServer: (...args: { serverId: string }[]) => void;
  disconnectServer: (...args: { serverId: string }[]) => void;
  blockUserFromServer: (...args: { userId: string; serverId: string; blockUntil?: number }[]) => void;
  unblockUserFromServer: (...args: { userId: string; serverId: string }[]) => void;
  createServer: (...args: { preset: Partial<table_servers> }[]) => void;
  editServer: (...args: { serverId: string; update: Partial<table_servers> }[]) => void;
  connectChannel: (...args: { serverId: string; channelId: string; password?: string }[]) => void;
  moveUserToChannel: (...args: { userId: string; serverId: string; channelId: string }[]) => void;
  blockUserFromChannel: (...args: { userId: string; serverId: string; channelId: string; blockUntil?: number }[]) => void;
  unblockUserFromChannel: (...args: { userId: string; serverId: string; channelId: string }[]) => void;
  createChannel: (...args: { serverId: string; preset: Partial<table_channels> }[]) => void;
  editChannel: (...args: { serverId: string; channelId: string; update: Partial<table_channels> }[]) => void;
  deleteChannel: (...args: { serverId: string; channelId: string }[]) => void;
  muteUserInChannel: (...args: { userId: string; serverId: string; channelId: string; mute: Partial<table_channel_muted_users> }[]) => void;
  editMember: (...args: { userId: string; serverId: string; update: Partial<table_members> }[]) => void;
  terminateMember: (...args: { userId: string; serverId: string }[]) => void;
  editServerPermission: (...args: { userId: string; serverId: string; update: Partial<table_server_permissions> }[]) => void;
  editChannelPermission: (...args: { userId: string; serverId: string; channelId: string; update: Partial<table_channel_permissions> }[]) => void;
  sendMemberApplication: (...args: { serverId: string; preset: Partial<table_member_applications> }[]) => void;
  editMemberApplication: (...args: { serverId: string; update: Partial<table_member_applications> }[]) => void;
  deleteMemberApplication: (...args: { serverId: string }[]) => void;
  approveMemberApplication: (...args: { userId: string; serverId: string }[]) => void;
  rejectMemberApplication: (...args: { userId: string; serverId: string }[]) => void;
  sendMemberInvitation: (...args: { receiverId: string; serverId: string; preset: Partial<table_member_invitations> }[]) => void;
  editMemberInvitation: (...args: { receiverId: string; serverId: string; update: Partial<table_member_invitations> }[]) => void;
  deleteMemberInvitation: (...args: { receiverId: string; serverId: string }[]) => void;
  acceptMemberInvitation: (...args: { serverId: string }[]) => void;
  rejectMemberInvitation: (...args: { serverId: string }[]) => void;
  joinQueue: (...args: { serverId: string; channelId: string; position?: number }[]) => void;
  addUserToQueue: (...args: { serverId: string; channelId: string; userId: string }[]) => void;
  leaveQueue: (...args: { serverId: string; channelId: string }[]) => void;
  removeUserFromQueue: (...args: { serverId: string; channelId: string; userId: string }[]) => void;
  clearQueue: (...args: { serverId: string; channelId: string }[]) => void;
  increaseUserQueueTime: (...args: { serverId: string; channelId: string; userId: string }[]) => void;
  moveUserQueuePosition: (...args: { serverId: string; channelId: string; userId: string; position: number }[]) => void;
  controlQueue: (...args: { serverId: string; channelId: string }[]) => void;
  channelMessage: (...args: { serverId: string; channelId: string; preset: Pick<ChannelMessage, 'type' | 'content'> }[]) => void;
  actionMessage: (...args: { serverId: string; channelId?: string; preset: { type: 'alert'; content: string } }[]) => void;
  directMessage: (...args: { targetId: string; preset: Pick<DirectMessage, 'type' | 'content'> }[]) => void;
  shakeWindow: (...args: { targetId: string }[]) => void;
};

// Return types are the ACK data so each side wraps them in ACK<T> the same way.
export type ClientToServerEventsWithAck = {
  showViewer: (payload: { channelId: string }) => { viewer: ShowViewer };
  showGift: (payload: { channelId: string; action: ShowAction; requestId: string }) => { isDuplicate: boolean; viewer: ShowViewer };
};

export type ServerToClientEvents = {
  tokenUpdate: (...args: { token: string }[]) => void;
  userUpdate: (...args: { update: Partial<User> }[]) => void;
  friendGroupAdd: (...args: { data: FriendGroup }[]) => void;
  friendGroupUpdate: (...args: { friendGroupId: string; update: Partial<FriendGroup> }[]) => void;
  friendGroupRemove: (...args: { friendGroupId: string }[]) => void;
  friendAdd: (...args: { data: Friend }[]) => void;
  friendUpdate: (...args: { targetId: string; update: Partial<Friend> }[]) => void;
  friendApplicationAdd: (...args: { data: FriendApplication }[]) => void;
  friendApplicationUpdate: (...args: { senderId: string; update: Partial<FriendApplication> }[]) => void;
  friendApplicationRemove: (...args: { senderId: string }[]) => void;
  serverAdd: (...args: { data: Server }[]) => void;
  serverUpdate: (...args: { serverId: string; update: Partial<Server> }[]) => void;
  serverMemberUpdate: (...args: { userId: string; serverId: string; update: Partial<Member> }[]) => void;
  serverOnlineMemberAdd: (...args: { data: OnlineMember }[]) => void;
  serverOnlineMemberUpdate: (...args: { userId: string; serverId: string; update: Partial<OnlineMember> }[]) => void;
  serverOnlineMemberRemove: (...args: { userId: string; serverId: string }[]) => void;
  serverMemberApplicationAdd: (...args: { data: MemberApplication }[]) => void;
  serverMemberApplicationUpdate: (...args: { userId: string; serverId: string; update: Partial<MemberApplication> }[]) => void;
  serverMemberApplicationRemove: (...args: { userId: string; serverId: string }[]) => void;
  channelAdd: (...args: { data: Channel | Category }[]) => void;
  channelUpdate: (...args: { channelId: string; update: Partial<Channel | Category> }[]) => void;
  channelRemove: (...args: { channelId: string }[]) => void;
  channelMemberUpdate: (...args: { userId: string; serverId: string; channelId: string; update: Partial<Member> }[]) => void;
  queueMembersSet: (...args: QueueMemberEntry[]) => void;
  memberInvitationAdd: (...args: { data: MemberInvitation }[]) => void;
  memberInvitationUpdate: (...args: { serverId: string; update: Partial<MemberInvitation> }[]) => void;
  memberInvitationRemove: (...args: { serverId: string }[]) => void;
  channelMessage: (...args: (ChannelMessage | PromptMessage)[]) => void;
  actionMessage: (...args: PromptMessage[]) => void;
  directMessage: (...args: DirectMessageEvent[]) => void;
  shakeWindow: (...args: DirectMessageEvent[]) => void;
  sfuJoined: (...args: { channelId: string }[]) => void;
  sfuLeft: () => void;
  sfuProducerAdd: (...args: { userId: string; producerId: string; channelId: string }[]) => void;
  sfuProducerRemove: (...args: { userId: string; producerId: string }[]) => void;
  playSound: (...args: ('enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage' | 'startSpeaking' | 'stopSpeaking')[]) => void;
  openPopup: (...args: ServerPopupRequest[]) => void;
  error: (error: { code: number; message: string }) => void;
};
