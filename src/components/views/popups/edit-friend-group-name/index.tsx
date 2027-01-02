import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editFriendGroup } from '@/actions';

import { FRIEND_GROUP_NAME_MAX_LENGTH } from '@/shared/limits';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

type EditFriendGroupNamePopupProps = Types.PopupProps<'editFriendGroupName'>;

const EditFriendGroupNamePopup: React.FC<EditFriendGroupNamePopupProps> = React.memo(({ id, userId, friendGroupId }) => {
  const { t } = useTranslation();
  const heldFriendGroup = useAppSelector((state) => state.friendGroups.data.find((group) => group.friendGroupId === friendGroupId));
  const friendGroup = useLoaded(ipc.api.fetchFriendGroup, { userId, friendGroupId }, heldFriendGroup);
  const submitAndClose = usePopupSubmit(id, !!friendGroup);
  const [typedName, setTypedName] = useState<string | null>(null);
  const friendGroupName = typedName ?? friendGroup?.name ?? '';
  const canSubmit = !!friendGroup && friendGroupName.trim().length > 0;

  const handleFriendGroupNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTypedName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editFriendGroup(friendGroupId, { name: friendGroupName }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body" inert={!friendGroup}>
        <div className="dialog-form gap-0 px-[20px]">
          <div className="label">{t('please-input-friend-group-name')}</div>
          <input name="friend-group-name" className="field" type="text" value={friendGroupName} maxLength={FRIEND_GROUP_NAME_MAX_LENGTH} onChange={handleFriendGroupNameChange} />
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

EditFriendGroupNamePopup.displayName = 'EditFriendGroupNamePopup';

export default EditFriendGroupNamePopup;
