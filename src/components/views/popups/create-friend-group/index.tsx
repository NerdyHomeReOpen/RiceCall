import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { FRIEND_GROUP_NAME_MAX_LENGTH } from '@/shared/limits';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import { getDefaultFriendGroup } from '@/utils/default';

type CreateFriendGroupPopupProps = Types.PopupProps<'createFriendGroup'>;

const CreateFriendGroupPopup: React.FC<CreateFriendGroupPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [friendGroupName, setFriendGroupName] = useState<Types.MyFriendGroup['name']>(getDefaultFriendGroup({ friendGroupId: 'default' }).name);
  const canSubmit = friendGroupName.trim().length > 0;

  const handleFriendGroupNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFriendGroupName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => ipc.socket.send('createFriendGroup', { preset: { name: friendGroupName } }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-form gap-0 px-[20px]">
          <div className="label">{t('please-input-friend-group-name')}</div>
          <input name="friend-group-name" className="field" type="text" maxLength={FRIEND_GROUP_NAME_MAX_LENGTH} onChange={handleFriendGroupNameChange} />
        </div>
      </div>
      <div className="popup-footer large">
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

CreateFriendGroupPopup.displayName = 'CreateFriendGroupPopup';

export default CreateFriendGroupPopup;
