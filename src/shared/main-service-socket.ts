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

// One event can take several changes of the same kind, and is answered once.
export type OneOrMany<T> = T | T[];

// Every event is answered with an ACK, after the changes that it made have been sent. The return type is the data of a success; each side wraps it in ACK<T>.
export type ClientToServerEvents = {
  editUser: (payload: { update: Partial<table_users> }) => null;
  editUserSetting: (payload: { update: Partial<table_user_settings> }) => null;
  editFriend: (payload: { targetId: string; update: Partial<table_friends> }) => null;
  deleteFriend: (payload: { targetId: string }) => null;
  blockUser: (payload: { targetId: string }) => null;
  unblockUser: (payload: { targetId: string }) => null;
  createFriendGroup: (payload: { preset: { name: string } & Partial<table_friend_groups> }) => null;
  editFriendGroup: (payload: { friendGroupId: string; update: Partial<table_friend_groups> }) => null;
  deleteFriendGroup: (payload: { friendGroupId: string }) => null;
  sendFriendApplication: (payload: { receiverId: string; preset: Partial<table_friend_applications>; friendGroupId: string | null }) => null;
  editFriendApplication: (payload: { receiverId: string; update: Partial<table_friend_applications> }) => null;
  deleteFriendApplication: (payload: { receiverId: string }) => null;
  approveFriendApplication: (payload: { senderId: string; friendGroupId: string | null; note: string }) => null;
  rejectFriendApplication: (payload: OneOrMany<{ senderId: string }>) => null;
  favoriteServer: (payload: { serverId: string }) => null;
  removeRecentServer: (payload: { serverId: string }) => null;
  // Not entered: a hidden group that takes applications opens the window for one instead.
  connectServer: (payload: { serverId: string }) => { hasEntered: boolean };
  disconnectServer: (payload: { serverId: string }) => null;
  blockUserFromServer: (payload: OneOrMany<{ userId: string; serverId: string; blockedUntil?: number }>) => null;
  unblockUserFromServer: (payload: { userId: string; serverId: string }) => null;
  createServer: (payload: { preset: { name: string } & Partial<table_servers> }) => { serverId: string };
  editServer: (payload: { serverId: string; update: Partial<table_servers> }) => null;
  connectChannel: (payload: { serverId: string; channelId: string; password?: string }) => null;
  moveUserToChannel: (payload: OneOrMany<{ userId: string; serverId: string; channelId: string }>) => null;
  kickUserFromChannel: (payload: { userId: string; serverId: string; channelId: string }) => null;
  createChannel: (payload: { serverId: string; preset: { name: string } & Partial<table_channels> }) => { channelId: string };
  editChannel: (payload: OneOrMany<{ serverId: string; channelId: string; update: Partial<table_channels> }>) => null;
  deleteChannel: (payload: { serverId: string; channelId: string }) => null;
  muteUserInChannel: (payload: { userId: string; serverId: string; channelId: string; mute: Partial<table_channel_muted_users> }) => null;
  editMember: (payload: { userId: string; serverId: string; update: Partial<table_members> }) => null;
  terminateMember: (payload: { userId: string; serverId: string }) => null;
  editServerPermission: (payload: { userId: string; serverId: string; update: Partial<table_server_permissions> }) => null;
  editChannelPermission: (payload: { userId: string; serverId: string; channelId: string; update: Partial<table_channel_permissions> }) => null;
  sendMemberApplication: (payload: { serverId: string; preset: Partial<table_member_applications> }) => null;
  editMemberApplication: (payload: { serverId: string; update: Partial<table_member_applications> }) => null;
  deleteMemberApplication: (payload: { serverId: string }) => null;
  approveMemberApplication: (payload: { userId: string; serverId: string }) => null;
  rejectMemberApplication: (payload: { userId: string; serverId: string }) => null;
  sendMemberInvitation: (payload: { receiverId: string; serverId: string; preset: Partial<table_member_invitations> }) => null;
  editMemberInvitation: (payload: { receiverId: string; serverId: string; update: Partial<table_member_invitations> }) => null;
  deleteMemberInvitation: (payload: { receiverId: string; serverId: string }) => null;
  acceptMemberInvitation: (payload: { serverId: string }) => null;
  rejectMemberInvitation: (payload: OneOrMany<{ serverId: string }>) => null;
  joinQueue: (payload: { serverId: string; channelId: string; position?: number }) => null;
  addUserToQueue: (payload: { serverId: string; channelId: string; userId: string }) => null;
  leaveQueue: (payload: { serverId: string; channelId: string }) => null;
  removeUserFromQueue: (payload: { serverId: string; channelId: string; userId: string }) => null;
  clearQueue: (payload: { serverId: string; channelId: string }) => null;
  increaseUserQueueTime: (payload: { serverId: string; channelId: string; userId: string }) => null;
  moveUserQueuePosition: (payload: { serverId: string; channelId: string; userId: string; position: number }) => null;
  controlQueue: (payload: { serverId: string; channelId: string }) => null;
  sendChannelMessage: (payload: { serverId: string; channelId: string; preset: Pick<ChannelMessage, 'type' | 'content'> & { attachmentIds: string[] } }) => null;
  sendActionMessage: (payload: { serverId: string; channelId?: string; preset: { type: 'alert'; content: string } }) => null;
  // Not delivered to somebody who takes no messages from strangers. That is no failure: the sender gets a `directMessage` that says so.
  sendDirectMessage: (payload: { targetId: string; preset: Pick<DirectMessage, 'type' | 'content'> & { attachmentIds: string[] } }) => { isDelivered: boolean };
  shakeWindow: (payload: { targetId: string }) => null;
  getShowViewer: (payload: { channelId: string }) => { viewer: ShowViewer };
  sendShowGift: (payload: { channelId: string; action: ShowAction; requestId: string }) => { isDuplicate: boolean; viewer: ShowViewer };
};

// What keeps and ends the connection itself. Neither is a request of the user: a heartbeat is answered without an ACK around it, and who leaves waits for no answer.
export type ConnectionEvents = {
  heartbeat: (payload: { seq: number }) => { seq: number; t: number };
  disconnectUser: () => void;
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
  // producers: everybody who speaks in the channel right now, the receiver included.
  joinSfuChannel: (...args: { channelId: string; producers: { producerId: string; userId: string }[] }[]) => void;
  leaveSfuChannel: () => void;
  sfuProducerAdd: (...args: { userId: string; producerId: string; channelId: string }[]) => void;
  sfuProducerRemove: (...args: { userId: string; producerId: string }[]) => void;
  playSound: (...args: ('enterVoiceChannel' | 'leaveVoiceChannel' | 'receiveChannelMessage' | 'receiveDirectMessage' | 'startSpeaking' | 'stopSpeaking')[]) => void;
  openPopup: (...args: ServerPopupRequest[]) => void;
  error: (error: ApiFailure) => void;
};
