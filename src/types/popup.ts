import type { AppUpdateState, Channel, DialogPopupData, DirectMessage, DirectMessageNotice, MyFriendGroup, PopupType, Server, User } from './index';

type NoData = Record<never, never>;

// message is a translation key; text is a sentence that was translated already. Names go into parameter only, because both are read as Markdown.
// With isCancelAnswered the cancel button answers 'cancel'; otherwise it only closes the window, and whoever asked cannot tell the two apart.
type DialogData = DialogPopupData & { text?: string; error?: Error; isCancelAnswered?: boolean };

// A message for the direct message window; shakeWindow also shakes it.
export type DirectMessageEvent = { event: 'directMessage' | 'shakeWindow'; message: DirectMessage | DirectMessageNotice };

// Of the user themself, or an answer to that: it is only for a window that is open.
export type DirectMessageOptions = { isOwn?: boolean };

// What a popup is opened with. A record is given by its ID, and the popup reads it by itself.
export type PopupInitialData = {
  aboutUs: NoData;
  applyFriend: { senderId: User['userId']; receiverId: User['userId'] };
  applyMember: { userId: User['userId']; serverId: Server['serverId'] };
  appUpdate: { state: AppUpdateState };
  approveFriend: { senderId: User['userId'] };
  blockMember: { userId: User['userId']; serverId: Server['serverId'] };
  channelEvent: NoData;
  changeTheme: NoData;
  channelPassword: { channelName: string };
  channelSetting: { userId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  chatHistory: { targetId?: User['userId'] };
  createChannel: { userId: User['userId']; serverId: Server['serverId']; channelId?: Channel['channelId'] };
  createFriendGroup: NoData;
  createServer: NoData;
  dialogAlert: DialogData;
  dialogAlert2: DialogData;
  dialogError: DialogData;
  dialogInfo: DialogData;
  dialogSuccess: DialogData;
  dialogWarning: DialogData;
  directMessage: { targetId: User['userId'] };
  editChannelName: { userId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  editChannelOrder: { serverId: Server['serverId'] };
  editFriendNote: { userId: User['userId']; targetId: User['userId'] };
  editFriendGroupName: { userId: User['userId']; friendGroupId: MyFriendGroup['friendGroupId'] };
  editNickname: { userId: User['userId']; serverId: Server['serverId'] };
  friendVerification: NoData;
  imageCropper: { imageUint8Array: Uint8Array };
  inviteFriend: { userId: User['userId']; serverId: Server['serverId'] };
  inviteMember: { receiverId: User['userId']; serverId: Server['serverId'] };
  kickMemberFromChannel: { userId: User['userId']; targetId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  kickMemberFromServer: { userId: User['userId']; serverId: Server['serverId'] };
  memberApplicationSetting: { userId: User['userId']; serverId: Server['serverId'] };
  memberInvitation: NoData;
  membersOnlyServer: { userId: User['userId']; serverId: Server['serverId'] };
  networkDiagnosis: NoData;
  rtcDisconnect: { count?: number };
  searchUser: NoData;
  serverAnnouncement: { serverAnnouncement: Server['announcement'] };
  serverApp: { userId: User['userId']; serverId: Server['serverId'] };
  serverBroadcast: { serverId: Server['serverId']; channelId: Channel['channelId'] };
  serverSetting: { userId: User['userId']; serverId: Server['serverId'] };
  systemSetting: { userId: User['userId']; page?: SystemSettingPage };
  userInfo: { targetId: User['userId'] };
  userSetting: { targetId: User['userId'] };
};

export type SystemSettingPage = 'basic' | 'audio' | 'voice' | 'privacy' | 'hot-key' | 'file' | 'sound' | 'update';

export type PopupOpenArgs<T extends PopupType> =
  Record<string, never> extends PopupInitialData[T] ? [initialData?: PopupInitialData[T], shouldForce?: boolean] : [initialData: PopupInitialData[T], shouldForce?: boolean];

// Whoever asks something always gets a popup of their own, so an open one with the same ID is replaced.
export type PopupQuestion = { [T in PopupType]: { type: T; id: string; initialData: PopupInitialData[T] } }[PopupType];

// null when that popup was closed or replaced without an answer.
export type PopupAnswer = { data: unknown } | null;

export type PopupOpenRequest = PopupQuestion & { shouldForce?: boolean };
export type PopupProps<T extends PopupType> = { id: string } & PopupInitialData[T];
export type PopupData = { [T in PopupType]: { type: T; data: PopupInitialData[T] } }[PopupType];
