import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editMember } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

type EditNicknamePopupProps = Types.PopupProps<'editNickname'>;

const EditNicknamePopup: React.FC<EditNicknamePopupProps> = React.memo(({ id, serverId, member }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const isSelf = useAppSelector((state) => state.user.data.userId === member.userId);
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
        <div className="dialog-form px-[15px]">
          <div className="flex">
            <div className="label">{t('nickname')}:</div>
            <div className="label shrink min-w-0 text-text-popup-hint">{member.name}</div>
          </div>
          <div className="label">{isSelf ? t('please-enter-your-nickname') : t('please-enter-the-member-nickname')}</div>
          <input name="nickname" className="field" type="text" value={memberNickname} maxLength={32} onChange={(e) => setMemberNickname(e.target.value)} />
        </div>
      </div>
      <div className="popup-footer small">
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
