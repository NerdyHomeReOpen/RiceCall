import React, { useState } from 'react';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { sendMemberInvitation, editMemberInvitation } from '@/actions';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type InviteMemberPopupProps = Types.PopupProps<'inviteMember'>;

const InviteMemberPopup: React.FC<InviteMemberPopupProps> = React.memo(({ id, receiverId, serverId }) => {
  const receiverMember = useLoaded(ipc.api.fetchMember, { userId: receiverId, serverId });
  const memberInvitation = useLoaded(ipc.api.fetchMemberInvitation, { receiverId, serverId });
  const isReady = !!receiverMember && memberInvitation !== undefined;
  const submitAndClose = usePopupSubmit(id, isReady);
  const [chosenSection, setChosenSection] = useState<number | null>(null);
  const [typedDescription, setTypedDescription] = useState<string | null>(null);
  const invitationDescription = typedDescription ?? memberInvitation?.description ?? '';
  const section = chosenSection ?? (isReady && memberInvitation ? 1 : 0);
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleInvitationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTypedDescription(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setChosenSection(2);
  };

  const handleSubmitButtonClick = () => {
    submitAndClose(() => sendMemberInvitation(receiverId, serverId, { description: invitationDescription }));
  };

  const handleSubmitEditButtonClick = () => {
    submitAndClose(() => editMemberInvitation(receiverId, serverId, { description: invitationDescription }));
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
          isReady={isReady}
          receiverMember={receiverMember}
          invitationDescription={invitationDescription}
          onInvitationDescriptionChange={handleInvitationDescriptionChange}
          onSubmitButtonClick={handleSubmitButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
      {isSentSection && receiverMember && <SentSection receiverMember={receiverMember} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />}
      {isEditSection && receiverMember && (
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
