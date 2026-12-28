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
      label: 'join-channel',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addViewOrEditOption(onClick: () => void): this {
    this.options.push({
      id: 'view-or-edit',
      label: 'view-or-edit',
      onClick: onClick,
    });

    return this;
  }

  addCreateChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-channel',
      label: 'create-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addCreateSubChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-sub-channel',
      label: 'create-sub-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-channel',
      label: 'delete-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBroadcastOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'broadcast',
      label: 'broadcast',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveAllMembersToChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-all-user-to-channel',
      label: 'move-all-user-to-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditChannelOrderOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-channel-order',
      label: 'edit-channel-order',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickChannelMembersFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel-users-from-server',
      label: 'kick-channel-users-from-server',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickAllMembersFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-all-users-from-server',
      label: 'kick-all-users-from-server',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetReceptionLobbyOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-reception-lobby',
      label: 'set-reception-lobby',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSetNavigationChannelOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'set-navigation-channel',
      label: 'set-navigation-channel',
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addApplyMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'apply-member',
      label: 'apply-member',
      icon: 'apply-member',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addServerSettingOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'member-management',
      label: 'member-management',
      icon: 'member-management',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addViewServerAdminsOption(): this {
    this.options.push({
      id: 'view-server-admins',
      label: 'view-server-admins',
      icon: 'view-server-admins',
      isDisabled: true,
    });

    return this;
  }

  addEditNicknameOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: 'edit-nickname',
      isShown: params.isShown,
      icon: 'edit-nickname',
      onClick: onClick,
    });

    return this;
  }

  addMemberGroupChatOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'member-group-chat',
      label: 'member-group-chat',
      icon: 'member-group-chat',
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addEditNicknameOptionWithNoIcon(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: 'edit-nickname',
      isShown: params.isShown,
      icon: 'edit-nickname-no-icon',
      onClick: onClick,
    });

    return this;
  }

  addLocateMeOption(onClick: () => void): this {
    this.options.push({
      id: 'locate-me',
      label: 'locate-me',
      icon: 'locate-me',
      onClick: onClick,
    });

    return this;
  }

  addReportOption(onClick: () => void): this {
    this.options.push({
      id: 'report',
      label: 'report',
      icon: 'report',
      onClick: onClick,
    });

    return this;
  }

  addFavoriteServerOption(params: { isFavorite: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'favorite-server',
      label: params.isFavorite ? 'unfavorite' : 'favorite',
      icon: params.isFavorite ? 'unfavorite-server' : 'favorite-server',
      onClick: onClick,
    });

    return this;
  }

  addSystemSettingOption(onClick: () => void): this {
    this.options.push({
      id: 'system-setting',
      label: 'system-setting',
      icon: 'system-setting',
      onClick: onClick,
    });

    return this;
  }

  addChangeThemeOption(onClick: () => void): this {
    this.options.push({
      id: 'change-theme',
      label: 'change-theme',
      icon: 'change-theme',
      onClick: onClick,
    });

    return this;
  }

  addFeedbackOption(onClick: () => void): this {
    this.options.push({
      id: 'feedback',
      label: 'feedback',
      icon: 'feedback',
      onClick: onClick,
    });

    return this;
  }

  addLocaleSelectOption(params: { locales: readonly { code: Types.Locale; label: string }[] }, onClick: (code: Types.Locale | null) => void): this {
    this.options.push({
      id: 'language-select',
      label: 'language-select',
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
      label: 'help-center',
      icon: 'help-center',
      hasSubmenu: true,
      submenuItems: [
        { id: 'faq', label: 'faq', onClick: params.onFaqClick },
        { id: 'agreement', label: 'agreement', onClick: params.onAgreementClick },
        { id: 'specification', label: 'specification', onClick: params.onSpecificationClick },
        { id: 'contact-us', label: 'contact-us', onClick: params.onContactUsClick },
        { id: 'about-us', label: 'about-ricecall', onClick: params.onAboutUsClick },
      ],
      onClick: onClick,
    });

    return this;
  }

  addLogoutOption(onClick: () => void): this {
    this.options.push({
      id: 'logout',
      label: 'logout',
      icon: 'logout',
      onClick: onClick,
    });

    return this;
  }

  addExitOption(onClick: () => void): this {
    this.options.push({
      id: 'exit',
      label: 'exit',
      icon: 'exit',
      onClick: onClick,
    });

    return this;
  }

  addDirectMessageOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'direct-message',
      label: 'direct-message',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addStartTemporaryChatOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'start-temporary-chat',
      label: 'start-temporary-chat',
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addViewProfileOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'view-profile',
      label: 'view-profile',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickMemberFromChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel',
      label: 'kick-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addKickMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-server',
      label: 'kick-server',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBlockMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: 'block',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addUnblockMemberFromServerOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'unblock-server',
      label: 'unblock',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addUnblockMemberFromChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'unblock-channel',
      label: 'unblock',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addInviteToBeMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'invite-to-be-member',
      label: 'invite-to-be-member',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMemberManagementOption(params: { isShown: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'member-management',
      label: 'member-management',
      isShown: params.isShown,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addTerminateMemberOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-member',
      label: 'terminate-member',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelModOption(params: { isShown: boolean; isChannelMod: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-mod',
      label: params.isChannelMod ? 'unset-channel-mod' : 'set-channel-mod',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelAdminOption(params: { isShown: boolean; isChannelAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-admin',
      label: params.isChannelAdmin ? 'unset-channel-admin' : 'set-channel-admin',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addSetServerAdminOption(params: { isShown: boolean; isServerAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-server-admin',
      label: params.isServerAdmin ? 'unset-server-admin' : 'set-server-admin',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditFriendGroupNameOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-friend-group-name',
      label: 'edit-friend-group-name',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendGroupOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-group',
      label: 'delete-friend-group',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addAddFriendOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-friend',
      label: 'add-friend',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addEditNoteOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-note',
      label: 'edit-note',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinFriendServerOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-friend-server',
      label: 'join-friend-server',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addInviteFriendToCurrentServerOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'invite-friend-to-current-server',
      label: 'invite-friend-to-current-server',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addPermissionSettingOption(params: { isShown: boolean; isDisabled: boolean; onHideOrShowOnlineClick: () => void; onNotifyFriendOnlineClick: () => void }): this {
    this.options.push({
      id: 'permission-setting',
      label: 'permission-setting',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      hasSubmenu: true,
      submenuItems: [
        { id: 'hide-online-to-friend', label: 'hide-online-to-friend', isDisabled: params.isDisabled, onClick: params.onHideOrShowOnlineClick },
        { id: 'notify-friend-online', label: 'notify-friend-online', isDisabled: params.isDisabled, onClick: params.onNotifyFriendOnlineClick },
      ],
    });

    return this;
  }

  addEditFriendFriendGroupOption(params: { isShown: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'edit-friend-friend-group',
      label: 'edit-friend-friend-group',
      isShown: params.isShown,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addRemoveFromFriendGroupOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-from-friend-group',
      label: 'remove-from-friend-group',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addFriendGroupOption(params: { friendGroup: Types.MyFriendGroup; isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: `friend-group-${params.friendGroup.friendGroupId}`,
      label: params.friendGroup.name,
      isLabelLiteral: true,
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addBlockUserOption(params: { isShown: boolean; isBlocked: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: params.isBlocked ? 'unblock' : 'block',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend',
      label: 'delete-friend',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendApplicationOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-application',
      label: 'delete-friend-application',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinServerOption(onClick: () => void): this {
    this.options.push({
      id: 'join-server',
      label: 'join-server',
      onClick: onClick,
    });

    return this;
  }

  addViewServerInfoOption(onClick: () => void): this {
    this.options.push({
      id: 'view-server-info',
      label: 'view-server-info',
      onClick: onClick,
    });

    return this;
  }

  addRemoveServerFromListOption(): this {
    this.options.push({
      id: 'remove-server-from-list',
      label: 'remove-server-from-list',
      isDisabled: true,
    });

    return this;
  }

  addTerminateSelfMembershipOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-self-membership',
      label: 'terminate-self-membership',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addJoinMemberChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-user-channel',
      label: 'join-user-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addAddToQueueOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-to-queue',
      label: 'add-to-queue',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSetMuteOption(params: { isShown: boolean; isMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-mute',
      label: params.isMuted ? 'unmute' : 'mute',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveToChannelOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-to-channel',
      label: 'move-to-channel',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addForbidVoiceOption(params: { isShown: boolean; isVoiceMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-voice',
      label: params.isVoiceMuted ? 'unforbid-voice' : 'forbid-voice',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addForbidTextOption(params: { isShown: boolean; isTextMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-text',
      label: params.isTextMuted ? 'unforbid-text' : 'forbid-text',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addOpenAnnouncementOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'open-announcement',
      label: 'open-announcement',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addCloseAnnouncementOption(onClick: () => void): this {
    this.options.push({
      id: 'close-announcement',
      label: 'close-announcement',
      onClick: onClick,
    });

    return this;
  }

  addCleanUpMessageOption(onClick: () => void): this {
    this.options.push({
      id: 'clean-up-message',
      label: 'clean-up-message',
      onClick: onClick,
    });

    return this;
  }

  addOpenChannelEventOption(onClick: () => void): this {
    this.options.push({
      id: 'channel-event',
      label: 'channel-event',
      onClick: onClick,
    });

    return this;
  }

  addFreeSpeechOption(params: { isShown: boolean; isFreeMode: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'free-speech',
      label: 'free-speech',
      icon: params.isFreeMode ? 'checked' : '',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addAdminSpeechOption(params: { isShown: boolean; isAdminMode: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'admin-speech',
      label: 'admin-speech',
      icon: params.isAdminMode ? 'checked' : '',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addQueueSpeechOption(params: { isShown: boolean; isQueueMode: boolean }, onClick: () => void, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'queue-speech',
      label: 'queue-speech',
      isShown: params.isShown,
      hasSubmenu: params.isQueueMode,
      submenuItems: submenuItems,
      onClick: onClick,
    });

    return this;
  }

  addForbidQueueOption(params: { isShown: boolean; isQueueForbidden: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-queue',
      label: 'forbid-queue',
      icon: params.isQueueForbidden ? 'checked' : '',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addControlQueueOption(params: { isShown: boolean; isQueueControlled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'control-queue',
      label: 'control-queue',
      icon: params.isQueueControlled ? 'checked' : '',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addIncreaseQueueTimeOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'increase-queue-time',
      label: 'increase-queue-time',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveUpQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-up-queue',
      label: 'move-up-queue',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveDownQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-down-queue',
      label: 'move-down-queue',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addMoveToSecondQueuePositionOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-to-queue-position-2',
      label: 'move-to-queue-position-2',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addRemoveFromQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-from-queue',
      label: 'remove-from-queue',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addClearQueueOption(params: { isShown: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'clear-queue',
      label: 'clear-queue',
      isShown: params.isShown,
      onClick: onClick,
    });

    return this;
  }

  addShareMicWithUserOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'share-mic-with-user',
      label: 'share-mic-with-user',
      isDisabled: true,
      isShown: params.isShown,
    });

    return this;
  }

  addNetworkDiagnosisOption(onClick: () => void): this {
    this.options.push({
      id: 'network-diagnosis',
      label: 'network-diagnosis',
      onClick: onClick,
    });

    return this;
  }

  addCutOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'cut',
      label: 'cut',
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addCopyOption(params: { isShown: boolean; isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'copy',
      label: 'copy',
      isShown: params.isShown,
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addPasteOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'paste',
      label: 'paste',
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addDeleteOption(params: { isDisabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete',
      label: 'delete',
      isDisabled: params.isDisabled,
      onClick: onClick,
    });

    return this;
  }

  addSelectAllOption(onClick: () => void): this {
    this.options.push({
      id: 'select-all',
      label: 'select-all',
      onClick: onClick,
    });

    return this;
  }

  build(): Types.ContextMenuItem[] {
    return this.options;
  }
}
