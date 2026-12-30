import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import NumberField from '@/components/ui/number-field';

interface UpdateSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
  onCheckForUpdates: () => void;
}

const UpdateSettingPage: React.FC<UpdateSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange, onCheckForUpdates }) => {
  const { t } = useTranslation();

  const handleIsAutoCheckForUpdatesEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isAutoCheckForUpdatesEnabled: e.target.checked });
  };

  const handleUpdateChannelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ updateChannel: e.target.value });
  };

  const handleCheckForUpdatesButtonClick = () => {
    onCheckForUpdates();
  };

  const handleUpdateCheckIntervalChange = (minutes: number) => {
    onSystemSettingsChange({ updateCheckInterval: minutes * 60 * 1000 });
  };

  return (
    <div className="setting-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('update-setting')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <input name="auto-check-for-updates" type="checkbox" checked={systemSettings.isAutoCheckForUpdatesEnabled} onChange={handleIsAutoCheckForUpdatesEnabledChange} />
          <div>{t('auto-check-for-updates-label')}</div>
        </div>
        <div className="setting-label mt-[5px]">{t('update-channel-label')}</div>
        <div className="select-box w-[280px]">
          <select name="update-channel" value={systemSettings.updateChannel} onChange={handleUpdateChannelChange}>
            <option value="latest">{t('update-channel-latest-label')}</option>
            <option value="dev">{t('update-channel-dev-label')}</option>
          </select>
        </div>
        <div className="setting-label mt-[5px]">{t('update-check-interval-label')}</div>
        <div className="setting-row">
          <NumberField name="update-check-interval" min={1} max={600} value={systemSettings.updateCheckInterval / 60 / 1000} className="field w-[60px]" onChange={handleUpdateCheckIntervalChange} />
          <div>{t('minute')}</div>
        </div>
        <div className="button min-w-[100px] mt-[15px]" onClick={handleCheckForUpdatesButtonClick}>
          {t('check-for-updates')}
        </div>
      </div>
    </div>
  );
});

UpdateSettingPage.displayName = 'UpdateSettingPage';

export default UpdateSettingPage;
