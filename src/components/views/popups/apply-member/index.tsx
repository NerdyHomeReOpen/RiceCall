import React, { useState } from 'react';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { sendMemberApplication, editMemberApplication } from '@/actions';

import { useLoaded, useLoadedServer } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type ApplyMemberPopupProps = Types.PopupProps<'applyMember'>;

const ApplyMemberPopup: React.FC<ApplyMemberPopupProps> = React.memo(({ id, userId, serverId }) => {
  const server = useLoadedServer(userId, serverId);
  const memberApplication = useLoaded(ipc.api.fetchMemberApplication, { userId, serverId });
  const isReady = !!server && memberApplication !== undefined;
  const submitAndClose = usePopupSubmit(id, isReady);
  const [chosenSection, setChosenSection] = useState<number | null>(null);
  const [typedDescription, setTypedDescription] = useState<string | null>(null);
  const applicationDescription = typedDescription ?? memberApplication?.description ?? '';
  const section = chosenSection ?? (isReady && memberApplication ? 1 : 0);
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleApplicationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTypedDescription(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setChosenSection(2);
  };

  const handleServerNameLinkClick = () => {};

  const handleSubmitButtonClick = () => {
    submitAndClose(() => sendMemberApplication(serverId, { description: applicationDescription }));
  };

  const handleSubmitEditButtonClick = () => {
    submitAndClose(() => editMemberApplication(serverId, { description: applicationDescription }));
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
          server={server}
          applicationDescription={applicationDescription}
          onServerNameLinkClick={handleServerNameLinkClick}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onSubmitButtonClick={handleSubmitButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
      {isSentSection && server && (
        <SentSection server={server} onServerNameLinkClick={handleServerNameLinkClick} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />
      )}
      {isEditSection && server && (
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
