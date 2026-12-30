import type { ApiResult } from '@/shared/http';

import type {
  AppUpdateState,
  Channel,
  DialogPopupData,
  DirectMessage,
  DirectMessageNotice,
  FriendApplication,
  Member,
  MemberApplication,
  MemberInvitation,
  MyChannel,
  MyFriend,
  MyFriendGroup,
  MyServer,
  MyUserSetting,
  PopupType,
  Server,
  SharedServerLists,
  SystemSettings,
  User,
} from './index';

type NoData = Record<never, never>;

// message is a translation key; text is a sentence that was translated already. Names go into parameter only, because both are read as Markdown.
// With isCancelAnswered the cancel button answers 'cancel'; otherwise it only closes the window, and whoever asked cannot tell the two apart.
type DialogData = DialogPopupData & { text?: string; error?: Error; isCancelAnswered?: boolean };

// A message for the direct message window; shakeWindow also shakes it.
export type DirectMessageEvent = { event: 'directMessage' | 'shakeWindow'; message: DirectMessage | DirectMessageNotice };

export type PopupInitialData = {
  aboutUs: NoData;
  applyFriend: { receiver: User; friendApplication: FriendApplication | null };
  applyMember: { server: MyServer; memberApplication: MemberApplication | null };
  appUpdate: { state: AppUpdateState };
  approveFriend: { senderId: User['userId'] };
  blockMember: { serverId: Server['serverId']; member: Member };
  channelEvent: NoData;
  changeTheme: NoData;
  channelPassword: { channelName: string };
  channelSetting: { server: MyServer; channel: MyChannel };
  chatHistory: { targetId?: User['userId'] };
  createChannel: { serverId: Server['serverId']; parent: MyChannel | null };
  createFriendGroup: NoData;
  createServer: NoData;
  dialogAlert: DialogData;
  dialogAlert2: DialogData;
  dialogError: DialogData;
  dialogInfo: DialogData;
  dialogSuccess: DialogData;
  dialogWarning: DialogData;
  directMessage: { target: User };
  editChannelName: { serverId: Server['serverId']; channel: MyChannel };
  editChannelOrder: { serverId: Server['serverId'] };
  editFriendNote: { friend: MyFriend };
  editFriendGroupName: { friendGroup: MyFriendGroup };
  editNickname: { serverId: Server['serverId']; member: Member };
  friendVerification: NoData;
  imageCropper: { imageUint8Array: Uint8Array };
  inviteFriend: { server: MyServer };
  inviteMember: { serverId: Server['serverId']; receiverMember: Member; memberInvitation: MemberInvitation | null };
  kickMemberFromChannel: { serverId: Server['serverId']; channel: MyChannel; member: Member };
  kickMemberFromServer: { serverId: Server['serverId']; member: Member };
  memberApplicationSetting: { server: MyServer };
  memberInvitation: NoData;
  membersOnlyServer: { userId: User['userId']; serverId: Server['serverId'] };
  networkDiagnosis: NoData;
  rtcDisconnect: { count?: number };
  searchUser: NoData;
  serverAnnouncement: { serverAnnouncement: Server['announcement'] };
  serverApp: { server: MyServer };
  serverBroadcast: { serverId: Server['serverId']; channelId: Channel['channelId'] };
  serverSetting: { server: MyServer };
  systemSetting: { userSettings: MyUserSetting; systemSettings: SystemSettings; page?: SystemSettingPage };
  userInfo: { target: User; targetServers: SharedServerLists };
  userSetting: { target: User; targetServers: SharedServerLists };
};

export type SystemSettingPage = 'basic' | 'audio' | 'voice' | 'privacy' | 'hot-key' | 'file' | 'sound' | 'update';

export type PopupRequestData = {
  applyFriend: { senderId: User['userId']; receiverId: User['userId'] };
  applyMember: { userId: User['userId']; serverId: Server['serverId'] };
  blockMember: { userId: User['userId']; serverId: Server['serverId'] };
  channelSetting: { userId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  createChannel: { userId: User['userId']; serverId: Server['serverId']; channelId?: Channel['channelId'] };
  directMessage: { targetId: User['userId'] };
  editChannelOrder: { userId: User['userId']; serverId: Server['serverId'] };
  editChannelName: { userId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  editFriendNote: { userId: User['userId']; targetId: User['userId'] };
  editFriendGroupName: { userId: User['userId']; friendGroupId: MyFriendGroup['friendGroupId'] };
  editNickname: { userId: User['userId']; serverId: Server['serverId'] };
  inviteFriend: { userId: User['userId']; serverId: Server['serverId'] };
  inviteMember: { receiverId: User['userId']; serverId: Server['serverId'] };
  kickMemberFromServer: { userId: User['userId']; serverId: Server['serverId'] };
  kickMemberFromChannel: { userId: User['userId']; targetId: User['userId']; serverId: Server['serverId']; channelId: Channel['channelId'] };
  memberApplicationSetting: { userId: User['userId']; serverId: Server['serverId'] };
  serverApp: { userId: User['userId']; serverId: Server['serverId'] };
  serverSetting: { userId: User['userId']; serverId: Server['serverId'] };
  systemSetting: { userId: User['userId']; page?: SystemSettingPage };
  userInfo: { targetId: User['userId'] };
};

export type PopupOpenData<T extends PopupType> = T extends keyof PopupRequestData ? PopupRequestData[T] : PopupInitialData[T];

// A loader returns the props its request does not already carry; systemSettings is added by the opener.
export type PopupLoaders = {
  [T in keyof PopupRequestData]?: (data: PopupRequestData[T]) => Promise<Omit<PopupInitialData[T], keyof PopupRequestData[T] | 'systemSettings'>>;
};

export type PopupOpenArgs<T extends PopupType> =
  Record<string, never> extends PopupOpenData<T> ? [initialData?: PopupOpenData<T>, shouldForce?: boolean] : [initialData: PopupOpenData<T>, shouldForce?: boolean];

// Whoever asks something always gets a popup of their own, so an open one with the same ID is replaced.
export type PopupQuestion = { [T in PopupType]: { type: T; id: string; initialData: PopupOpenData<T> } }[PopupType];

// null when that popup was closed or replaced without an answer.
export type PopupAnswer = { data: unknown } | null;

export type PopupOpenRequest = PopupQuestion & { shouldForce?: boolean };
export type PopupProps<T extends PopupType> = { id: string } & PopupInitialData[T];
export type PopupData = { [T in PopupType]: { type: T; data: PopupInitialData[T] } }[PopupType];

// A popup whose data is still being read.
export type EmptyPopupData = { type: PopupType; data: null };

export type PopupLoad = () => Promise<ApiResult<PopupInitialData[PopupType]>>;
