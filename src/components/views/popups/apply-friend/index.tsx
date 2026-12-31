import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openUserInfo, openCreateFriendGroup, sendFriendApplication, editFriendApplication } from '@/actions';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type ApplyFriendPopupProps = Types.PopupProps<'applyFriend'>;

const ApplyFriendPopup: React.FC<ApplyFriendPopupProps> = React.memo(({ id, senderId, receiverId }) => {
  const receiver = useLoaded(ipc.api.fetchUser, { userId: receiverId });
  const friendApplication = useLoaded(ipc.api.fetchFriendApplication, { senderId, receiverId });
  const isReady = !!receiver && friendApplication !== undefined;
  const submitAndClose = usePopupSubmit(id, isReady);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [chosenSection, setChosenSection] = useState<number | null>(null);
  const [friendGroupId, setFriendGroupId] = useState<Types.MyFriendGroup['friendGroupId']>('');
  const [typedDescription, setTypedDescription] = useState<string | null>(null);
  const applicationDescription = typedDescription ?? friendApplication?.description ?? '';
  const section = chosenSection ?? (isReady && friendApplication ? 1 : 0);
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleReceiverNameClick = () => {
    openUserInfo(receiverId);
  };

  const handleCreateFriendGroupButtonClick = () => {
    openCreateFriendGroup();
  };

  const handleApplicationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTypedDescription(e.target.value);
  };

  const handleFriendGroupIdChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFriendGroupId(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setChosenSection(2);
  };

  const handleSubmitClick = () => {
    submitAndClose(() => sendFriendApplication(receiverId, { description: applicationDescription }, friendGroupId || null));
  };

  const handleSubmitEditButtonClick = () => {
    submitAndClose(() => editFriendApplication(receiverId, { description: applicationDescription }));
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
          receiver={receiver}
          friendGroups={friendGroups}
          friendGroupId={friendGroupId}
          applicationDescription={applicationDescription}
          onReceiverNameClick={handleReceiverNameClick}
          onFriendGroupIdChange={handleFriendGroupIdChange}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onCreateFriendGroupButtonClick={handleCreateFriendGroupButtonClick}
          onSubmitButtonClick={handleSubmitClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
      {isSentSection && receiver && (
        <SentSection receiver={receiver} onReceiverNameClick={handleReceiverNameClick} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />
      )}
      {isEditSection && receiver && (
        <EditSection
          receiver={receiver}
          applicationDescription={applicationDescription}
          onReceiverNameClick={handleReceiverNameClick}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onSubmitButtonClick={handleSubmitEditButtonClick}
          onCancelButtonClick={handleCancelButtonClick}
        />
      )}
    </div>
  );
});

ApplyFriendPopup.displayName = 'ApplyFriendPopup';

export default ApplyFriendPopup;
