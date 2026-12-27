import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { approveFriendApplication, openCreateFriendGroup } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

type ApproveFriendPopupProps = Types.PopupProps<'approveFriend'>;

const ApproveFriendPopup: React.FC<ApproveFriendPopupProps> = React.memo(({ id, senderId }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [friendNotes, setFriendNotes] = useState<string>('');
  const [friendGroupId, setFriendGroupId] = useState<Types.MyFriendGroup['friendGroupId']>('');

  const handleCreateFriendGroupButtonClick = () => {
    openCreateFriendGroup();
  };

  const handleFriendGroupIdChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFriendGroupId(e.target.value);
  };

  const handleFriendNotesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFriendNotes(e.target.value);
  };

  const handleAddButtonClick = () => {
    submitAndClose(() => approveFriendApplication(senderId, friendGroupId || null, friendNotes));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content col">
          <div className="input-box col">
            <div className="label">{t('select-friend-group')}</div>
            <div className="row">
              <div className="select-box max-w-[100px] min-w-0">
                <select className="select" onChange={handleFriendGroupIdChange}>
                  <option value={''}>{t('none')}</option>
                  {friendGroups.map((group) => (
                    <option key={group.friendGroupId} value={group.friendGroupId}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="link-text" onClick={handleCreateFriendGroupButtonClick}>
                {t('create-friend-group')}
              </div>
            </div>
          </div>
          <div className="input-box col">
            <div className="label">{t('friend-note-name')}</div>
            <input className="input max-w-[60%]" type="text" onChange={handleFriendNotesChange} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleAddButtonClick}>
          {t('add')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

ApproveFriendPopup.displayName = 'ApproveFriendPopup';

export default ApproveFriendPopup;
