import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { editChannel } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';

type EditChannelNamePopupProps = Types.PopupProps<'editChannelName'>;

const EditChannelNamePopup: React.FC<EditChannelNamePopupProps> = React.memo(({ id, serverId, channel }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const [channelName, setChannelName] = useState<string>(channel.name);
  const canSubmit = channelName.trim().length > 0;

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannelName(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editChannel(serverId, channel.channelId, { name: channelName }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="dialog-content">
          <div className="input-box col">
            <div className="label">{t('channel-name-label')}</div>
            <input name="channel-name" type="text" value={channelName} maxLength={32} onChange={handleChannelNameChange} />
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('save')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

EditChannelNamePopup.displayName = 'EditChannelNamePopup';

export default EditChannelNamePopup;
