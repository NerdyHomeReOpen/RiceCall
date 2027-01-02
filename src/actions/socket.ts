import { t } from 'i18next';

import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { Env } from '@/utils/env';
import { getChannelDisplayName } from '@/utils/language';

import { openAlertDialog, openApplyMember, openChannelPassword } from './popup';

export async function acceptMemberInvitation(serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('acceptMemberInvitation', { serverId });
}

export async function addMemberToQueue(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('addUserToQueue', { userId, serverId, channelId });
}

export function applyMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], canReceiveApplication: boolean): void {
  if (!canReceiveApplication) openAlertDialog('cannot-apply-member', {}, () => {});
  else openApplyMember(userId, serverId);
}

export async function approveFriendApplication(
  senderId: Types.User['userId'],
  friendGroupId: Types.MyFriendGroup['friendGroupId'] | null,
  friendNote: Types.UserFriend['note'],
): Promise<ApiResult<null>> {
  return await ipc.socket.send('approveFriendApplication', { senderId, friendGroupId, note: friendNote });
}

export async function approveMemberApplication(userId: Types.User['userId'], serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('approveMemberApplication', { userId, serverId });
}

export function blockUser(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog('confirm-block-user', { '0': targetName }, () => ipc.socket.send('blockUser', { targetId }));
}

export async function blockMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId'], blockedUntil: number): Promise<ApiResult<null>> {
  const [blocked, terminated] = await Promise.all([ipc.socket.send('blockUserFromServer', { userId, serverId, blockedUntil }), ipc.socket.send('terminateMember', { userId, serverId })]);
  return blocked.ok ? terminated : blocked;
}

export async function broadcastChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], preset: { type: 'alert'; content: string }): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendActionMessage', { serverId, channelId, preset });
}

export async function broadcastServer(serverId: Types.Server['serverId'], preset: { type: 'alert'; content: string }): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendActionMessage', { serverId, preset });
}

export function clearQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog('confirm-clear-queue', {}, () => ipc.socket.send('clearQueue', { serverId, channelId }));
}

export function connectChannel(serverId: Types.Server['serverId'], channel: Pick<Types.Channel, 'channelId' | 'name' | 'isLobby'>, isPasswordNeeded: boolean): void {
  const { channelId } = channel;

  if (isPasswordNeeded) openChannelPassword(getChannelDisplayName(channel, t), (password) => ipc.socket.send('connectChannel', { serverId, channelId, password }));
  else ipc.socket.send('connectChannel', { serverId, channelId });
}

export async function controlQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('controlQueue', { serverId, channelId });
}

export async function createChannel(serverId: Types.Server['serverId'], preset: { name: string } & Partial<Types.table_channels>): Promise<ApiResult<{ channelId: string }>> {
  return await ipc.socket.send('createChannel', { serverId, preset });
}

export async function createServer(preset: { name: string } & Partial<Types.table_servers>): Promise<ApiResult<{ serverId: string }>> {
  return await ipc.socket.send('createServer', { preset });
}

export function deleteChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], channelName: Types.Channel['name']): void {
  openAlertDialog('confirm-delete-channel', { '0': channelName }, () => ipc.socket.send('deleteChannel', { serverId, channelId }));
}

export function deleteFriend(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog('confirm-delete-friend', { '0': targetName }, () => ipc.socket.send('deleteFriend', { targetId }));
}

export function deleteFriendApplication(receiverId: Types.User['userId']): void {
  openAlertDialog('confirm-delete-friend-application', {}, () => ipc.socket.send('deleteFriendApplication', { receiverId }));
}

export function deleteFriendGroup(friendGroupId: Types.MyFriendGroup['friendGroupId'], friendGroupName: Types.MyFriendGroup['name']): void {
  openAlertDialog('confirm-delete-friend-group', { '0': friendGroupName }, () => ipc.socket.send('deleteFriendGroup', { friendGroupId }));
}

export async function editChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], update: Partial<Types.table_channels>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editChannel', { serverId, channelId, update });
}

export async function editChannelPermission(
  userId: Types.User['userId'],
  serverId: Types.Server['serverId'],
  channelId: Types.Channel['channelId'],
  update: Partial<Types.table_channel_permissions>,
): Promise<ApiResult<null>> {
  return await ipc.socket.send('editChannelPermission', { userId, serverId, channelId, update });
}

export async function editChannels(serverId: Types.Server['serverId'], updates: Partial<Types.table_channels>[]): Promise<ApiResult<null>> {
  return await ipc.socket.send(
    'editChannel',
    updates.map(({ channelId, ...update }) => ({ serverId, channelId: channelId!, update })),
  );
}

export async function editFriend(targetId: Types.User['userId'], update: Partial<Types.table_friends>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editFriend', { targetId, update });
}

export async function editFriendApplication(receiverId: Types.User['userId'], update: Partial<Types.table_friend_applications>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editFriendApplication', { receiverId, update });
}

export async function editFriendGroup(friendGroupId: Types.MyFriendGroup['friendGroupId'], update: Partial<Types.table_friend_groups>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editFriendGroup', { friendGroupId, update });
}

export async function editMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_members>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editMember', { userId, serverId, update });
}

export async function editMemberApplication(serverId: Types.Server['serverId'], update: Partial<Types.table_member_applications>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editMemberApplication', { serverId, update });
}

export async function editMemberInvitation(receiverId: Types.Member['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_member_invitations>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editMemberInvitation', { receiverId, serverId, update });
}

export async function editServer(serverId: Types.Server['serverId'], update: Partial<Types.table_servers>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editServer', { serverId, update });
}

export async function editServerPermission(userId: Types.User['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_server_permissions>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editServerPermission', { userId, serverId, update });
}

export async function editUser(update: Partial<Types.table_users>): Promise<ApiResult<null>> {
  return await ipc.socket.send('editUser', { update });
}

export async function editUserStatus(status: Types.User['status']): Promise<ApiResult<null>> {
  return await ipc.socket.send('editUser', { update: { status } });
}

export async function favoriteServer(serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('favoriteServer', { serverId });
}

export async function forbidMemberTextInChannel(
  userId: Types.User['userId'],
  serverId: Types.Server['serverId'],
  channelId: Types.Channel['channelId'],
  isTextMuted: boolean,
): Promise<ApiResult<null>> {
  return await ipc.socket.send('muteUserInChannel', { userId, serverId, channelId, mute: { isTextMuted } });
}

export async function forbidMemberVoiceInChannel(
  userId: Types.User['userId'],
  serverId: Types.Server['serverId'],
  channelId: Types.Channel['channelId'],
  isVoiceMuted: boolean,
): Promise<ApiResult<null>> {
  return await ipc.socket.send('muteUserInChannel', { userId, serverId, channelId, mute: { isVoiceMuted } });
}

export async function increaseMemberQueueTime(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('increaseUserQueueTime', { serverId, channelId, userId });
}

// submit runs the sending, for a window that has more to do with it.
export function inviteFriendsToServer(
  friendIds: Types.User['userId'][],
  server: Pick<Types.Server, 'name' | 'specialId' | 'displayId'>,
  submit: (send: () => void) => unknown = (send) => send(),
): void {
  openAlertDialog('invite-friend-to-server-confirm', { '0': friendIds.length, '1': server.name }, () => {
    const invitationLink = `${Env.get().WEBSITE_PUBLIC_URL}/join?serverDisplayId=${server.specialId || server.displayId}`;
    const content = `<a href='${invitationLink}' type='invitation' customLink='true' >${invitationLink}</a>`;
    submit(() => friendIds.forEach((friendId) => sendMessage(friendId, { type: 'dm', content, attachmentIds: [] })));
  });
}

export async function joinQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position?: number): Promise<ApiResult<null>> {
  return await ipc.socket.send('joinQueue', { serverId, channelId, position });
}

export function kickMemberFromChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], userName: Types.User['name']): void {
  openAlertDialog('confirm-kick-user-from-channel', { '0': userName }, () => ipc.socket.send('kickUserFromChannel', { userId, serverId, channelId }));
}

export function kickMembersFromServer(userIds: Types.User['userId'][], serverId: Types.Server['serverId']): void {
  openAlertDialog('confirm-kick-users-from-server', { '0': userIds.length }, () =>
    ipc.socket.send(
      'blockUserFromServer',
      userIds.map((userId) => ({ userId, serverId })),
    ),
  );
}

export async function leaveQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('leaveQueue', { serverId, channelId });
}

export async function leaveServer(serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('disconnectServer', { serverId });
}

export function moveAllMembersToChannel(userIds: Types.User['userId'][], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog('confirm-move-members-to-channel', { '0': userIds.length }, () =>
    ipc.socket.send(
      'moveUserToChannel',
      userIds.map((userId) => ({ userId, serverId, channelId })),
    ),
  );
}

export async function moveMemberQueuePositionDown(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position: number): Promise<ApiResult<null>> {
  return await ipc.socket.send('moveUserQueuePosition', { serverId, channelId, userId, position });
}

export async function moveMemberQueuePositionUp(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position: number): Promise<ApiResult<null>> {
  return await ipc.socket.send('moveUserQueuePosition', { serverId, channelId, userId, position });
}

export function moveMemberToChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog('confirm-move-members-to-channel', { '0': 1 }, () => ipc.socket.send('moveUserToChannel', { userId, serverId, channelId }));
}

export function rejectAllFriendApplication(friendApplications: Types.FriendApplication[]): void {
  if (friendApplications.length === 0) return;

  openAlertDialog('confirm-reject-all-friend-application', {}, () =>
    ipc.socket.send(
      'rejectFriendApplication',
      friendApplications.map((item) => ({ senderId: item.sender.userId })),
    ),
  );
}

export function rejectAllMemberInvitation(memberInvitations: Types.MemberInvitation[]): void {
  if (memberInvitations.length === 0) return;

  openAlertDialog('confirm-reject-all-member-invitation', {}, () =>
    ipc.socket.send(
      'rejectMemberInvitation',
      memberInvitations.map((item) => ({ serverId: item.server.serverId })),
    ),
  );
}

export function rejectFriendApplication(senderId: Types.User['userId'], senderName: Types.User['name']): void {
  openAlertDialog('confirm-reject-friend-application', { 0: senderName }, () => ipc.socket.send('rejectFriendApplication', { senderId }));
}

export async function rejectMemberApplication(userId: Types.User['userId'], serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('rejectMemberApplication', { userId, serverId });
}

export async function rejectMemberInvitation(serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('rejectMemberInvitation', { serverId });
}

export function removeMemberFromQueue(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], userName: Types.User['name']): void {
  openAlertDialog('confirm-remove-from-queue', { '0': userName }, () => ipc.socket.send('removeUserFromQueue', { serverId, channelId, userId }));
}

export async function removeRecentServer(serverId: Types.Server['serverId']): Promise<ApiResult<null>> {
  return await ipc.socket.send('removeRecentServer', { serverId });
}

export async function sendChannelMessage(
  serverId: Types.Server['serverId'],
  channelId: Types.Channel['channelId'],
  preset: Pick<Types.ChannelMessage, 'type' | 'content'> & { attachmentIds: string[] },
): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendChannelMessage', { serverId, channelId, preset });
}

export async function sendFriendApplication(
  receiverId: Types.User['userId'],
  preset: Partial<Types.table_friend_applications>,
  friendGroupId: Types.MyFriendGroup['friendGroupId'] | null,
): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendFriendApplication', { receiverId, preset, friendGroupId });
}

export async function sendMemberApplication(serverId: Types.Server['serverId'], preset: Partial<Types.table_member_applications>): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendMemberApplication', { serverId, preset });
}

export async function sendMemberInvitation(receiverId: Types.Member['userId'], serverId: Types.Server['serverId'], preset: Partial<Types.table_member_invitations>): Promise<ApiResult<null>> {
  return await ipc.socket.send('sendMemberInvitation', { receiverId, serverId, preset });
}

export async function sendMessage(targetId: Types.User['userId'], preset: Pick<Types.DirectMessage, 'type' | 'content'> & { attachmentIds: string[] }): Promise<ApiResult<{ isDelivered: boolean }>> {
  return await ipc.socket.send('sendDirectMessage', { targetId, preset });
}

export function terminateMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog('confirm-terminate-membership', { '0': userName }, () => ipc.socket.send('terminateMember', { userId, serverId }));
}

export function unblockUser(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog('confirm-unblock-user', { '0': targetName }, () => ipc.socket.send('unblockUser', { targetId }));
}

export function unblockMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog('confirm-remove-from-blacklist', { '0': userName }, () => ipc.socket.send('unblockUserFromServer', { userId, serverId }));
}
