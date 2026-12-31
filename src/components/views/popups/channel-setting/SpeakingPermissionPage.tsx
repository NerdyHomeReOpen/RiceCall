import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface SpeakingPermissionPageProps {
  isVisible: boolean;
  channel: Types.MyChannel | null;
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
    <div className="setting-page pt-[10px] pr-[13px] pl-[15px]" inert={!channel} style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('speaking-permission')}</div>
      <div className="setting-group pt-[15px]">
        <div className="setting-row min-h-[30px]">
          <input name="forbidGuestQueue" type="checkbox" checked={!!channel?.forbidGuestQueue} onChange={handleForbidGuestQueueChange} readOnly={isReadOnly} />
          <div>{t('forbid-guest-queue-label')}</div>
        </div>
        <div className="setting-row min-h-[30px]">
          <input name="forbidGuestVoice" type="checkbox" checked={!!channel?.forbidGuestVoice} onChange={handleForbidGuestVoiceChange} readOnly={isReadOnly} />
          <div>{t('forbid-guest-voice-label')}</div>
        </div>
      </div>
    </div>
  );
});

SpeakingPermissionPage.displayName = 'SpeakingPermissionPage';

export default SpeakingPermissionPage;
