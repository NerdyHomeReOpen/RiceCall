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
    <div className="setting-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('default-speaking-mode')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <input name="default-speaking-mode" type="radio" checked={systemSettings.speakingMode === 'key'} onChange={handleDefaultSpeakingModeKeyChange} />
          <div>{t('default-speaking-mode-key-label')}</div>
        </div>
        {systemSettings.speakingMode === 'key' && (
          <div className="flex flex-col pl-[30px]">
            <HotKeyField
              name="speaking-key"
              setting="defaultSpeakingKey"
              hint={t('setting-speaking-key-description')}
              className="w-[216px]"
              systemSettings={systemSettings}
              onSystemSettingsChange={onSystemSettingsChange}
            />
          </div>
        )}
        <div className="setting-row my-[10px]">
          <input name="default-speaking-mode" type="radio" checked={systemSettings.speakingMode === 'auto'} onChange={handleDefaultSpeakingModeAutoChange} />
          <div>{t('default-speaking-mode-auto-label')}</div>
        </div>
        {systemSettings.speakingMode === 'auto' && (
          <div className="setting-row mt-[-5px] mb-[5px] ml-[20px] disabled">
            <input name="manual-sensitivity" type="checkbox" checked={false} disabled readOnly />
            <div>{t('manual-sensitivity-label')}</div>
          </div>
        )}
        <div className="setting-row disabled">
          <input name="speaking-mode-auto-key" type="checkbox" checked={false} disabled readOnly />
          <div>{t('speaking-mode-auto-key-label')}</div>
        </div>
      </div>
    </div>
  );
});

VoiceSettingPage.displayName = 'VoiceSettingPage';

export default VoiceSettingPage;
