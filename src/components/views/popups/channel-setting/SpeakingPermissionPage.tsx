import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface SpeakingPermissionPageProps {
  isVisible: boolean;
  channel: Types.MyChannel;
  isReadOnly: boolean;
  onChannelChange: (update: Partial<Types.MyChannel>) => void;
}

const SpeakingPermissionPage: React.FC<SpeakingPermissionPageProps> = React.memo(({ isVisible, channel, isReadOnly, onChannelChange }) => {
  const { t } = useTranslation();

  const handleForbidGuestQueueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ forbidGuestQueue: e.target.checked });
  };

  const handleForbidGuestVoiceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChannelChange({ forbidGuestVoice: e.target.checked });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('speaking-permission')}</div>
        </div>
        <div className="col">
          <div className="input-box row">
            <input name="forbidGuestQueue" type="checkbox" checked={channel.forbidGuestQueue} onChange={handleForbidGuestQueueChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-guest-queue-label')}</div>
          </div>
          <div className="input-box row">
            <input name="forbidGuestVoice" type="checkbox" checked={channel.forbidGuestVoice} onChange={handleForbidGuestVoiceChange} readOnly={isReadOnly} />
            <div className="label">{t('forbid-guest-voice-label')}</div>
          </div>
        </div>
      </div>
    </div>
  );
});

SpeakingPermissionPage.displayName = 'SpeakingPermissionPage';

export default SpeakingPermissionPage;
