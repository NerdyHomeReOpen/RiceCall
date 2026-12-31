import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { isAccepted, isAnswered } from '@/utils/action-result';
import { getDirectMessagePopupId } from '@/utils/direct-message';
import { readImage } from '@/utils/image';
import { showFailure } from '@/utils/show-failure';

export function openAboutUs(): void {
  ipc.popup.open('aboutUs', 'aboutUs');
}

// The question stays open while nobody answers what the callback sends. A refusal is explained in a window of its own.
export function openAlertDialog(message: string, parameter: Types.Message['parameter'], callback: () => unknown): void {
  ipc.popup.ask({ type: 'dialogAlert', id: 'dialogAlert', initialData: { message, parameter } }, async () => isAnswered(await callback()));
}

export async function openApplyFriend(senderId: Types.User['userId'], receiverId: Types.User['userId']): Promise<void> {
  // The other one may have asked first. A request of one's own is read by the window that sends it.
  const result = await ipc.api.fetchFriendApplication({ senderId: receiverId, receiverId: senderId });

  if (!result.ok) return showFailure(result.error);

  if (result.data) ipc.popup.open('approveFriend', 'approveFriend', { senderId: receiverId });
  else ipc.popup.open('applyFriend', 'applyFriend', { senderId, receiverId });
}

export function openApplyMember(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('applyMember', 'applyMember', { userId, serverId });
}

export function openApproveFriend(senderId: Types.User['userId']): void {
  ipc.popup.open('approveFriend', 'approveFriend', { senderId });
}

export function openBlockMember(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('blockMember', `blockMember`, { userId, serverId });
}

export function openChangeTheme(): void {
  ipc.popup.open('changeTheme', 'changeTheme');
}

export function openChannelEvent(): void {
  ipc.popup.open('channelEvent', 'channelEvent');
}

// A password that is refused can be typed again.
export function openChannelPassword(channelName: string, onSubmit: (password: string) => unknown): void {
  ipc.popup.ask({ type: 'channelPassword', id: 'channelPassword', initialData: { channelName } }, async (password: string) => isAccepted(await onSubmit(password)));
}

export function openChannelSetting(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.popup.open('channelSetting', 'channelSetting', { userId, serverId, channelId });
}

export function openChatHistory(targetId?: Types.User['userId']): void {
  ipc.popup.open('chatHistory', 'chatHistory', { targetId });
}

export function openCreateChannel(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId?: Types.Channel['channelId']): void {
  ipc.popup.open('createChannel', 'createChannel', { userId, serverId, channelId });
}

export function openCreateFriendGroup(): void {
  ipc.popup.open('createFriendGroup', 'createFriendGroup');
}

export function openCreateServer(): void {
  ipc.popup.open('createServer', 'createServer');
}

export function openDirectMessage(targetId: Types.User['userId']): void {
  // A chat that is open already keeps what it shows.
  ipc.popup.open('directMessage', getDirectMessagePopupId(targetId), { targetId }, false);
}

export function openEditChannelName(userId: Types.User['userId'], serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.popup.open('editChannelName', 'editChannelName', { userId, serverId, channelId });
}

export function openEditChannelOrder(serverId: Types.Server['serverId']): void {
  ipc.popup.open('editChannelOrder', 'editChannelOrder', { serverId });
}

export function openEditFriendGroupName(userId: Types.User['userId'], friendGroupId: Types.MyFriendGroup['friendGroupId']): void {
  ipc.popup.open('editFriendGroupName', 'editFriendGroupName', { userId, friendGroupId });
}

export function openEditFriendNote(userId: Types.User['userId'], targetId: Types.User['userId']): void {
  ipc.popup.open('editFriendNote', 'editFriendNote', { userId, targetId });
}

export function openEditNickname(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('editNickname', 'editNickname', { serverId, userId });
}

export function openErrorDialog(error: Error, callback: () => void): void {
  ipc.popup.ask({ type: 'dialogError', id: 'dialogError', initialData: { error } }, callback);
}

export function openFriendVerification(): void {
  ipc.popup.open('friendVerification', 'friendVerification');
}

export async function openImageCropper(image: Blob, onSubmit: (imageUint8Array: Uint8Array) => void): Promise<void> {
  const imageUint8Array = await readImage(image);

  if (!imageUint8Array) {
    ipc.popup.open('dialogError', 'dialogError', { message: 'cannot-read-image', parameter: {} });
    return;
  }

  ipc.popup.ask({ type: 'imageCropper', id: 'imageCropper', initialData: { imageUint8Array } }, onSubmit);
}

export function openInviteFriend(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('inviteFriend', `inviteFriend`, { userId, serverId });
}

export function openInviteMember(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('inviteMember', `inviteMember`, { receiverId: userId, serverId });
}

export function openKickMemberFromServer(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('kickMemberFromServer', `kickMemberFromServer`, { userId, serverId });
}

export function openMemberApplicationSetting(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('memberApplicationSetting', 'memberApplicationSetting', { userId, serverId });
}

export function openMemberInvitation(): void {
  ipc.popup.open('memberInvitation', 'memberInvitation');
}

export function openNetworkDiagnosis(): void {
  ipc.popup.open('networkDiagnosis', 'networkDiagnosis');
}

export function openSearchUser(): void {
  ipc.popup.open('searchUser', 'searchUser');
}

export function openServerAnnouncement(serverAnnouncement: Types.Server['announcement']): void {
  ipc.popup.open('serverAnnouncement', 'serverAnnouncement', { serverAnnouncement });
}

export function openServerApp(userId: Types.User['userId'], serverId: Types.Server['serverId'], onSubmit: (action: string) => void): void {
  ipc.popup.ask({ type: 'serverApp', id: 'serverApp', initialData: { userId, serverId } }, onSubmit);
}

export function openServerBroadcast(serverId: Types.Server['serverId'], channelId: Types.Channel['channelId']): void {
  ipc.popup.open('serverBroadcast', 'serverBroadcast', { serverId, channelId });
}

export function openServerSetting(userId: Types.User['userId'], serverId: Types.Server['serverId']): void {
  ipc.popup.open('serverSetting', 'serverSetting', { userId, serverId });
}

export function openSystemSetting(userId: Types.User['userId'], page?: Types.SystemSettingPage): void {
  ipc.popup.open('systemSetting', 'systemSetting', { userId, page });
}

export function openUserInfo(targetId: Types.User['userId']): void {
  ipc.popup.open('userInfo', `userInfo-${targetId}`, { targetId });
}
