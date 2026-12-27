import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { getFontFamily } from '@/utils/default-font';

interface BasicSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const BasicSettingPage: React.FC<BasicSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();
  const [fontList, setFontList] = useState<string[]>([]);

  const handleIsAutoLoginEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isAutoLoginEnabled: e.target.checked });
  };

  const handleIsAutoLaunchEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isAutoLaunchEnabled: e.target.checked });
  };

  const handleIsAlwaysOnTopChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isAlwaysOnTop: e.target.checked });
  };

  const handleIsStatusAutoIdleEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isStatusAutoIdleEnabled: e.target.checked });
  };

  const handleStatusAutoIdleMinutesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ statusAutoIdleMinutes: Math.max(1, Math.min(60, Number(e.target.value))) });
  };

  const handleIsStatusAutoDndEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isStatusAutoDndEnabled: e.target.checked });
  };

  const handleChannelUIModeClassicSelect = () => {
    onSystemSettingsChange({ channelUIMode: 'classic' });
  };

  const handleChannelUIModeThreeLineSelect = () => {
    onSystemSettingsChange({ channelUIMode: 'three-line' });
  };

  const handleChannelUIModeAutoSelect = () => {
    onSystemSettingsChange({ channelUIMode: 'auto' });
  };

  const handleCloseToTraySelect = () => {
    onSystemSettingsChange({ closeToTray: true });
  };

  const handleCloseToExitSelect = () => {
    onSystemSettingsChange({ closeToTray: false });
  };

  const handleFontSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ font: e.target.value });
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ fontSize: Math.max(10, Math.min(14, Number(e.target.value))) });
  };

  useEffect(() => {
    setFontList(ipc.fontList.get());
  }, []);

  const locale = ipc.systemSettings.locale.get();

  // The chosen font may no longer be on this computer. Without its name the menu would show the default font as chosen.
  const fonts = systemSettings.font && !fontList.includes(systemSettings.font) ? [systemSettings.font, ...fontList] : fontList;

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('general-setting')}</div>
        </div>
        <div className={`input-box row disabled`}>
          <input name="isAutoLoginEnabled" type="checkbox" checked={systemSettings.isAutoLoginEnabled} onChange={handleIsAutoLoginEnabledChange} />
          <div className="label">{t('auto-login-label')}</div>
        </div>
        <div className="input-box row">
          <input name="isAutoLaunchEnabled" type="checkbox" checked={systemSettings.isAutoLaunchEnabled} onChange={handleIsAutoLaunchEnabledChange} />
          <div className="label">{t('auto-launch-label')}</div>
        </div>
        <div className="input-box row">
          <input name="isAlwaysOnTop" type="checkbox" checked={systemSettings.isAlwaysOnTop} onChange={handleIsAlwaysOnTopChange} />
          <div className="label">{t('always-on-top-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('status-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="status-auto-idle" type="checkbox" checked={systemSettings.isStatusAutoIdleEnabled} onChange={handleIsStatusAutoIdleEnabledChange} />
          <div className="label">
            {t('status-auto-idle-label-1')}
            <input name="status-auto-idle-minutes" type="number" value={systemSettings.statusAutoIdleMinutes} min={1} max={60} className="max-w-[50px]" onChange={handleStatusAutoIdleMinutesChange} />
            {t('status-auto-idle-label-2')}
          </div>
        </div>
        <div className={`input-box row disabled`}>
          <input name="status-auto-dnd" type="checkbox" checked={systemSettings.isStatusAutoDndEnabled} onChange={handleIsStatusAutoDndEnabledChange} />
          <div className="label">{t('status-auto-dnd-label') + ' ' + t('soon')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('channel-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="channel-classic-mode" type="radio" checked={systemSettings.channelUIMode === 'classic'} onChange={handleChannelUIModeClassicSelect} />
          <div className="label">{t('channel-ui-mode-classic-label')}</div>
        </div>
        <div className="input-box row">
          <input name="channel-three-line-mode" type="radio" checked={systemSettings.channelUIMode === 'three-line'} onChange={handleChannelUIModeThreeLineSelect} />
          <div className="label">{t('channel-ui-mode-three-line-label')}</div>
        </div>
        <div className="input-box row">
          <input name="channel-auto-mode" type="radio" checked={systemSettings.channelUIMode === 'auto'} onChange={handleChannelUIModeAutoSelect} />
          <div className="label">{t('channel-ui-mode-auto-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('close-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="close-to-tray" type="radio" checked={systemSettings.closeToTray} onChange={handleCloseToTraySelect} />
          <div className="label">{t('close-to-tray-label')}</div>
        </div>
        <div className="input-box row">
          <input name="close-to-exit" type="radio" checked={!systemSettings.closeToTray} onChange={handleCloseToExitSelect} />
          <div className="label">{t('close-to-exit-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('font-setting')}</div>
        </div>
        <div className="row">
          <div className="input-box col">
            <div className="label">{t('font')}</div>
            <div className="select-box">
              <select value={systemSettings.font} className="min-w-[100px]" style={{ fontFamily: getFontFamily(systemSettings.font, locale) }} onChange={handleFontSelect}>
                <option value="" style={{ fontFamily: getFontFamily('', locale) }}>
                  {t('default-font')}
                </option>
                {fonts.map((font) => (
                  <option key={font} value={font} style={{ fontFamily: font }}>
                    {font}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="input-box col">
            <div className="label">{t('font-size')}</div>
            <div className="input-box">
              <input type="number" value={systemSettings.fontSize} min={10} max={14} onChange={handleFontSizeChange} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

BasicSettingPage.displayName = 'BasicSettingPage';

export default BasicSettingPage;
