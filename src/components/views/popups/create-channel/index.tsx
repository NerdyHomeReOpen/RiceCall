import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { createChannel } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

import { getDefaultChannel } from '@/utils/default';

type CreateChannelPopupProps = Types.PopupProps<'createChannel'>;

const CreateChannelPopup: React.FC<CreateChannelPopupProps> = React.memo(({ id, serverId, parent }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [channelName, setChannelName] = useState<string>(getDefaultChannel({ type: 'channel' }).name);
  const canSubmit = channelName.trim().length > 0;

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannelName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => createChannel(serverId, { name: channelName, categoryId: parent?.channelId || null }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content col">
          <div className="input-box">
            <div className="label">{t('parent-channel')}</div>
            <div className="label">{parent?.name || t('none')}</div>
          </div>
          <div className="input-box">
            <div className="label">{t('channel-name')}</div>
            <input name="channel-name" type="text" value={channelName} maxLength={32} onChange={handleChannelNameChange} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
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

CreateChannelPopup.displayName = 'CreateChannelPopup';

export default CreateChannelPopup;
