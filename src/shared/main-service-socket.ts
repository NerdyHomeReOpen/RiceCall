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
  ChannelMemberUpdate,
  ChannelMessage,
  DirectMessage,
  DirectMessageNotice,
  FriendApplication,
  FriendApplicationUpdate,
  MemberApplication,
  MemberApplicationUpdate,
  MemberInvitation,
  MemberInvitationUpdate,
  MemberUpdate,
  Message,
  MyChannel,
  MyChannelUpdate,
  MyFriend,
  MyFriendGroup,
  MyFriendGroupUpdate,
  MyFriendUpdate,
  MyServer,
  MyServerUpdate,
  MyUserUpdate,
  OnlineMember,
  OnlineMemberUpdate,
  PromptMessage,
  QueueMemberEntry,
} from './entities';
import type { ApiFailure } from './http';
import type { ShowAction, ShowViewer } from './show-events';

export type ACK<T = unknown> = { ok: true; data: T } | { ok: false; error: ApiFailure };
export type DialogPopupData = { message?: string; parameter?: Message['parameter'] };
export type ServerDialogRequest = { type: 'dialogAlert' | 'dialogSuccess'; id: string; initialData: DialogPopupData };
export type ServerApplyMemberRequest = { type: 'applyMember'; id: string; initialData: { userId: string; serverId: string } };

// Limited to these because the data of every other popup are App-only types.
export type ServerPopupRequest = ServerDialogRequest | ServerApplyMemberRequest;

// Variadic because one event can batch several payloads.
export type ClientToServerEvents = {
  editUser: (...args: { update: Partial<table_users> }[]) => void;
  editUserSetting: (...args: { update: Partial<table_user_settings> }[]) => void;
  editFriend: (...args: { targetId: string; update: Partial<table_friends> }[]) => void;
  deleteFriend: (...args: { targetId: string }[]) => void;
  blockUser: (...args: { targetId: string }[]) => void;
  unblockUser: (...args: { targetId: string }[]) => void;
  markStranger: (...args: { targetId: string }[]) => void;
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
  blockUserFromServer: (...args: { userId: string; serverId: string; blockedUntil?: number }[]) => void;
  unblockUserFromServer: (...args: { userId: string; serverId: string }[]) => void;
  createServer: (...args: { preset: Partial<table_servers> }[]) => void;
  editServer: (...args: { serverId: string; update: Partial<table_servers> }[]) => void;
  connectChannel: (...args: { serverId: string; channelId: string; password?: string }[]) => void;
  moveUserToChannel: (...args: { userId: string; serverId: string; channelId: string }[]) => void;
  kickUserFromChannel: (...args: { userId: string; serverId: string; channelId: string }[]) => void;
  // Kicks as well, whatever blockedUntil says; both go once the App sends kickUserFromChannel.
  blockUserFromChannel: (...args: { userId: string; serverId: string; channelId: string; blockedUntil?: number }[]) => void;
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
  sendChannelMessage: (...args: { serverId: string; channelId: string; preset: Pick<ChannelMessage, 'type' | 'content'> }[]) => void;
  sendActionMessage: (...args: { serverId: string; channelId?: string; preset: { type: 'alert'; content: string } }[]) => void;
  sendDirectMessage: (...args: { targetId: string; preset: Pick<DirectMessage, 'type' | 'content'> }[]) => void;
  shakeWindow: (...args: { targetId: string }[]) => void;
};

// Return types are the ACK data so each side wraps them in ACK<T> the same way.
export type ClientToServerEventsWithAck = {
  getShowViewer: (payload: { channelId: string }) => { viewer: ShowViewer };
  sendShowGift: (payload: { channelId: string; action: ShowAction; requestId: string }) => { isDuplicate: boolean; viewer: ShowViewer };
};

// Each <entity>Update carries the changed fields in the shape of the full type: outer keys replace, properties merge key by key.
export type ServerToClientEvents = {
  tokenUpdate: (...args: { token: string }[]) => void;
  userUpdate: (...args: { update: MyUserUpdate }[]) => void;
  friendGroupAdd: (...args: { data: MyFriendGroup }[]) => void;
  friendGroupUpdate: (...args: { friendGroupId: string; update: MyFriendGroupUpdate }[]) => void;
  friendGroupRemove: (...args: { friendGroupId: string }[]) => void;
  friendAdd: (...args: { data: MyFriend }[]) => void;
  friendUpdate: (...args: { targetId: string; update: MyFriendUpdate }[]) => void;
  friendApplicationAdd: (...args: { data: FriendApplication }[]) => void;
  friendApplicationUpdate: (...args: { senderId: string; update: FriendApplicationUpdate }[]) => void;
  friendApplicationRemove: (...args: { senderId: string }[]) => void;
  serverAdd: (...args: { data: MyServer }[]) => void;
  serverUpdate: (...args: { serverId: string; update: MyServerUpdate }[]) => void;
  serverMemberUpdate: (...args: { userId: string; serverId: string; update: MemberUpdate }[]) => void;
  serverOnlineMemberAdd: (...args: { data: OnlineMember }[]) => void;
  serverOnlineMemberUpdate: (...args: { userId: string; serverId: string; update: OnlineMemberUpdate }[]) => void;
  serverOnlineMemberRemove: (...args: { userId: string; serverId: string }[]) => void;
  serverMemberApplicationAdd: (...args: { data: MemberApplication }[]) => void;
  serverMemberApplicationUpdate: (...args: { userId: string; serverId: string; update: MemberApplicationUpdate }[]) => void;
  serverMemberApplicationRemove: (...args: { userId: string; serverId: string }[]) => void;
  channelAdd: (...args: { data: MyChannel }[]) => void;
  channelUpdate: (...args: { channelId: string; update: MyChannelUpdate }[]) => void;
  channelRemove: (...args: { channelId: string }[]) => void;
  channelMemberUpdate: (...args: { userId: string; serverId: string; channelId: string; update: ChannelMemberUpdate }[]) => void;
  queueMembersSet: (...args: QueueMemberEntry[]) => void;
  memberInvitationAdd: (...args: { data: MemberInvitation }[]) => void;
  memberInvitationUpdate: (...args: { serverId: string; update: MemberInvitationUpdate }[]) => void;
  memberInvitationRemove: (...args: { serverId: string }[]) => void;
  channelMessage: (...args: (ChannelMessage | PromptMessage)[]) => void;
  actionMessage: (...args: PromptMessage[]) => void;
  directMessage: (...args: (DirectMessage | DirectMessageNotice)[]) => void;
  shakeWindow: (...args: (DirectMessage | DirectMessageNotice)[]) => void;
  // producers: everybody who speaks in the channel right now, the receiver included; Main Service up to 0.5.2 does not send it.
  joinSfuChannel: (...args: { channelId: string; producers?: { producerId: string; userId: string }[] }[]) => void;
  leaveSfuChannel: () => void;
  sfuProducerAdd: (...args: { userId: string; producerId: string; channelId: string }[]) => void;
  sfuProducerRemove: (...args: { userId: string; producerId: string }[]) => void;
  playSound: (...args: ('enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage' | 'startSpeaking' | 'stopSpeaking')[]) => void;
  openPopup: (...args: ServerPopupRequest[]) => void;
  error: (error: ApiFailure) => void;
};
