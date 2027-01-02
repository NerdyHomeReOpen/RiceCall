import { useCallback } from 'react';

import type * as Types from '@/types';

import { openFriendVerification, openMemberInvitation } from '@/actions';

import { NotificationMenu } from '@/utils/notification-menu';

import { DEFAULT_SERVER_AVATAR_URL, DEFAULT_USER_AVATAR_URL } from '@/constants';

interface UseNotificationMenuProps {
  friendApplications: Types.FriendApplication[];
  memberInvitations: Types.MemberInvitation[];
}

export const useNotificationMenu = ({ friendApplications, memberInvitations }: UseNotificationMenuProps): { buildNotificationMenu: () => Types.NotificationMenuItem[] } => {
  const buildNotificationMenu = useCallback(
    () =>
      new NotificationMenu()
        .addNoUnreadOption({ isShown: !friendApplications.length && !memberInvitations.length })
        .addFriendVerificationOption({ isShown: !!friendApplications.length, pictures: friendApplications.map(({ sender }) => sender.avatarUrl || DEFAULT_USER_AVATAR_URL) }, () =>
          openFriendVerification(),
        )
        .addMemberInvitationOption({ isShown: !!memberInvitations.length, pictures: memberInvitations.map(({ server }) => server.avatarUrl || DEFAULT_SERVER_AVATAR_URL) }, () =>
          openMemberInvitation(),
        )
        .build(),
    [friendApplications, memberInvitations],
  );

  return { buildNotificationMenu };
};
