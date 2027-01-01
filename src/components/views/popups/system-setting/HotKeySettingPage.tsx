import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { isElectron } from '@/utils/platform';

import HotKeyField from './HotKeyField';

interface HotKeySettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const HotKeySettingPage: React.FC<HotKeySettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();

  return (
    <div className="setting-page gap-[5px]" style={isVisible ? {} : { display: 'none' }}>
      {isElectron() && (
        <HotKeyField
          name="hot-key-open-main-window"
          setting="hotKeyOpenMainWindow"
          label={t('hot-key-open-main-window-label')}
          systemSettings={systemSettings}
          onSystemSettingsChange={onSystemSettingsChange}
        />
      )}
      <div className="disabled flex shrink-0 flex-col">
        <div className="setting-label">{t('hot-key-screenshot-label')}</div>
        <input name="hot-key-screenshot" type="text" value={systemSettings.hotKeyScreenshot} className="field w-full" disabled readOnly />
      </div>
      <HotKeyField
        name="hot-key-increase-volume"
        setting="hotKeyIncreaseVolume"
        label={t('hot-key-increase-volume-label')}
        systemSettings={systemSettings}
        onSystemSettingsChange={onSystemSettingsChange}
      />
      <HotKeyField
        name="hot-key-decrease-volume"
        setting="hotKeyDecreaseVolume"
        label={t('hot-key-decrease-volume-label')}
        systemSettings={systemSettings}
        onSystemSettingsChange={onSystemSettingsChange}
      />
      <HotKeyField
        name="hot-key-toggle-speaker"
        setting="hotKeyToggleSpeaker"
        label={t('hot-key-toggle-speaker-label')}
        systemSettings={systemSettings}
        onSystemSettingsChange={onSystemSettingsChange}
      />
      <HotKeyField
        name="hot-key-toggle-microphone"
        setting="hotKeyToggleMicrophone"
        label={t('hot-key-toggle-microphone-label')}
        systemSettings={systemSettings}
        onSystemSettingsChange={onSystemSettingsChange}
      />
      <div className="button disabled min-w-[130px] h-[26px]! px-[20px] mt-[10px]">{t('restore-default-setting')}</div>
    </div>
  );
});

HotKeySettingPage.displayName = 'HotKeySettingPage';

export default HotKeySettingPage;
