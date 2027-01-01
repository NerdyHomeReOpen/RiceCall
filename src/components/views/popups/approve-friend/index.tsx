import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { approveFriendApplication, openCreateFriendGroup } from '@/actions';

import { FRIEND_NOTE_MAX_LENGTH } from '@/shared/limits';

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
        <div className="dialog-form pt-[10px] pl-[30px]">
          <div className="label">{t('select-friend-group')}</div>
          <div className="flex gap-[10px] items-center">
            <div className="select-box shrink-9999 w-[180px] min-w-[100px]">
              <select onChange={handleFriendGroupIdChange}>
                <option value={''}>{t('none')}</option>
                {friendGroups.map((group) => (
                  <option key={group.friendGroupId} value={group.friendGroupId}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="link-text relative -top-[2px] text-text-popup-link" onClick={handleCreateFriendGroupButtonClick}>
              {t('create-friend-group')}
            </div>
          </div>
          <div className="label">{t('friend-note-name')}</div>
          <input name="friend-note" className="field w-[178px] ml-[2px]" type="text" maxLength={FRIEND_NOTE_MAX_LENGTH} onChange={handleFriendNotesChange} />
        </div>
      </div>
      <div className="popup-footer large">
        <div className="button min-w-[80px]" onClick={handleAddButtonClick}>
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
