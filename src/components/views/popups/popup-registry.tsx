import type { TFunction } from 'i18next';
import React from 'react';

import type * as Types from '@/types';

import { POPUP_CONFIGS } from '@/configs/popup';

import About from '@/components/views/popups/about';
import ApplyFriend from '@/components/views/popups/apply-friend';
import ApproveFriend from '@/components/views/popups/approve-friend';
import ApplyMember from '@/components/views/popups/apply-member';
import AppUpdate from '@/components/views/popups/app-update';
import BlockMember from '@/components/views/popups/block-member';
import ChangeTheme from '@/components/views/popups/change-theme';
import ChannelEvent from '@/components/views/popups/channel-event';
import ChannelPassword from '@/components/views/popups/channel-password';
import ChannelSetting from '@/components/views/popups/channel-setting';
import ChatHistory from '@/components/views/popups/chat-history';
import CreateChannel from '@/components/views/popups/create-channel';
import CreateFriendGroup from '@/components/views/popups/create-friend-group';
import CreateServer from '@/components/views/popups/create-server';
import Dialog from '@/components/views/popups/dialog';
import DirectMessage from '@/components/views/popups/direct-message';
import EditChannelName from '@/components/views/popups/edit-channel-name';
import EditChannelOrder from '@/components/views/popups/edit-channel-order';
import EditNickname from '@/components/views/popups/edit-nickname';
import EditFriendNote from '@/components/views/popups/edit-friend-note';
import EditFriendGroupName from '@/components/views/popups/edit-friend-group-name';
import FriendVerification from '@/components/views/popups/friend-verification';
import KickMemberFromChannel from '@/components/views/popups/kick-member-from-channel';
import KickMemberFromServer from '@/components/views/popups/kick-member-from-server';
import MemberApplicationSetting from '@/components/views/popups/member-application-setting';
import MemberInvitation from '@/components/views/popups/member-invitation';
import MembersOnlyServer from '@/components/views/popups/members-only-server';
import NetworkDiagnosis from '@/components/views/popups/network-diagnosis';
import RTCDisconnect from '@/components/views/popups/rtc-disconnect';
import ImageCropper from '@/components/views/popups/image-cropper';
import InviteFriend from '@/components/views/popups/invite-friend';
import InviteMember from '@/components/views/popups/invite-member';
import SearchUser from '@/components/views/popups/search-user';
import ServerAnnouncement from '@/components/views/popups/server-announcement';
import ServerApp from '@/components/views/popups/server-app';
import ServerSetting from '@/components/views/popups/server-setting';
import ServerBroadcast from '@/components/views/popups/server-broadcast';
import SystemSetting from '@/components/views/popups/system-setting';
import UserInfo from '@/components/views/popups/user-info';

import { getChannelDisplayName } from '@/utils/language';

const POPUP_NODES: { [T in Types.PopupType]: (id: string, data: Types.PopupInitialData[T]) => React.ReactNode } = {
  aboutUs: (id, data) => <About id={id} {...data} />,
  applyFriend: (id, data) => <ApplyFriend id={id} {...data} />,
  applyMember: (id, data) => <ApplyMember id={id} {...data} />,
  appUpdate: (id, data) => <AppUpdate id={id} {...data} />,
  approveFriend: (id, data) => <ApproveFriend id={id} {...data} />,
  blockMember: (id, data) => <BlockMember id={id} {...data} />,
  changeTheme: (id) => <ChangeTheme id={id} />,
  channelEvent: () => <ChannelEvent />,
  channelPassword: (id, data) => <ChannelPassword id={id} {...data} />,
  channelSetting: (id, data) => <ChannelSetting id={id} {...data} />,
  chatHistory: (id, data) => <ChatHistory id={id} {...data} />,
  createChannel: (id, data) => <CreateChannel id={id} {...data} />,
  createFriendGroup: (id, data) => <CreateFriendGroup id={id} {...data} />,
  createServer: (id, data) => <CreateServer id={id} {...data} />,
  dialogAlert: (id, data) => <Dialog id={id} iconType="ALERT" {...data} />,
  dialogAlert2: (id, data) => <Dialog id={id} iconType="ALERT" {...data} />,
  dialogError: (id, data) => <Dialog id={id} iconType="ERROR" {...data} />,
  dialogInfo: (id, data) => <Dialog id={id} iconType="INFO" {...data} />,
  dialogSuccess: (id, data) => <Dialog id={id} iconType="SUCCESS" {...data} />,
  dialogWarning: (id, data) => <Dialog id={id} iconType="WARNING" {...data} />,
  directMessage: (id, data) => <DirectMessage id={id} {...data} />,
  editChannelOrder: (id, data) => <EditChannelOrder id={id} {...data} />,
  editChannelName: (id, data) => <EditChannelName id={id} {...data} />,
  editFriendNote: (id, data) => <EditFriendNote id={id} {...data} />,
  editFriendGroupName: (id, data) => <EditFriendGroupName id={id} {...data} />,
  editNickname: (id, data) => <EditNickname id={id} {...data} />,
  friendVerification: () => <FriendVerification />,
  imageCropper: (id, data) => <ImageCropper id={id} {...data} />,
  inviteFriend: (id, data) => <InviteFriend id={id} {...data} />,
  inviteMember: (id, data) => <InviteMember id={id} {...data} />,
  kickMemberFromChannel: (id, data) => <KickMemberFromChannel id={id} {...data} />,
  kickMemberFromServer: (id, data) => <KickMemberFromServer id={id} {...data} />,
  memberApplicationSetting: (id, data) => <MemberApplicationSetting id={id} {...data} />,
  memberInvitation: () => <MemberInvitation />,
  membersOnlyServer: (id, data) => <MembersOnlyServer id={id} {...data} />,
  networkDiagnosis: (id, data) => <NetworkDiagnosis id={id} {...data} />,
  rtcDisconnect: (id, data) => <RTCDisconnect id={id} {...data} />,
  searchUser: (id, data) => <SearchUser id={id} {...data} />,
  serverAnnouncement: (id, data) => <ServerAnnouncement id={id} {...data} />,
  serverApp: (id, data) => <ServerApp id={id} {...data} />,
  serverBroadcast: (id, data) => <ServerBroadcast id={id} {...data} />,
  serverSetting: (id, data) => <ServerSetting id={id} {...data} />,
  systemSetting: (id, data) => <SystemSetting id={id} {...data} />,
  userInfo: (id, data) => <UserInfo id={id} {...data} />,
  userSetting: (id, data) => <UserInfo id={id} {...data} />,
};

function getPopupName(popup: Types.PopupData, t: TFunction): string {
  switch (popup.type) {
    case 'channelSetting':
      return getChannelDisplayName(popup.data.channel, t);
    case 'directMessage':
    case 'userInfo':
      return popup.data.target.name;
    case 'serverSetting':
      return popup.data.server.name;
    default:
      return '';
  }
}

// Has the background of a window, which would otherwise be the colour of its frame.
const EMPTY_POPUP = (
  <div className="popup-wrapper">
    <div className="popup-body" />
  </div>
);

export function buildPopup(id: string, popup: Types.PopupData | Types.EmptyPopupData): Types.Popup {
  const { title: titleKey, ...config } = POPUP_CONFIGS[popup.type];

  // Every empty popup has the usual header, since the one that some draw themselves needs their data.
  if (popup.data === null) {
    return { id, type: popup.type, position: { top: 0, left: 0 }, ...config, hideHeader: false, getTitle: (t) => t(titleKey), node: () => EMPTY_POPUP };
  }

  const render = POPUP_NODES[popup.type] as (id: string, data: Types.PopupInitialData[typeof popup.type]) => React.ReactNode;

  return {
    id,
    type: popup.type,
    position: { top: 0, left: 0 },
    ...config,
    getTitle: (t) => getPopupName(popup, t) || t(titleKey),
    node: () => render(id, popup.data),
  };
}
