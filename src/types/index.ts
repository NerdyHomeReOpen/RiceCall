import type { TFunction } from 'i18next';
import type * as mediasoupClient from 'mediasoup-client';

import type {
  Announcement,
  FriendApplication,
  MemberApplication,
  MemberInvitation,
  MyChannel,
  MyFriend,
  MyFriendActivity,
  MyFriendGroup,
  MyServer,
  MyUser,
  Notification,
  OnlineMember,
  QueueMemberEntry,
  RecommendServer,
} from '@/shared/entities';
import type { ClientToServerEvents, ServerToClientEvents as SharedServerToClientEvents } from '@/shared/main-service-socket';
import type { Locale } from '@/shared/locales';

// A queue slot joined with the online member in it; the App builds it, Main Service sends only the slots.
export type QueueMember = QueueMemberEntry & OnlineMember;

export type ChannelEvent = OnlineMember & { type: 'join' | 'move' | 'leave'; previousChannelId: string | null; nextChannelId: string | null; timestamp: number };

export type SystemSettings = {
  isAutoLoginEnabled: boolean;
  isAutoLaunchEnabled: boolean;
  isAlwaysOnTop: boolean;
  isStatusAutoIdleEnabled: boolean;
  statusAutoIdleMinutes: number;
  isStatusAutoDndEnabled: boolean;
  channelUIMode: ChannelUIMode;
  closeToTray: boolean;
  fontSize: number;
  font: string;
  inputAudioDevice: string;
  outputAudioDevice: string;
  recordFormat: RecordFormat;
  recordSavePath: string;
  isMixEffectEnabled: boolean;
  mixEffectType: string;
  isAutoMixSettingEnabled: boolean;
  isEchoCancellationEnabled: boolean;
  isNoiseCancellationEnabled: boolean;
  isMicrophoneAmplificationEnabled: boolean;
  isManualMixMode: boolean;
  mixMode: MixMode;
  speakingMode: SpeakingMode;
  defaultSpeakingKey: string;
  disableMessageHistory: boolean;
  hotKeyOpenMainWindow: string;
  hotKeyScreenshot: string;
  hotKeyIncreaseVolume: string;
  hotKeyDecreaseVolume: string;
  hotKeyToggleSpeaker: string;
  hotKeyToggleMicrophone: string;
  disableAllSoundEffect: boolean;
  isEnterVoiceChannelSoundEnabled: boolean;
  isLeaveVoiceChannelSoundEnabled: boolean;
  isStartSpeakingSoundEnabled: boolean;
  isStopSpeakingSoundEnabled: boolean;
  isReceiveDirectMessageSoundEnabled: boolean;
  isReceiveChannelMessageSoundEnabled: boolean;
  isAutoCheckForUpdatesEnabled: boolean;
  updateCheckInterval: number;
  updateChannel: string;
};

export type ContextMenuItem = {
  id: string;
  label: string;
  // The label is a translation key unless this is set, for a name that a user chose.
  isLabelLiteral?: boolean;
  isShown?: boolean;
  isDisabled?: boolean;
  hasSubmenu?: boolean;
  submenuItems?: ContextMenuItem[];
  icon?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
};

export type ContextMenuBuilder = { buildContextMenu: () => ContextMenuItem[] };
export type TextFieldCommand = 'cut' | 'copy' | 'paste' | 'delete' | 'selectAll';

// Where the user right-clicked in a text field, and what the field can do there.
export type TextFieldMenuState = { x: number; y: number; canCut: boolean; canCopy: boolean; canPaste: boolean; canDelete: boolean };

export type NotificationMenuItem = {
  id: string;
  label: string;
  isShown?: boolean;
  isDisabled?: boolean;
  icon?: 'friend' | 'system';
  count?: number;
  pictures?: string[];
  onClick?: () => void;
};

export type Theme = {
  headerImage: string;
  mainColor: string;
  secondaryColor: string;
};

export type Emoji = {
  code: string;
  alt: string;
  path: string;
};

export type DiscordPresence = {
  details: string;
  state: string;
  largeImageKey: string;
  largeImageText: string;
  smallImageKey: string;
  smallImageText: string;
  timestamp: number;
  buttons: {
    label: string;
    url: string;
  }[];
};

export type SpeakingMode = 'key' | 'auto';
export type MixMode = 'all' | 'app';
export type RTCStatus = 'disconnected' | 'connecting' | 'connected' | 'failed';
export type ChannelUIMode = 'classic' | 'three-line' | 'auto';
export type ChannelViewMode = 'users' | 'collapsed' | 'channels';
export type RecordFormat = 'wav' | 'mp3';

export type { Locale } from '@/shared/locales';

export type Popup = {
  id: string;
  type: PopupType;
  size: { height: number; width: number };
  position: { top: number; left: number };
  // The name of what the window is about, null while the window does not know it.
  getTitle: (t: TFunction, name: string | null) => string;
  hideHeader: boolean;
  hideFrame?: boolean;
  buttons: ('close' | 'minimize' | 'maximize')[];
  node: () => React.ReactNode | null;
};

export type PopupType =
  | 'aboutUs'
  | 'applyFriend'
  | 'applyMember'
  | 'appUpdate'
  | 'approveFriend'
  | 'blockMember'
  | 'channelEvent'
  | 'changeTheme'
  | 'channelPassword'
  | 'channelSetting'
  | 'chatHistory'
  | 'createChannel'
  | 'createFriendGroup'
  | 'createServer'
  | 'dialogAlert'
  | 'dialogAlert2'
  | 'dialogError'
  | 'dialogInfo'
  | 'dialogSuccess'
  | 'dialogWarning'
  | 'directMessage'
  | 'editChannelName'
  | 'editChannelOrder'
  | 'editFriendNote'
  | 'editFriendGroupName'
  | 'editNickname'
  | 'friendVerification'
  | 'imageCropper'
  | 'inviteFriend'
  | 'inviteMember'
  | 'kickMemberFromServer'
  | 'memberApplicationSetting'
  | 'memberInvitation'
  | 'membersOnlyServer'
  | 'networkDiagnosis'
  | 'rtcDisconnect'
  | 'searchUser'
  | 'serverAnnouncement'
  | 'serverApp'
  | 'serverBroadcast'
  | 'serverSetting'
  | 'systemSetting'
  | 'userInfo'
  | 'userSetting';

// Extended here because socket.io's connection events and the main process's own events never come from Main Service.
export type ServerToClientEvents = SharedServerToClientEvents & {
  connect: () => void;
  connect_timeout: () => void;
  reconnect: () => void;
  reconnect_attempt: (attemptNumbers: number) => void;
  reconnect_error: (e: unknown) => void;
  reconnect_failed: () => void;
  disconnect: () => void;
  heartbeat: (...args: { seq: number; latency: number }[]) => void;
};

type ShowRequests = Pick<ClientToServerEvents, 'getShowViewer' | 'sendShowGift'>;

// What the user does: sent once until it is answered.
export type SocketActions = Omit<ClientToServerEvents, keyof ShowRequests>;

// What the voice and the Show ask for. They decide themselves what follows when nobody answers.
export type SocketRequests = ShowRequests & {
  createSfuTransport: (payload: SfuCreateTransportParams) => SfuCreateTransportReturnType;
  connectSfuTransport: (payload: SfuConnectTransportParams) => void;
  createSfuProducer: (payload: SfuCreateProducerParams) => SfuCreateProducerReturnType;
  createSfuConsumer: (payload: SfuCreateConsumerParams) => SfuCreateConsumerReturnType;
};

export type AppUpdateState =
  { status: 'checking' } | { status: 'downloading'; version: string; percent: number } | { status: 'installing'; version: string } | { status: 'failed'; version: string; isMajor: boolean };

export type RememberedAccount = { isAutoLoginEnabled: boolean; rememberAccount: boolean };
export type SavedAccount = RememberedAccount & { encryptedPassword?: string };
type Rectangle = { x: number; y: number; width: number; height: number };

export type StoreType = {
  accounts: Record<string, SavedAccount>;
  locale: Locale;
  customThemes: Theme[];
  currentTheme: Theme | null;
  isAutoLoginEnabled: boolean;
  isAutoLaunchEnabled: boolean;
  isAlwaysOnTop: boolean;
  closeToTray: boolean;
  isStatusAutoIdleEnabled: boolean;
  statusAutoIdleMinutes: number;
  isStatusAutoDndEnabled: boolean;
  channelUIMode: ChannelUIMode;
  font: string;
  fontSize: number;
  isFontSizeConverted: boolean;
  inputAudioDevice: string;
  outputAudioDevice: string;
  recordFormat: RecordFormat;
  recordSavePath: string;
  isMixEffectEnabled: boolean;
  mixEffectType: string;
  isAutoMixSettingEnabled: boolean;
  isEchoCancellationEnabled: boolean;
  isNoiseCancellationEnabled: boolean;
  isMicrophoneAmplificationEnabled: boolean;
  isManualMixMode: boolean;
  mixMode: MixMode;
  speakingMode: SpeakingMode;
  defaultSpeakingKey: string;
  disableMessageHistory: boolean;
  hotKeyOpenMainWindow: string;
  hotKeyScreenshot: string;
  hotKeyIncreaseVolume: string;
  hotKeyDecreaseVolume: string;
  hotKeyToggleSpeaker: string;
  hotKeyToggleMicrophone: string;
  disableAllSoundEffect: boolean;
  isEnterVoiceChannelSoundEnabled: boolean;
  isLeaveVoiceChannelSoundEnabled: boolean;
  isStartSpeakingSoundEnabled: boolean;
  isStopSpeakingSoundEnabled: boolean;
  isReceiveDirectMessageSoundEnabled: boolean;
  isReceiveChannelMessageSoundEnabled: boolean;
  isDisclaimerHidden: boolean;
  isAutoCheckForUpdatesEnabled: boolean;
  updateCheckInterval: number;
  updateChannel: string;
  pendingUpdateVersion: string | null;
  // workArea is the one of the screen on which the window was left. Older versions did not save it.
  mainWindowState: { bounds: Rectangle; workArea?: Rectangle; isMaximized: boolean } | null;
  env: 'prod' | 'dev';
  // Where older versions stored every login.
  token: string;
  // Only of a user who chose to log in automatically.
  autoLoginToken: string;
};

export type SfuCreateTransportParams = {
  direction: 'send' | 'recv';
  channelId: string;
};

export type SfuCreateTransportReturnType = {
  id: string;
  iceParameters: mediasoupClient.types.IceParameters;
  iceCandidates: mediasoupClient.types.IceCandidate[];
  dtlsParameters: mediasoupClient.types.DtlsParameters;
  routerRtpCapabilities: mediasoupClient.types.RtpCapabilities;
  producers?: SfuCreateProducerReturnType[];
};

export type SfuConnectTransportParams = {
  transportId: string;
  dtlsParameters: mediasoupClient.types.DtlsParameters;
};

export type SfuCreateProducerParams = {
  kind: mediasoupClient.types.MediaKind;
  transportId: string;
  rtpParameters: mediasoupClient.types.RtpParameters;
  channelId: string;
};

export type SfuCreateProducerReturnType = {
  id: string;
  userId: string;
  kind: mediasoupClient.types.MediaKind;
};

export type SfuCreateConsumerParams = {
  transportId: string;
  producerId: string;
  rtpCapabilities: mediasoupClient.types.RtpCapabilities;
  channelId: string;
};

export type SfuCreateConsumerReturnType = {
  id: string;
  userId: string;
  producerId: string;
  kind: mediasoupClient.types.MediaKind;
  rtpParameters: mediasoupClient.types.RtpParameters;
};

// What StaticJson publishes about its files. It is used as it arrives, so nothing in it is certain.
export type StaticManifest = {
  version?: string;
  files?: { path: string; sha256: string }[];
};

export type StringsRequest = {
  locale: string;
  namespace: string;
};

export type LocaleStrings = Record<string, unknown>;

export type LocaleRequest = StringsRequest & {
  // The checksum that the manifest gives for this file.
  sha256?: string;
};

export type LocaleFile = {
  strings: LocaleStrings;
  // The file is not the one that the manifest describes: an update has not reached every server yet.
  isMismatched: boolean;
};

export type Staff = {
  title: string;
  contact: string;
  github: string;
  discord: string;
  ricecall: string;
  email: string;
};

export type MtrHop = {
  hop: number;
  host: string;
  ip: string;
  loss: number;
  avg: number;
  best: number;
  worst: number;
  stdev: number;
};

export type DiagnosisResult = {
  domain: string;
  dns: { isResolved: boolean; addresses: string[]; error: string | null };
  mtr: { isExecuted: boolean; hops: MtrHop[]; error: string | null };
};

export type ProgressData = {
  step?: string;
  cycle?: number;
  totalCycles?: number;
  hops?: MtrHop[];
  domain?: string;
};

export type FullReport = {
  timestamp: string;
  localNetwork: unknown;
  diagnosis: DiagnosisResult[];
};

export type ReportError = {
  error: string;
};

export type StepStatus = 'pending' | 'active' | 'completed' | 'failed';

export type Stage = {
  id: string;
  labelKey: string;
  icon: React.ReactNode;
  status: StepStatus;
};

export type SfuDiagnosisInfo = {
  ip?: string;
  port?: number;
};

export type StoreStateSnapshot = {
  user: MyUser;
  friends: MyFriend[];
  friendActivities: MyFriendActivity[];
  friendGroups: MyFriendGroup[];
  friendApplications: FriendApplication[];
  memberInvitations: MemberInvitation[];
  servers: MyServer[];
  currentServer: MyServer;
  channels: MyChannel[];
  channelEvents: ChannelEvent[];
  onlineMembers: OnlineMember[];
  memberApplications: MemberApplication[];
  currentChannel: MyChannel;
  announcements: Announcement[];
  notifications: Notification[];
  recommendServers: RecommendServer[];
};

export * from '@/shared/database';
export * from '@/shared/entities';
export * from '@/shared/main-service-socket';
export * from '@/shared/show-events';
export * from '@/shared/http';
export * from '@/shared/main-service-http';
export * from './popup';
