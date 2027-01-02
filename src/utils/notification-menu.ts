import { t } from 'i18next';

import type * as Types from '@/types';

export class NotificationMenu {
  private options: Types.NotificationMenuItem[] = [];

  addNoUnreadOption(params: { isShown: boolean }): this {
    this.options.push({
      id: 'no-unread-notify',
      label: t('no-unread-notify'),
      isShown: params.isShown,
    });

    return this;
  }

  addFriendVerificationOption(params: { isShown: boolean; pictures: string[] }, onClick: () => void): this {
    this.options.push({
      id: 'friend-verification',
      label: t('friend-verification'),
      icon: 'friend',
      isShown: params.isShown,
      count: params.pictures.length,
      pictures: params.pictures,
      onClick: onClick,
    });

    return this;
  }

  addMemberInvitationOption(params: { isShown: boolean; pictures: string[] }, onClick: () => void): this {
    this.options.push({
      id: 'member-invitation',
      label: t('member-invitation'),
      icon: 'friend',
      isShown: params.isShown,
      count: params.pictures.length,
      pictures: params.pictures,
      onClick: onClick,
    });

    return this;
  }

  build(): Types.NotificationMenuItem[] {
    return this.options;
  }
}
