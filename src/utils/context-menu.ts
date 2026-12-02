import type * as Types from '@/types';

export default class ContextMenu {
  private options: Types.ContextMenuItem[] = [];

  addSeparator(): this {
    this.options.push({
      id: 'separator',
      label: '',
    });

    return this;
  }

  addJoinChannelOption(params: { show: boolean; disabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-channel',
      label: 'join-channel',
      show: params.show,
      disabled: params.disabled,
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

  addCreateChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-channel',
      label: 'create-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addCreateSubChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'create-sub-channel',
      label: 'create-sub-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addDeleteChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-channel',
      label: 'delete-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addBroadcastOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'broadcast',
      label: 'broadcast',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addMoveAllUserToChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-all-user-to-channel',
      label: 'move-all-user-to-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addEditChannelOrderOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-channel-order',
      label: 'edit-channel-order',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addKickChannelUsersFromServerOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel-users-from-server',
      label: 'kick-channel-users-from-server',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addKickAllUsersFromServerOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-all-users-from-server',
      label: 'kick-all-users-from-server',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addSetReceptionLobbyOption(params: { show: boolean; disabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-reception-lobby',
      label: 'set-reception-lobby',
      show: params.show,
      disabled: params.disabled,
      onClick: onClick,
    });

    return this;
  }

  addApplyMemberOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'apply-member',
      label: 'apply-member',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addServerSettingOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'member-management',
      label: 'member-management',
      icon: 'member-management',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addEditNicknameOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: 'edit-nickname',
      show: params.show,
      icon: 'edit-nickname',
      onClick: onClick,
    });

    return this;
  }

  addEditNicknameOptionWithNoIcon(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-nickname',
      label: 'edit-nickname',
      show: params.show,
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
      icon: 'submenu-left',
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
      icon: 'submenu-left',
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

  addDirectMessageOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'direct-message',
      label: 'direct-message',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addViewProfileOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'view-profile',
      label: 'view-profile',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addKickUserFromChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-channel',
      label: 'kick-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addKickUserFromServerOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'kick-server',
      label: 'kick-server',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addBlockUserFromServerOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: 'block',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addUnblockUserFromServerOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'unblock-server',
      label: 'unblock',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addUnblockUserFromChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'unblock-channel',
      label: 'unblock',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addInviteToBeMemberOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'invite-to-be-member',
      label: 'invite-to-be-member',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addMemberManagementOption(params: { show: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'member-management',
      label: 'member-management',
      icon: 'submenu',
      show: params.show,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addTerminateMemberOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-member',
      label: 'terminate-member',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelModOption(params: { show: boolean; isChannelMod: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-mod',
      label: params.isChannelMod ? 'unset-channel-mod' : 'set-channel-mod',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addSetChannelAdminOption(params: { show: boolean; isChannelAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-channel-admin',
      label: params.isChannelAdmin ? 'unset-channel-admin' : 'set-channel-admin',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addSetServerAdminOption(params: { show: boolean; isServerAdmin: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-server-admin',
      label: params.isServerAdmin ? 'unset-server-admin' : 'set-server-admin',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addEditFriendGroupNameOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-friend-group-name',
      label: 'edit-friend-group-name',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendGroupOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-group',
      label: 'delete-friend-group',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addAddFriendOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-friend',
      label: 'add-friend',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addEditNoteOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'edit-note',
      label: 'edit-note',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addPermissionSettingOption(params: { show: boolean; disabled: boolean; onHideOrShowOnlineClick: () => void; onNotifyFriendOnlineClick: () => void }): this {
    this.options.push({
      id: 'permission-setting',
      label: 'permission-setting',
      icon: 'submenu',
      show: params.show,
      disabled: params.disabled,
      hasSubmenu: true,
      submenuItems: [
        { id: 'hide-online-to-friend', label: 'hide-online-to-friend', disabled: params.disabled, onClick: params.onHideOrShowOnlineClick },
        { id: 'notify-friend-online', label: 'notify-friend-online', disabled: params.disabled, onClick: params.onNotifyFriendOnlineClick },
      ],
    });

    return this;
  }

  addEditFriendFriendGroupOption(params: { show: boolean }, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'edit-friend-friend-group',
      label: 'edit-friend-friend-group',
      icon: 'submenu',
      show: params.show,
      hasSubmenu: true,
      submenuItems: submenuItems,
    });

    return this;
  }

  addFriendGroupOption(params: { friendGroup: Types.FriendGroup; show: boolean }, onClick: () => void): this {
    this.options.push({
      id: `friend-group-${params.friendGroup.friendGroupId}`,
      label: params.friendGroup.name,
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addBlockUserOption(params: { show: boolean; isBlocked: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'block',
      label: params.isBlocked ? 'unblock' : 'block',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend',
      label: 'delete-friend',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addDeleteFriendApplicationOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'delete-friend-application',
      label: 'delete-friend-application',
      show: params.show,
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

  addViewServerInfoOption(params: { disabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'view-server-info',
      label: 'view-server-info',
      disabled: params.disabled,
      onClick: onClick,
    });

    return this;
  }

  addTerminateSelfMembershipOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'terminate-self-membership',
      label: 'terminate-self-membership',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addJoinUserChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'join-user-channel',
      label: 'join-user-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addAddToQueueOption(params: { show: boolean; disabled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'add-to-queue',
      label: 'add-to-queue',
      show: params.show,
      disabled: params.disabled,
      onClick: onClick,
    });

    return this;
  }

  addSetMuteOption(params: { show: boolean; isMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'set-mute',
      label: params.isMuted ? 'unmute' : 'mute',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addMoveToChannelOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-to-channel',
      label: 'move-to-channel',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addForbidVoiceOption(params: { show: boolean; isVoiceMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-voice',
      label: params.isVoiceMuted ? 'unforbid-voice' : 'forbid-voice',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addForbidTextOption(params: { show: boolean; isTextMuted: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-text',
      label: params.isTextMuted ? 'unforbid-text' : 'forbid-text',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addOpenAnnouncementOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'open-announcement',
      label: 'open-announcement',
      show: params.show,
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

  addFreeSpeechOption(params: { show: boolean; isFreeMode: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'free-speech',
      label: 'free-speech',
      icon: params.isFreeMode ? 'checked' : '',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addAdminSpeechOption(params: { show: boolean; isAdminMode: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'admin-speech',
      label: 'admin-speech',
      icon: params.isAdminMode ? 'checked' : '',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addQueueSpeechOption(params: { show: boolean; isQueueMode: boolean }, onClick: () => void, submenuItems: Types.ContextMenuItem[]): this {
    this.options.push({
      id: 'queue-speech',
      label: 'queue-speech',
      icon: params.isQueueMode ? 'submenu' : '',
      show: params.show,
      hasSubmenu: params.isQueueMode,
      submenuItems: submenuItems,
      onClick: onClick,
    });

    return this;
  }

  addForbidQueueOption(params: { show: boolean; isForbidQueue: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'forbid-queue',
      label: 'forbid-queue',
      icon: params.isForbidQueue ? 'checked' : '',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addControlQueueOption(params: { show: boolean; isQueueControlled: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'control-queue',
      label: 'control-queue',
      icon: params.isQueueControlled ? 'checked' : '',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addIncreaseQueueTimeOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'increase-queue-time',
      label: 'increase-queue-time',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addMoveUpQueueOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-up-queue',
      label: 'move-up-queue',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addMoveDownQueueOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'move-down-queue',
      label: 'move-down-queue',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addRemoveFromQueueOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'remove-from-queue',
      label: 'remove-from-queue',
      show: params.show,
      onClick: onClick,
    });

    return this;
  }

  addClearQueueOption(params: { show: boolean }, onClick: () => void): this {
    this.options.push({
      id: 'clear-queue',
      label: 'clear-queue',
      show: params.show,
      onClick: onClick,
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

  build(): Types.ContextMenuItem[] {
    return this.options;
  }
}
