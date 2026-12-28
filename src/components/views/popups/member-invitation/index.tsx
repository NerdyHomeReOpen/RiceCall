import React from 'react';
import { shallowEqual } from 'react-redux';

import { rejectAllMemberInvitation } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import RequestList from '@/components/features/request-list';

import MemberInvitationItem from './MemberInvitationItem';

const MemberInvitationPopup: React.FC = React.memo(() => {
  const memberInvitations = useAppSelector((state) => state.memberInvitations.data, shallowEqual);

  const handleRejectAllButtonClick = () => {
    rejectAllMemberInvitation(memberInvitations);
  };

  return (
    <RequestList count={memberInvitations.length} onRejectAll={handleRejectAllButtonClick}>
      {memberInvitations.map((invitation) => (
        <MemberInvitationItem key={invitation.server.serverId} invitation={invitation} />
      ))}
    </RequestList>
  );
});

MemberInvitationPopup.displayName = 'MemberInvitationPopup';

export default MemberInvitationPopup;
