import React, { useState } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { sendMemberApplication, editMemberApplication } from '@/actions';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type ApplyMemberPopupProps = Types.PopupProps<'applyMember'>;

const ApplyMemberPopup: React.FC<ApplyMemberPopupProps> = React.memo(({ id, server, memberApplication }) => {
  const [section, setSection] = useState<number>(memberApplication ? 1 : 0);
  const [applicationDescription, setApplicationDescription] = useState<Types.MemberApplication['description']>(memberApplication?.description || '');
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleApplicationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setApplicationDescription(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setSection(2);
  };

  const handleServerNameLinkClick = () => {};

  const handleSubmitButtonClick = () => {
    sendMemberApplication(server.serverId, { description: applicationDescription });
    ipc.popup.close(id);
  };

  const handleSubmitEditButtonClick = () => {
    editMemberApplication(server.serverId, { description: applicationDescription });
    ipc.popup.close(id);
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
          server={server}
          applicationDescription={applicationDescription}
          onServerNameLinkClick={handleServerNameLinkClick}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onSubmitButtonClick={handleSubmitButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
      {isSentSection && <SentSection server={server} onServerNameLinkClick={handleServerNameLinkClick} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />}
      {isEditSection && (
        <EditSection
          server={server}
          applicationDescription={applicationDescription}
          onServerNameLinkClick={handleServerNameLinkClick}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onSubmitButtonClick={handleSubmitEditButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
    </div>
  );
});

ApplyMemberPopup.displayName = 'ApplyMemberPopup';

export default ApplyMemberPopup;
