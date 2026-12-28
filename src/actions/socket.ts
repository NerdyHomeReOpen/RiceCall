import { t } from 'i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { Env } from '@/utils/env';
import { getChannelDisplayName } from '@/utils/language';

import { openAlertDialog, openApplyMember, openChannelPassword } from './popup';

export function acceptMemberInvitation(serverId: Types.Server['serverId']): void {
  ipc.socket.send('acceptMemberInvitation', { serverId });
}

export function addMemberToQueue(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.socket.send('addUserToQueue', { userId, serverId, channelId });
}

export function applyMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], canReceiveApplication: boolean): void {
  if (!canReceiveApplication) openAlertDialog(t('cannot-apply-member'), () => {});
  else openApplyMember(userId, serverId);
}

export function approveFriendApplication(senderId: Types.User['userId'], friendGroupId: Types.MyFriendGroup['friendGroupId'] | null, friendNote: Types.UserFriend['note']): void {
  ipc.socket.send('approveFriendApplication', { senderId, friendGroupId, note: friendNote });
}

export function approveMemberApplication(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.socket.send('approveMemberApplication', { userId, serverId });
}

export function blockUser(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog(t('confirm-block-user', { '0': targetName }), () => ipc.socket.send('blockUser', { targetId }));
}

export function blockMemberFromChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], blockedUntil: number): void {
  ipc.socket.send('blockUserFromChannel', { userId, serverId, channelId, blockedUntil });
}

export function blockMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId'], blockedUntil: number): void {
  ipc.socket.send('blockUserFromServer', { userId, serverId, blockedUntil });
  ipc.socket.send('terminateMember', { userId, serverId });
}

export function broadcastChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], preset: { type: 'alert'; content: string }): void {
  ipc.socket.send('sendActionMessage', { serverId, channelId, preset });
}

export function broadcastServer(serverId: Types.Server['serverId'], preset: { type: 'alert'; content: string }): void {
  ipc.socket.send('sendActionMessage', { serverId, preset });
}

export function clearQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog(t('confirm-clear-queue'), () => ipc.socket.send('clearQueue', { serverId, channelId }));
}

export function connectChannel(serverId: Types.Server['serverId'], channel: Pick<Types.Channel, 'channelId' | 'name' | 'isLobby'>, isPasswordNeeded: boolean): void {
  const { channelId } = channel;

  if (isPasswordNeeded) openChannelPassword(getChannelDisplayName(channel, t), (password) => ipc.socket.send('connectChannel', { serverId, channelId, password }));
  else ipc.socket.send('connectChannel', { serverId, channelId });
}

export function controlQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.socket.send('controlQueue', { serverId, channelId });
}

export function createChannel(serverId: Types.Server['serverId'], preset: Partial<Types.table_channels>): void {
  ipc.socket.send('createChannel', { serverId, preset });
}

export function createServer(preset: Partial<Types.table_servers>): void {
  ipc.socket.send('createServer', { preset });
}

export function deleteChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], channelName: Types.Channel['name']): void {
  openAlertDialog(t('confirm-delete-channel', { '0': channelName }), () => ipc.socket.send('deleteChannel', { serverId, channelId }));
}

export function deleteFriend(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog(t('confirm-delete-friend', { '0': targetName }), () => ipc.socket.send('deleteFriend', { targetId }));
}

export function deleteFriendApplication(receiverId: Types.User['userId']): void {
  openAlertDialog(t('confirm-delete-friend-application'), () => ipc.socket.send('deleteFriendApplication', { receiverId }));
}

export function deleteFriendGroup(friendGroupId: Types.MyFriendGroup['friendGroupId'], friendGroupName: Types.MyFriendGroup['name']): void {
  openAlertDialog(t('confirm-delete-friend-group', { '0': friendGroupName }), () => ipc.socket.send('deleteFriendGroup', { friendGroupId }));
}

export function editChannel(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], update: Partial<Types.table_channels>): void {
  ipc.socket.send('editChannel', { serverId, channelId, update });
}

export function editChannelPermission(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], update: Partial<Types.table_channel_permissions>): void {
  ipc.socket.send('editChannelPermission', { userId, serverId, channelId, update });
}

export function editChannels(serverId: Types.Server['serverId'], updates: Partial<Types.table_channels>[]): void {
  ipc.socket.send('editChannel', ...updates.map(({ channelId, ...update }) => ({ serverId, channelId: channelId!, update })));
}

export function editFriend(targetId: Types.User['userId'], update: Partial<Types.table_friends>): void {
  ipc.socket.send('editFriend', { targetId, update });
}

export function editFriendApplication(receiverId: Types.User['userId'], update: Partial<Types.table_friend_applications>): void {
  ipc.socket.send('editFriendApplication', { receiverId, update });
}

export function editFriendGroup(friendGroupId: Types.MyFriendGroup['friendGroupId'], update: Partial<Types.table_friend_groups>): void {
  ipc.socket.send('editFriendGroup', { friendGroupId, update });
}

export function editMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_members>): void {
  ipc.socket.send('editMember', { userId, serverId, update });
}

export function editMemberApplication(serverId: Types.Server['serverId'], update: Partial<Types.table_member_applications>): void {
  ipc.socket.send('editMemberApplication', { serverId, update });
}

export function editMemberInvitation(receiverId: Types.Member['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_member_invitations>): void {
  ipc.socket.send('editMemberInvitation', { receiverId, serverId, update });
}

export function editServer(serverId: Types.Server['serverId'], update: Partial<Types.table_servers>): void {
  ipc.socket.send('editServer', { serverId, update });
}

export function editServerPermission(userId: Types.User['userId'], serverId: Types.Server['serverId'], update: Partial<Types.table_server_permissions>): void {
  ipc.socket.send('editServerPermission', { userId, serverId, update });
}

export function editUser(update: Partial<Types.table_users>): void {
  ipc.socket.send('editUser', { update });
}

export function editUserStatus(status: Types.User['status']): void {
  ipc.socket.send('editUser', { update: { status } });
}

export function favoriteServer(serverId: Types.Server['serverId']): void {
  ipc.socket.send('favoriteServer', { serverId });
}

export function forbidMemberTextInChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], isTextMuted: boolean): void {
  ipc.socket.send('muteUserInChannel', { userId, serverId, channelId, mute: { isTextMuted } });
}

export function forbidMemberVoiceInChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], isVoiceMuted: boolean): void {
  ipc.socket.send('muteUserInChannel', { userId, serverId, channelId, mute: { isVoiceMuted } });
}

export function increaseMemberQueueTime(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.socket.send('increaseUserQueueTime', { serverId, channelId, userId });
}

// submit runs the sending, for a window that has more to do with it.
export function inviteFriendsToServer(
  friendIds: Types.User['userId'][],
  server: Pick<Types.Server, 'name' | 'specialId' | 'displayId'>,
  submit: (send: () => void) => unknown = (send) => send(),
): void {
  openAlertDialog(t('invite-friend-to-server-confirm', { '0': friendIds.length, '1': server.name }), () => {
    const invitationLink = `${Env.get().WEBSITE_PUBLIC_URL}/join?serverDisplayId=${server.specialId || server.displayId}`;
    const content = `<a href='${invitationLink}' type='invitation' customLink='true' >${invitationLink}</a>`;
    submit(() => friendIds.forEach((friendId) => sendMessage(friendId, { type: 'dm', content })));
  });
}

export function joinQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position?: number): void {
  ipc.socket.send('joinQueue', { serverId, channelId, position });
}

export function kickMemberFromChannel(userId: Types.User['userId'], channelId: Types.Channel['channelId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-kick-user', { '0': userName }), () => ipc.socket.send('blockUserFromChannel', { userId, serverId, channelId }));
}

export function kickMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-kick-user', { '0': userName }), () => ipc.socket.send('blockUserFromServer', { userId, serverId }));
}

export function kickMembersFromServer(userIds: Types.User['userId'][], serverId: Types.Server['serverId']): void {
  openAlertDialog(t('confirm-kick-users-from-server', { '0': userIds.length }), () => ipc.socket.send('blockUserFromServer', ...userIds.map((userId) => ({ userId, serverId }))));
}

export function leaveQueue(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.socket.send('leaveQueue', { serverId, channelId });
}

export function leaveServer(serverId: Types.Server['serverId']): void {
  ipc.socket.send('disconnectServer', { serverId });
}

export function moveAllMembersToChannel(userIds: Types.User['userId'][], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog(t('confirm-move-members-to-channel', { '0': userIds.length }), () => ipc.socket.send('moveUserToChannel', ...userIds.map((userId) => ({ userId, serverId, channelId }))));
}

export function moveMemberQueuePositionDown(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position: number): void {
  ipc.socket.send('moveUserQueuePosition', { serverId, channelId, userId, position });
}

export function moveMemberQueuePositionUp(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], position: number): void {
  ipc.socket.send('moveUserQueuePosition', { serverId, channelId, userId, position });
}

export function moveMemberToChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  openAlertDialog(t('confirm-move-members-to-channel', { '0': 1 }), () => ipc.socket.send('moveUserToChannel', { userId, serverId, channelId }));
}

export function rejectAllFriendApplication(friendApplications: Types.FriendApplication[]): void {
  if (friendApplications.length === 0) return;
  openAlertDialog(t('confirm-reject-all-friend-application'), () => ipc.socket.send('rejectFriendApplication', ...friendApplications.map((item) => ({ senderId: item.sender.userId }))));
}

export function rejectAllMemberInvitation(memberInvitations: Types.MemberInvitation[]): void {
  if (memberInvitations.length === 0) return;
  openAlertDialog(t('confirm-reject-all-member-invitation'), () => ipc.socket.send('rejectMemberInvitation', ...memberInvitations.map((item) => ({ serverId: item.server.serverId }))));
}

export function rejectFriendApplication(senderId: Types.User['userId'], senderName: Types.User['name']): void {
  openAlertDialog(t('confirm-reject-friend-application', { 0: senderName }), () => ipc.socket.send('rejectFriendApplication', { senderId }));
}

export function rejectMemberApplication(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.socket.send('rejectMemberApplication', { userId, serverId });
}

export function rejectMemberInvitation(serverId: Types.Server['serverId']): void {
  ipc.socket.send('rejectMemberInvitation', { serverId });
}

export function removeMemberFromQueue(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-remove-from-queue', { '0': userName }), () => ipc.socket.send('removeUserFromQueue', { serverId, channelId, userId }));
}

export function sendChannelMessage(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], preset: Pick<Types.ChannelMessage, 'type' | 'content'>): void {
  ipc.socket.send('sendChannelMessage', { serverId, channelId, preset });
}

export function sendFriendApplication(receiverId: Types.User['userId'], preset: Partial<Types.table_friend_applications>, friendGroupId: Types.MyFriendGroup['friendGroupId'] | null): void {
  ipc.socket.send('sendFriendApplication', { receiverId, preset, friendGroupId });
}

export function sendMemberApplication(serverId: Types.Server['serverId'], preset: Partial<Types.table_member_applications>): void {
  ipc.socket.send('sendMemberApplication', { serverId, preset });
}

export function sendMemberInvitation(receiverId: Types.Member['userId'], serverId: Types.Server['serverId'], preset: Partial<Types.table_member_invitations>): void {
  ipc.socket.send('sendMemberInvitation', { receiverId, serverId, preset });
}

export function sendMessage(targetId: Types.User['userId'], preset: Pick<Types.DirectMessage, 'type' | 'content'>): void {
  ipc.socket.send('sendDirectMessage', { targetId, preset });
}

export function terminateMember(userId: Types.User['userId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-terminate-membership', { '0': userName }), () => ipc.socket.send('terminateMember', { userId, serverId }));
}

export function unblockUser(targetId: Types.User['userId'], targetName: Types.User['name']): void {
  openAlertDialog(t('confirm-unblock-user', { '0': targetName }), () => ipc.socket.send('unblockUser', { targetId }));
}

export function unblockMemberFromChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-remove-from-blacklist', { '0': userName }), () => ipc.socket.send('unblockUserFromChannel', { userId, serverId, channelId }));
}

export function unblockMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId'], userName: Types.User['name']): void {
  openAlertDialog(t('confirm-remove-from-blacklist', { '0': userName }), () => ipc.socket.send('unblockUserFromServer', { userId, serverId }));
}
