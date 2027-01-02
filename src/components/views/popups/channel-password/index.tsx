import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { CHANNEL_PASSWORD_MAX_LENGTH } from '@/shared/limits';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type ChannelPasswordPopupProps = Types.PopupProps<'channelPassword'>;

const ChannelPasswordPopup: React.FC<ChannelPasswordPopupProps> = React.memo(({ id, channelName }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [password, setPassword] = useState<string>('');

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
  };

  const handleSubmitButtonClick = () => {
    submitAndClose(() => ipc.popup.submit(id, password));
  };

  const handlePasswordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSubmitButtonClick();
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-form gap-[13px] px-[24px]">
          <div className="label flex items-center min-h-[30px] py-0 leading-[15px]">{t('please-enter-password-to-join')}</div>
          <div className="grid grid-cols-[fit-content(124px)_1fr] gap-y-[8px] items-center ml-[51px]">
            <div className="label min-w-[62px]">{t('channel-name')}</div>
            <div className="label w-auto truncate">{channelName}</div>
            <div className="label min-w-[62px]">{t('please-enter-the-channel-password')}</div>
            <input
              name="channel-password"
              className="field w-[150px] h-[22px]"
              type="text"
              maxLength={CHANNEL_PASSWORD_MAX_LENGTH}
              autoFocus
              onChange={handlePasswordChange}
              onKeyDown={handlePasswordKeyDown}
            />
          </div>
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
