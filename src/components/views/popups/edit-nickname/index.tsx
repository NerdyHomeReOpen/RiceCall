import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editMember } from '@/actions';

import { MEMBER_NICKNAME_MAX_LENGTH } from '@/shared/limits';

import { useLoaded } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

type EditNicknamePopupProps = Types.PopupProps<'editNickname'>;

const EditNicknamePopup: React.FC<EditNicknamePopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const member = useLoaded(ipc.api.fetchMember, { userId, serverId });
  const submitAndClose = usePopupSubmit(id, !!member);
  const isSelf = useAppSelector((state) => state.user.data.userId === userId);
  const [typedNickname, setTypedNickname] = useState<string | null>(null);
  const memberNickname = typedNickname ?? member?.properties.nickname ?? '';
  const saveNickname = () => editMember(userId, serverId, { nickname: memberNickname.trim() || null });

  const handleConfirmButtonClick = () => {
    submitAndClose(saveNickname);
  };

  const handleApplyButtonClick = () => {
    if (member) saveNickname();
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body" inert={!member}>
        <div className="dialog-form px-[15px]">
          <div className="flex">
            <div className="label">{t('nickname')}:</div>
            <div className="label shrink min-w-0 text-text-popup-hint">{member?.name}</div>
          </div>
          <div className="label">{isSelf ? t('please-enter-your-nickname') : t('please-enter-the-member-nickname')}</div>
          <input name="nickname" className="field" type="text" value={memberNickname} maxLength={MEMBER_NICKNAME_MAX_LENGTH} onChange={(e) => setTypedNickname(e.target.value)} />
        </div>
      </div>
      <div className="popup-footer small">
        <div className={`button ${member ? '' : 'disabled'}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
        <div className={`button ${member ? '' : 'disabled'}`} onClick={handleApplyButtonClick}>
          {t('apply')}
        </div>
      </div>
    </div>
  );
});

EditNicknamePopup.displayName = 'EditNicknamePopup';

export default EditNicknamePopup;
