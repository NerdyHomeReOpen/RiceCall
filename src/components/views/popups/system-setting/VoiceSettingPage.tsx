import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import HotKeyField from './HotKeyField';

interface VoiceSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const VoiceSettingPage: React.FC<VoiceSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();

  const handleDefaultSpeakingModeKeyChange = () => {
    onSystemSettingsChange({ speakingMode: 'key' });
  };

  const handleDefaultSpeakingModeAutoChange = () => {
    onSystemSettingsChange({ speakingMode: 'auto' });
  };

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('default-speaking-mode')}</div>
        </div>
        <div className="input-box row">
          <input name="default-speaking-auto" type="radio" checked={systemSettings.speakingMode === 'key'} onChange={handleDefaultSpeakingModeKeyChange} />
          <div className="label">{t('default-speaking-mode-key-label')}</div>
        </div>
        {systemSettings.speakingMode === 'key' && (
          <>
            <div className="input-box">
              <HotKeyField name="speaking-key" setting="defaultSpeakingKey" className="max-w-[200px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
            </div>
            <div className="label">{t('setting-speaking-key-description')}</div>
          </>
        )}
        <div className="input-box row">
          <input name="default-speaking-auto" type="radio" checked={systemSettings.speakingMode === 'auto'} onChange={handleDefaultSpeakingModeAutoChange} />
          <div className="label">{t('default-speaking-mode-auto-label')}</div>
        </div>
      </div>
    </div>
  );
});

VoiceSettingPage.displayName = 'VoiceSettingPage';

export default VoiceSettingPage;
