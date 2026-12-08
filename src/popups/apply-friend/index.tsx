import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openUserInfo, openCreateFriendGroup, sendFriendApplication, editFriendApplication } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import SendSection from './SendSection';
import SentSection from './SentSection';
import EditSection from './EditSection';

type ApplyFriendPopupProps = Types.PopupProps<'applyFriend'>;

const ApplyFriendPopup: React.FC<ApplyFriendPopupProps> = React.memo(({ id, receiver, friendApplication }) => {
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [section, setSection] = useState<number>(friendApplication ? 1 : 0);
  const [friendGroupId, setFriendGroupId] = useState<Types.FriendGroup['friendGroupId']>('');
  const [applicationDescription, setApplicationDescription] = useState<Types.FriendApplication['description']>(friendApplication?.description || '');
  const isSendSection = section === 0;
  const isSentSection = section === 1;
  const isEditSection = section === 2;

  const handleReceiverNameClick = () => {
    openUserInfo(receiver.userId);
  };

  const handleCreateFriendGroupBtnClick = () => {
    openCreateFriendGroup();
  };

  const handleApplicationDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setApplicationDescription(e.target.value);
  };

  const handleFriendGroupIdChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFriendGroupId(e.target.value);
  };

  const handleModifyBtnClick = () => {
    setSection(2);
  };

  const handleSubmitClick = () => {
    sendFriendApplication(receiver.userId, { description: applicationDescription }, friendGroupId || null);
    ipc.popup.close(id);
  };

  const handleSubmitEditBtnClick = () => {
    editFriendApplication(receiver.userId, { description: applicationDescription });
    ipc.popup.close(id);
  };

  const handleConfirmBtnClick = () => {
    ipc.popup.close(id);
  };

  const handleCancelBtnClick = () => {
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
          onCreateFriendGroupBtnClick={handleCreateFriendGroupBtnClick}
          onSubmitBtnClick={handleSubmitClick}
          onCancelBtnClick={handleCancelBtnClick}
        />
      )}
      {isSentSection && <SentSection receiver={receiver} onReceiverNameClick={handleReceiverNameClick} onModifyBtnClick={handleModifyBtnClick} onConfirmBtnClick={handleConfirmBtnClick} />}
      {isEditSection && (
        <EditSection
          receiver={receiver}
          applicationDescription={applicationDescription}
          onReceiverNameClick={handleReceiverNameClick}
          onApplicationDescriptionChange={handleApplicationDescriptionChange}
          onSubmitBtnClick={handleSubmitEditBtnClick}
          onCancelBtnClick={handleCancelBtnClick}
        />
      )}
    </div>
  );
});

ApplyFriendPopup.displayName = 'ApplyFriendPopup';

export default ApplyFriendPopup;
