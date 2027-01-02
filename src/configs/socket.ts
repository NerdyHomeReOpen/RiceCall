import type { HttpMethod } from '@/shared/api-error';
import type { ServerToClientEvents } from '@/shared/main-service-socket';

import type * as Types from '@/types';

// The main process keeps the token and shows the failures itself.
type RelayedEvent = Exclude<keyof ServerToClientEvents, 'tokenUpdate' | 'error'>;

// The first and the longest wait between the socket's own reconnection attempts; a refused handshake is retried at the same pace.
export const RECONNECT_DELAY_MS = 1000;

export const RECONNECT_DELAY_MAX_MS = 20000;

// Decides retries as for HTTP: getShowViewer only reads; the SFU requests create or connect mediasoup objects and sendShowGift spends, so they are writes.
export const EMIT_EVENT_METHODS: Record<keyof Types.SocketRequests, HttpMethod> = {
  getShowViewer: 'GET',
  sendShowGift: 'POST',
  createSfuTransport: 'POST',
  connectSfuTransport: 'POST',
  createSfuProducer: 'POST',
  createSfuConsumer: 'POST',
};

export const EMIT_EVENTS = Object.keys(EMIT_EVENT_METHODS) as (keyof Types.SocketRequests)[];

// Objects and not lists, so that an event that is missing or too many does not compile.
const SENT_EVENTS: Record<keyof Types.SocketActions, true> = {
  acceptMemberInvitation: true,
  addUserToQueue: true,
  approveFriendApplication: true,
  approveMemberApplication: true,
  blockUser: true,
  blockUserFromServer: true,
  clearQueue: true,
  connectChannel: true,
  connectServer: true,
  controlQueue: true,
  createChannel: true,
  createFriendGroup: true,
  createServer: true,
  deleteChannel: true,
  deleteFriend: true,
  deleteFriendApplication: true,
  deleteFriendGroup: true,
  deleteMemberApplication: true,
  deleteMemberInvitation: true,
  disconnectServer: true,
  editChannel: true,
  editChannelPermission: true,
  editFriend: true,
  editFriendApplication: true,
  editFriendGroup: true,
  editMember: true,
  editMemberApplication: true,
  editMemberInvitation: true,
  editServer: true,
  editServerPermission: true,
  editUser: true,
  editUserSetting: true,
  favoriteServer: true,
  increaseUserQueueTime: true,
  joinQueue: true,
  kickUserFromChannel: true,
  leaveQueue: true,
  moveUserQueuePosition: true,
  moveUserToChannel: true,
  muteUserInChannel: true,
  rejectFriendApplication: true,
  rejectMemberApplication: true,
  rejectMemberInvitation: true,
  removeRecentServer: true,
  removeUserFromQueue: true,
  sendActionMessage: true,
  sendChannelMessage: true,
  sendDirectMessage: true,
  sendFriendApplication: true,
  sendMemberApplication: true,
  sendMemberInvitation: true,
  shakeWindow: true,
  terminateMember: true,
  unblockUser: true,
  unblockUserFromServer: true,
};

export const ON_EVENTS = Object.keys(SENT_EVENTS) as (keyof Types.SocketActions)[];

const RELAYED_EVENTS: Record<RelayedEvent, true> = {
  actionMessage: true,
  channelAdd: true,
  channelMemberUpdate: true,
  channelMessage: true,
  channelRemove: true,
  channelUpdate: true,
  directMessage: true,
  friendAdd: true,
  friendApplicationAdd: true,
  friendApplicationRemove: true,
  friendApplicationUpdate: true,
  friendGroupAdd: true,
  friendGroupRemove: true,
  friendGroupUpdate: true,
  friendUpdate: true,
  joinSfuChannel: true,
  leaveSfuChannel: true,
  memberInvitationAdd: true,
  memberInvitationRemove: true,
  memberInvitationUpdate: true,
  openPopup: true,
  playSound: true,
  queueMembersSet: true,
  serverAdd: true,
  serverMemberApplicationAdd: true,
  serverMemberApplicationRemove: true,
  serverMemberApplicationUpdate: true,
  serverMemberUpdate: true,
  serverOnlineMemberAdd: true,
  serverOnlineMemberRemove: true,
  serverOnlineMemberUpdate: true,
  serverUpdate: true,
  sfuProducerAdd: true,
  sfuProducerRemove: true,
  shakeWindow: true,
  userUpdate: true,
};

export const SEND_EVENTS = Object.keys(RELAYED_EVENTS) as RelayedEvent[];

// Main Service does not allow these at the moment, which is no error: the App says so in a plain message.
export const PLAIN_REFUSALS: string[] = [
  'message:blocked-by-channel-visibility',
  'message:blocked-by-server',
  'message:blocked-by-server-visibility',
  'message:channel-is-full',
  'message:not-receive-application',
  'message:server-does-not-receive-applications',
  'message:server-is-blocked',
  'message:target-forbid-friend-applications',
  'message:target-forbid-member-invitations',
  'message:wrong-password',
];

// useSFUTransport writes about these itself, and less the longer a break lasts.
export const NO_LOG_EMIT_EVENTS: (keyof Types.SocketRequests)[] = ['createSfuTransport', 'connectSfuTransport', 'createSfuProducer', 'createSfuConsumer'];

export const NO_LOG_ON_EVENTS: (keyof Types.ServerToClientEvents)[] = ['queueMembersSet', 'serverOnlineMemberUpdate'];
