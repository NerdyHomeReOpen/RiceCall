import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editFriendGroup } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type EditFriendGroupNamePopupProps = Types.PopupProps<'editFriendGroupName'>;

const EditFriendGroupNamePopup: React.FC<EditFriendGroupNamePopupProps> = React.memo(({ id, friendGroup }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [friendGroupName, setFriendGroupName] = useState<string>(friendGroup.name);
  const canSubmit = friendGroupName.trim().length > 0;

  const handleFriendGroupNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFriendGroupName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editFriendGroup(friendGroup.friendGroupId, { name: friendGroupName }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content">
          <div className="input-box col">
            <div className="label">{t('please-input-friend-group-name')}</div>
            <input name="friend-group-name" type="text" value={friendGroupName} maxLength={32} onChange={handleFriendGroupNameChange} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

EditFriendGroupNamePopup.displayName = 'EditFriendGroupNamePopup';

export default EditFriendGroupNamePopup;
