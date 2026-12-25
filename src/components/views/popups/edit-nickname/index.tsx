import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editMember } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type EditNicknamePopupProps = Types.PopupProps<'editNickname'>;

const EditNicknamePopup: React.FC<EditNicknamePopupProps> = React.memo(({ id, serverId, member }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [memberNickname, setMemberNickname] = useState<string>(member.properties.nickname || '');

  const handleConfirmButtonClick = () => {
    submitAndClose(() => editMember(member.userId, serverId, { nickname: memberNickname || null }));
  };

  const handleApplyButtonClick = () => {
    editMember(member.userId, serverId, { nickname: memberNickname || null });
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content col">
          <div className="input-box">
            <div className="label min-w-[26px]">{t('nickname')}:</div>
            <div className="label">{member.name}</div>
          </div>
          <div className="input-box col">
            <div className="label">{t('please-enter-the-member-nickname')}</div>
            <input name="nickname" type="text" value={memberNickname} maxLength={32} onChange={(e) => setMemberNickname(e.target.value)} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
        <div className="button" onClick={handleApplyButtonClick}>
          {t('apply')}
        </div>
      </div>
    </div>
  );
});

EditNicknamePopup.displayName = 'EditNicknamePopup';

export default EditNicknamePopup;
