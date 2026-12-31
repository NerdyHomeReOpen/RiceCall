import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editFriend } from '@/actions';

import { FRIEND_NOTE_MAX_LENGTH } from '@/shared/limits';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

type EditFriendNotePopupProps = Types.PopupProps<'editFriendNote'>;

const EditFriendNotePopup: React.FC<EditFriendNotePopupProps> = React.memo(({ id, userId, targetId }) => {
  const { t } = useTranslation();
  const heldFriend = useAppSelector((state) => state.friends.data.find((f) => f.userId === targetId));
  const friend = useLoaded(ipc.api.fetchFriend, { userId, targetId }, heldFriend);
  const submitAndClose = usePopupSubmit(id, !!friend);
  const [typedNote, setTypedNote] = useState<string | null>(null);
  const friendNote = typedNote ?? friend?.properties.note ?? '';

  const handleFriendNoteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTypedNote(e.target.value);
  };

  const handleSaveButtonClick = () => {
    submitAndClose(() => editFriend(targetId, { note: friendNote }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body" inert={!friend}>
        <div className="dialog-form">
          <div className="label">{t('friend-note-name')}</div>
          <input name="friend-note" className="field" type="text" value={friendNote} maxLength={FRIEND_NOTE_MAX_LENGTH} placeholder={friend?.name} onChange={handleFriendNoteChange} />
        </div>
      </div>
      <div className="popup-footer large">
        <div className={`button ${friend ? '' : 'disabled'}`} onClick={handleSaveButtonClick}>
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
