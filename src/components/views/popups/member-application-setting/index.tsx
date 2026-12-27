import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editServer } from '@/actions';

import { SERVER_APPLY_NOTICE_MAX_LENGTH } from '@/shared/limits';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type MemberApplicationSettingPopupProps = Types.PopupProps<'memberApplicationSetting'>;

const MemberApplicationSettingPopup: React.FC<MemberApplicationSettingPopupProps> = React.memo(({ id, server }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [canReceiveApplications, setCanReceiveApplications] = useState<boolean>(server.receiveApply);
  const [serverApplyNote, setServerApplyNote] = useState<string>(server.applyNotice);

  const handleReceiveApplicationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCanReceiveApplications(e.target.checked);
  };

  const handleApplyNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setServerApplyNote(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => editServer(server.serverId, { receiveApply: !!canReceiveApplications, applyNotice: serverApplyNote }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content col">
          <div className="input-box row">
            <div className="label">{t('is-receive-member-application-label')}</div>
            <input name="receive-apply" type="checkbox" checked={canReceiveApplications} onChange={handleReceiveApplicationChange} />
          </div>
          <div className="input-box col">
            <div className="label">{t('apply-member-note')}</div>
            <textarea name="apply-note" value={serverApplyNote} maxLength={SERVER_APPLY_NOTICE_MAX_LENGTH} onChange={handleApplyNoteChange} />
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
      </div>
    </div>
  );
});

MemberApplicationSettingPopup.displayName = 'MemberApplicationSettingPopup';

export default MemberApplicationSettingPopup;
