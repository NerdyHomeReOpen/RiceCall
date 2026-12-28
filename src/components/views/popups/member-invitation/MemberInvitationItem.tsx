import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { acceptMemberInvitation, rejectMemberInvitation } from '@/actions';

import RequestItem from '@/components/features/request-list/RequestItem';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface MemberInvitationItemProps {
  invitation: Types.MemberInvitation;
}

const MemberInvitationItem: React.FC<MemberInvitationItemProps> = React.memo(({ invitation }) => {
  const { t } = useTranslation();
  const { server } = invitation;

  const handleAcceptButtonClick = () => {
    acceptMemberInvitation(server.serverId);
  };

  const handleRejectButtonClick = () => {
    rejectMemberInvitation(server.serverId);
  };

  return (
    <RequestItem
      avatarUrl={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL}
      name={server.name}
      sentAt={invitation.sentAt}
      content={t('invite-you-to-be-member')}
      noteTitle={t('member-invitation-description')}
      note={invitation.description}
      onAccept={handleAcceptButtonClick}
      onReject={handleRejectButtonClick}
    />
  );
});

MemberInvitationItem.displayName = 'MemberInvitationItem';

export default MemberInvitationItem;
