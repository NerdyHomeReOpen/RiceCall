import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editFriend } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type EditFriendNotePopupProps = Types.PopupProps<'editFriendNote'>;

const EditFriendNotePopup: React.FC<EditFriendNotePopupProps> = React.memo(({ id, friend }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [friendNote, setFriendNote] = useState<string>(friend.properties.note);

  const handleFriendNoteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFriendNote(e.target.value);
  };

  const handleSaveButtonClick = () => {
    submitAndClose(() => editFriend(friend.userId, { note: friendNote }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-form">
          <div className="label">{t('friend-note-name')}</div>
          <input className="field" type="text" value={friendNote} placeholder={friend.name} onChange={handleFriendNoteChange} />
        </div>
      </div>
      <div className="popup-footer large">
        <div className="button" onClick={handleSaveButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

EditFriendNotePopup.displayName = 'EditFriendNotePopup';

export default EditFriendNotePopup;
