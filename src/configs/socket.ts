import type { HttpMethod } from '@/shared/api-error';

import type * as Types from '@/types';

// The first and the longest wait between the socket's own reconnection attempts; a refused handshake is retried at the same pace.
export const RECONNECT_DELAY_MS = 1000;

export const RECONNECT_DELAY_MAX_MS = 20000;
export const EMIT_EVENTS: (keyof Types.ClientToServerEventsWithAck)[] = ['createSfuTransport', 'connectSfuTransport', 'createSfuProducer', 'createSfuConsumer', 'getShowViewer', 'sendShowGift'];

// Decides retries as for HTTP: getShowViewer only reads; the SFU requests create or connect mediasoup objects and sendShowGift spends, so they are writes.
export const EMIT_EVENT_METHODS: Record<keyof Types.ClientToServerEventsWithAck, HttpMethod> = {
  getShowViewer: 'GET',
  sendShowGift: 'POST',
  createSfuTransport: 'POST',
  connectSfuTransport: 'POST',
  createSfuProducer: 'POST',
  createSfuConsumer: 'POST',
};

export const ON_EVENTS: (keyof Types.ClientToServerEvents)[] = [
  'acceptMemberInvitation',
  'addUserToQueue',
  'approveFriendApplication',
  'approveMemberApplication',
  'blockUser',
  'blockUserFromChannel',
  'blockUserFromServer',
  'clearQueue',
  'connectChannel',
  'connectServer',
  'controlQueue',
  'createChannel',
  'createFriendGroup',
  'createServer',
  'deleteChannel',
  'deleteFriend',
  'deleteFriendApplication',
  'deleteFriendGroup',
  'deleteMemberApplication',
  'deleteMemberInvitation',
  'disconnectServer',
  'editChannel',
  'editChannelPermission',
  'editFriend',
  'editFriendApplication',
  'editFriendGroup',
  'editMember',
  'editMemberApplication',
  'editMemberInvitation',
  'editServer',
  'editServerPermission',
  'editUser',
  'editUserSetting',
  'favoriteServer',
  'increaseUserQueueTime',
  'joinQueue',
  'kickUserFromChannel',
  'leaveQueue',
  'markStranger',
  'moveUserQueuePosition',
  'moveUserToChannel',
  'muteUserInChannel',
  'rejectFriendApplication',
  'rejectMemberApplication',
  'rejectMemberInvitation',
  'removeUserFromQueue',
  'sendActionMessage',
  'sendChannelMessage',
  'sendDirectMessage',
  'sendFriendApplication',
  'sendMemberApplication',
  'sendMemberInvitation',
  'shakeWindow',
  'terminateMember',
  'unblockUser',
  'unblockUserFromChannel',
  'unblockUserFromServer',
];

export const SEND_EVENTS: (keyof Types.ServerToClientEvents)[] = [
  'actionMessage',
  'channelAdd',
  'channelMemberUpdate',
  'channelMessage',
  'channelRemove',
  'channelUpdate',
  'directMessage',
  'friendAdd',
  'friendApplicationAdd',
  'friendApplicationRemove',
  'friendApplicationUpdate',
  'friendGroupAdd',
  'friendGroupRemove',
  'friendGroupUpdate',
  'friendUpdate',
  'joinSfuChannel',
  'leaveSfuChannel',
  'memberInvitationAdd',
  'memberInvitationRemove',
  'memberInvitationUpdate',
  'openPopup',
  'playSound',
  'queueMembersSet',
  'serverAdd',
  'serverMemberApplicationAdd',
  'serverMemberApplicationRemove',
  'serverMemberApplicationUpdate',
  'serverMemberUpdate',
  'serverOnlineMemberAdd',
  'serverOnlineMemberRemove',
  'serverOnlineMemberUpdate',
  'serverUpdate',
  'sfuProducerAdd',
  'sfuProducerRemove',
  'shakeWindow',
  'userUpdate',
];

// Every message key with which Main Service refuses connectServer, in an openPopup alert or an error event.
export const CONNECT_SERVER_REFUSALS: string[] = [
  'message:server-is-blocked',
  'message:blocked-by-server',
  'message:temporary-kicked-by-server',
  'message:not-receive-application',
  'message:connect-server-failed',
  'message:data-not-found',
  'message:invalid-request',
  'message:socket-error',
];

// useSFUTransport writes about these itself, and less the longer a break lasts.
export const NO_LOG_EMIT_EVENTS: (keyof Types.ClientToServerEventsWithAck)[] = ['createSfuTransport', 'connectSfuTransport', 'createSfuProducer', 'createSfuConsumer'];

export const NO_LOG_ON_EVENTS: (keyof Types.ServerToClientEvents)[] = ['queueMembersSet', 'serverOnlineMemberUpdate'];
