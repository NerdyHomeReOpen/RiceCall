import React, { useState } from 'react';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { sendMemberInvitation, editMemberInvitation } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type InviteMemberPopupProps = Types.PopupProps<'inviteMember'>;

const InviteMemberPopup: React.FC<InviteMemberPopupProps> = React.memo(({ id, serverId, receiverMember, memberInvitation }) => {
  const submitAndClose = usePopupSubmit(id);
  const [section, setSection] = useState<number>(memberInvitation ? 1 : 0);
  const [invitationDescription, setInvitationDescription] = useState<string>(memberInvitation?.description || '');
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleInvitationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInvitationDescription(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setSection(2);
  };

  const handleSubmitButtonClick = () => {
    submitAndClose(() => sendMemberInvitation(receiverMember.userId, serverId, { description: invitationDescription }));
  };

  const handleSubmitEditButtonClick = () => {
    submitAndClose(() => editMemberInvitation(receiverMember.userId, serverId, { description: invitationDescription }));
  };

  const handleConfirmButtonClick = () => {
    ipc.popup.close(id);
  };

  const handleCancelButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      {isSendSection && (
        <SendSection
          receiverMember={receiverMember}
          invitationDescription={invitationDescription}
          onInvitationDescriptionChange={handleInvitationDescriptionChange}
          onSubmitButtonClick={handleSubmitButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
      {isSentSection && <SentSection receiverMember={receiverMember} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />}
      {isEditSection && (
        <EditSection
          receiverMember={receiverMember}
          invitationDescription={invitationDescription}
          onInvitationDescriptionChange={handleInvitationDescriptionChange}
          onSubmitButtonClick={handleSubmitEditButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
    </div>
  );
});

InviteMemberPopup.displayName = 'InviteMemberPopup';

export default InviteMemberPopup;
