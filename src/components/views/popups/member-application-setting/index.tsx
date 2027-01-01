import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editServer } from '@/actions';

import { SERVER_APPLY_NOTICE_MAX_LENGTH } from '@/shared/limits';

import { useLoadedServer } from '@/hooks/useLoaded';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type MemberApplicationSettingPopupProps = Types.PopupProps<'memberApplicationSetting'>;

const MemberApplicationSettingPopup: React.FC<MemberApplicationSettingPopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const server = useLoadedServer(userId, serverId);
  const submitAndClose = usePopupSubmit(id, !!server);
  const [chosenAutoReject, setChosenAutoReject] = useState<boolean | null>(null);
  const [typedApplyNote, setTypedApplyNote] = useState<string | null>(null);
  const isAutoReject = chosenAutoReject ?? (!!server && !server.receiveApply);
  const serverApplyNote = typedApplyNote ?? server?.applyNotice ?? '';

  const handleAutoRejectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChosenAutoReject(e.target.checked);
  };

  const handleApplyNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTypedApplyNote(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    submitAndClose(() => editServer(serverId, { receiveApply: !isAutoReject, applyNotice: serverApplyNote }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body" inert={!server}>
        <div className="dialog-form px-[40px] pt-[15px]">
          <div className="label py-[3px]">{t('apply-member-note')}</div>
          <textarea name="apply-note" className="field w-[336px] h-[76px]" value={serverApplyNote} maxLength={SERVER_APPLY_NOTICE_MAX_LENGTH} onChange={handleApplyNoteChange} />
          {/* A translation that takes two lines pushes the check box down. */}
          <div className="label w-[350px] min-h-[25px] pb-0 mt-[-1px] mb-[-5px] text-text-popup-hint">{t('apply-member-note-description')}</div>
          <div className="flex items-center h-[22px]">
            <input name="auto-reject" type="checkbox" checked={isAutoReject} onChange={handleAutoRejectChange} />
            <div className="label shrink min-w-0 py-[3px] pl-[5px]">{t('auto-reject-applications')}</div>
          </div>
        </div>
      </div>
      <div className="popup-footer small">
        <div className={`button ${server ? '' : 'disabled'}`} onClick={handleConfirmButtonClick}>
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
