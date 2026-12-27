import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type ChannelPasswordPopupProps = Types.PopupProps<'channelPassword'>;

const ChannelPasswordPopup: React.FC<ChannelPasswordPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [password, setPassword] = useState<string>('');

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
  };

  const handleSubmitButtonClick = () => {
    submitAndClose(() => ipc.popup.submit(id, password));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-rows grid-cols-[minmax(62px,max-content)_minmax(0,150px)] gap-x-[5px] pt-[20px] pl-[30px]">
          <div className="label">{t('please-enter-the-channel-password')}</div>
          <input className="field" type="text" maxLength={4} onChange={handlePasswordChange} />
        </div>
      </div>
      <div className="popup-footer small h-[35px] pr-[8px] pb-0">
        <div className="button" onClick={handleSubmitButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

ChannelPasswordPopup.displayName = 'ChannelPasswordPopup';

export default ChannelPasswordPopup;
