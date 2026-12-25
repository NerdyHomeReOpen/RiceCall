import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openUserInfo, openCreateFriendGroup, sendFriendApplication, editFriendApplication } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type ApplyFriendPopupProps = Types.PopupProps<'applyFriend'>;

const ApplyFriendPopup: React.FC<ApplyFriendPopupProps> = React.memo(({ id, receiver, friendApplication }) => {
  const submitAndClose = usePopupSubmit(id);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [section, setSection] = useState<number>(friendApplication ? 1 : 0);
  const [friendGroupId, setFriendGroupId] = useState<Types.MyFriendGroup['friendGroupId']>('');
  const [applicationDescription, setApplicationDescription] = useState<Types.FriendApplication['description']>(friendApplication?.description || '');
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleReceiverNameClick = () => {
    openUserInfo(receiver.userId);
  };

  const handleCreateFriendGroupButtonClick = () => {
    openCreateFriendGroup();
  };

  const handleApplicationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setApplicationDescription(e.target.value);
  };

  const handleFriendGroupIdChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFriendGroupId(e.target.value);
  };

  const handleModifyButtonClick = () => {
    setSection(2);
  };

  const handleSubmitClick = () => {
    submitAndClose(() => sendFriendApplication(receiver.userId, { description: applicationDescription }, friendGroupId || null));
  };

  const handleSubmitEditButtonClick = () => {
    submitAndClose(() => editFriendApplication(receiver.userId, { description: applicationDescription }));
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
      {isSentSection && <SentSection receiver={receiver} onReceiverNameClick={handleReceiverNameClick} onModifyButtonClick={handleModifyButtonClick} onConfirmButtonClick={handleConfirmButtonClick} />}
      {isEditSection && (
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
