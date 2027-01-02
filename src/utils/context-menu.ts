import { t } from 'i18next';

import type * as Types from '@/types';

export class ContextMenu {
  private options: Types.ContextMenuItem[] = [];

  addSeparator(): this {
    this.options.push({
      id: 'separator',
      label: '',
    });

    return this;
  }

  addJoinChannelOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-channel',
      label: t('join-channel'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addViewOrEditOption(onClick: () => void): this {
    this.options.push({
      id: 'view-or-edit',
      label: t('view-or-edit'),
      onClick: onClick,
    });

    return this;
  }

  addCreateChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-channel',
      label: t('create-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addCreateSubChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-sub-channel',
      label: t('create-sub-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-channel',
      label: t('delete-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBroadcastOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'broadcast',
      label: t('broadcast'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveAllMembersToChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-all-user-to-channel',
      label: t('move-all-user-to-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditChannelOrderOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-channel-order',
      label: t('channel-order'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickChannelMembersFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel-users-from-server',
      label: t('kick-channel-users-from-server'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickAllMembersFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-all-users-from-server',
      label: t('kick-all-users-from-server'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetReceptionLobbyOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-reception-lobby',
      label: t('set-reception-lobby'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSetNavigationChannelOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'set-navigation-channel',
      label: t('set-navigation-channel'),
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addApplyMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'apply-member',
      label: t('apply-member'),
      icon: 'apply-member',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addServerSettingOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'member-management',
      label: t('member-management'),
      icon: 'member-management',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addViewServerAdminsOption(onClick: () => void): this {
    this.options.push({
      id: 'view-server-admins',
      label: t('view-server-admins'),
      icon: 'view-server-admins',
      onClick: onClick,
    });

    return this;
  }

  addEditNicknameOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: t('edit-nickname'),
      isShown: params.isShown,
      icon: 'edit-nickname',
      onClick: onClick,
    });

    return this;
  }

  addMemberGroupChatOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'member-group-chat',
      label: t('member-group-chat'),
      icon: 'member-group-chat',
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addEditNicknameOptionWithNoIcon(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: t('edit-nickname'),
      isShown: params.isShown,
      icon: 'edit-nickname-no-icon',
      onClick: onClick,
    });

    return this;
  }

  addLocateMeOption(onClick: () => void): this {
    this.options.push({
      id: 'locate-me',
      label: t('locate-me'),
      icon: 'locate-me',
      onClick: onClick,
    });

    return this;
  }

  addReportOption(onClick: () => void): this {
    this.options.push({
      id: 'report',
      label: t('report'),
      icon: 'report',
      onClick: onClick,
    });

    return this;
  }

  addFavoriteServerOption(params: { isFavorite: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'favorite-server',
      label: t(params.isFavorite ? 'unfavorite' : 'favorite'),
      icon: params.isFavorite ? 'unfavorite-server' : 'favorite-server',
      onClick: onClick,
    });

    return this;
  }

  addSystemSettingOption(onClick: () => void): this {
    this.options.push({
      id: 'system-setting',
      label: t('system-setting'),
      icon: 'system-setting',
      onClick: onClick,
    });

    return this;
  }

  addChangeThemeOption(onClick: () => void): this {
    this.options.push({
      id: 'change-theme',
      label: t('change-theme'),
      icon: 'change-theme',
      onClick: onClick,
    });

    return this;
  }

  addFeedbackOption(onClick: () => void): this {
    this.options.push({
      id: 'feedback',
      label: t('feedback'),
      icon: 'feedback',
      onClick: onClick,
    });

    return this;
  }

  addLocaleSelectOption(params: { locales: readonly { code: Types.Locale; label: string }[] }, onClick: (code: Types.Locale | null) => void): this {
    this.options.push({
      id: 'language-select',
      label: t('language-select'),
      hasSubmenu: params.locales.length > 0,
      submenuItems: params.locales.map((locale) => ({
        id: `language-select-${locale.code}`,
        label: locale.label,
        onClick: () => onClick(locale.code),
      })),
      onClick: () => onClick(null),
    });

    return this;
  }

  addHelpCenterOption(
    params: { onFaqClick: () => void; onAgreementClick: () => void; onSpecificationClick: () => void; onContactUsClick: () => void; onAboutUsClick: () => void },
    onClick: () => void,
  ): this {
    this.options.push({
      id: 'help-center',
      label: t('help-center'),
      icon: 'help-center',
      hasSubmenu: true,
      submenuItems: [
        { id: 'faq', label: t('faq'), onClick: params.onFaqClick },
        { id: 'agreement', label: t('agreement'), onClick: params.onAgreementClick },
        { id: 'specification', label: t('specification'), onClick: params.onSpecificationClick },
        { id: 'contact-us', label: t('contact-us'), onClick: params.onContactUsClick },
        { id: 'about-us', label: t('about-ricecall'), onClick: params.onAboutUsClick },
      ],
      onClick: onClick,
    });

    return this;
  }

  addLogoutOption(onClick: () => void): this {
    this.options.push({
      id: 'logout',
      label: t('logout'),
      icon: 'logout',
      onClick: onClick,
    });

    return this;
  }

  addExitOption(onClick: () => void): this {
    this.options.push({
      id: 'exit',
      label: t('exit'),
      icon: 'exit',
      onClick: onClick,
    });

    return this;
  }

  addDirectMessageOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'direct-message',
      label: t('direct-message'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addStartTemporaryChatOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'start-temporary-chat',
      label: t('start-temporary-chat'),
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addViewProfileOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'view-profile',
      label: t('view-profile'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickMemberFromChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel',
      label: t('kick-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-server',
      label: t('kick-server'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBlockMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: t('block'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addUnblockMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'unblock-server',
      label: t('remove-from-blacklist'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addInviteToBeMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'invite-to-be-member',
      label: t('invite-to-be-member'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMemberManagementOption(params: { isShown: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'member-management',
      label: t('member-management'),
      isShown: params.isShown,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addTerminateMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-member',
      label: t('terminate-member'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelModOption(params: { isShown: boolean; isChannelMod: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-mod',
      label: t(params.isChannelMod ? 'unset-channel-mod' : 'set-channel-mod'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelAdminOption(params: { isShown: boolean; isChannelAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-admin',
      label: t(params.isChannelAdmin ? 'unset-channel-admin' : 'set-channel-admin'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetServerAdminOption(params: { isShown: boolean; isServerAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-server-admin',
      label: t(params.isServerAdmin ? 'unset-server-admin' : 'set-server-admin'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditFriendGroupNameOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-friend-group-name',
      label: t('rename-friend-group'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendGroupOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-group',
      label: t('delete-friend-group'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addAddFriendOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-friend',
      label: t('add-friend'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditNoteOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-note',
      label: t('edit-note'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinFriendServerOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-friend-server',
      label: t('join-friend-server'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addInviteFriendToCurrentServerOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'invite-friend-to-current-server',
      label: t('invite-friend-to-current-server'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addPermissionSettingOption(params: { isShown: boolean; hideOnline: boolean; notifyOnline: boolean; onHideOrShowOnlineClick: () => void; onNotifyFriendOnlineClick: () => void }): this {
    this.options.push({
      id: 'permission-setting',
      label: t('permission-setting'),
      isShown: params.isShown,
      hasSubmenu: true,
      submenuItems: [
        { id: 'hide-online-to-friend', label: t('hide-online-to-friend'), icon: params.hideOnline ? 'checked' : undefined, onClick: params.onHideOrShowOnlineClick },
        { id: 'notify-friend-online', label: t('notify-friend-online'), icon: params.notifyOnline ? 'checked' : undefined, onClick: params.onNotifyFriendOnlineClick },
      ],
    });

    return this;
  }

  addEditFriendFriendGroupOption(params: { isShown: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'edit-friend-friend-group',
      label: t('edit-friend-friend-group'),
      isShown: params.isShown,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addRemoveFromFriendGroupOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-from-friend-group',
      label: t('remove-from-friend-group'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addFriendGroupOption(params: { friendGroup: Types.MyFriendGroup; isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: `friend-group-${params.friendGroup.friendGroupId}`,
      label: params.friendGroup.name,
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBlockUserOption(params: { isShown: boolean; isBlocked: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: t(params.isBlocked ? 'unblock' : 'block'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend',
      label: t('delete-friend'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendApplicationOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-application',
      label: t('delete-friend-application'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinServerOption(onClick: () => void): this {
    this.options.push({
      id: 'join-server',
      label: t('join-server'),
      onClick: onClick,
    });

    return this;
  }

  addViewServerInfoOption(onClick: () => void): this {
    this.options.push({
      id: 'view-server-info',
      label: t('view-server-info'),
      onClick: onClick,
    });

    return this;
  }

  addRemoveServerFromListOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-server-from-list',
      label: t('remove-server-from-list'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addTerminateSelfMembershipOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-self-membership',
      label: t('terminate-self-membership'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinMemberChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-user-channel',
      label: t('join-user-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addAddToQueueOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-to-queue',
      label: t('add-to-queue'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSetMuteOption(params: { isShown: boolean; isMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-mute',
      label: t(params.isMuted ? 'unmute' : 'mute'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveToChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-to-channel',
      label: t('move-to-channel'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addForbidVoiceOption(params: { isShown: boolean; isVoiceMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-voice',
      label: t(params.isVoiceMuted ? 'unforbid-voice' : 'forbid-voice'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addForbidTextOption(params: { isShown: boolean; isTextMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-text',
      label: t(params.isTextMuted ? 'unforbid-text' : 'forbid-text'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addOpenAnnouncementOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'open-announcement',
      label: t('open-announcement'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addCloseAnnouncementOption(onClick: () => void): this {
    this.options.push({
      id: 'close-announcement',
      label: t('close-announcement'),
      onClick: onClick,
    });

    return this;
  }

  addCleanUpMessageOption(onClick: () => void): this {
    this.options.push({
      id: 'clean-up-message',
      label: t('clean-up-message'),
      onClick: onClick,
    });

    return this;
  }

  addOpenChannelEventOption(onClick: () => void): this {
    this.options.push({
      id: 'channel-event',
      label: t('channel-event'),
      onClick: onClick,
    });

    return this;
  }

  addIncreaseQueueTimeOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'increase-queue-time',
      label: t('increase-queue-time'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveUpQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-up-queue',
      label: t('move-up-queue'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveDownQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-down-queue',
      label: t('move-down-queue'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveToSecondQueuePositionOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-to-queue-position-2',
      label: t('move-to-queue-position-2'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addRemoveFromQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-from-queue',
      label: t('remove-from-queue'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addClearQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'clear-queue',
      label: t('clear-queue'),
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addShareMicWithUserOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'share-mic-with-user',
      label: t('share-mic-with-user'),
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addNetworkDiagnosisOption(onClick: () => void): this {
    this.options.push({
      id: 'network-diagnosis',
      label: t('network-diagnosis'),
      onClick: onClick,
    });

    return this;
  }

  addCutOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'cut',
      label: t('cut'),
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addCopyOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'copy',
      label: t('copy'),
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addPasteOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'paste',
      label: t('paste'),
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addDeleteOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete',
      label: t('delete'),
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSelectAllOption(onClick: () => void): this {
    this.options.push({
      id: 'select-all',
      label: t('select-all'),
      onClick: onClick,
    });

    return this;
  }

  build(): Types.ContextMenuItem[] {
    return this.options;
  }
}
