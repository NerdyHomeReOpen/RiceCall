import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import HotKeyField from './HotKeyField';

interface HotKeySettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const HotKeySettingPage: React.FC<HotKeySettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('hot-key-setting')}</div>
        </div>
        <div className="input-box col">
          <div className="label">{t('hot-key-open-main-window-label')}</div>
          <HotKeyField name="hot-key-open-main-window" setting="hotKeyOpenMainWindow" className="max-w-[300px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
        </div>
        <div className="input-box col">
          <div className="label">{t('hot-key-increase-volume-label')}</div>
          <HotKeyField name="hot-key-increase-volume" setting="hotKeyIncreaseVolume" className="max-w-[300px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
        </div>
        <div className="input-box col">
          <div className="label">{t('hot-key-decrease-volume-label')}</div>
          <HotKeyField name="hot-key-decrease-volume" setting="hotKeyDecreaseVolume" className="max-w-[300px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
        </div>
        <div className="input-box col">
          <div className="label">{t('hot-key-toggle-speaker-label')}</div>
          <HotKeyField name="hot-key-toggle-speaker" setting="hotKeyToggleSpeaker" className="max-w-[300px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
        </div>
        <div className="input-box col">
          <div className="label">{t('hot-key-toggle-microphone-label')}</div>
          <HotKeyField name="hot-key-toggle-microphone" setting="hotKeyToggleMicrophone" className="max-w-[300px]" systemSettings={systemSettings} onSystemSettingsChange={onSystemSettingsChange} />
        </div>
      </div>
    </div>
  );
});

HotKeySettingPage.displayName = 'HotKeySettingPage';

export default HotKeySettingPage;
