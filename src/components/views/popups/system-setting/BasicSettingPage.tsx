import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { getFontFamily } from '@/utils/default-font';
import { splitAtElement } from '@/utils/language';

interface BasicSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const BasicSettingPage: React.FC<BasicSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();
  const [fontList, setFontList] = useState<string[]>([]);
  const [textBeforeMinutes, textAfterMinutes] = splitAtElement(t('status-auto-idle-label'));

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
    <div className="setting-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title">{t('general-setting')}</div>
      <div className="setting-group">
        <div className="setting-row disabled">
          <input name="isAutoLoginEnabled" type="checkbox" checked={systemSettings.isAutoLoginEnabled} disabled readOnly />
          <div>{t('auto-login-label')}</div>
        </div>
        <div className="setting-row">
          <input name="isAutoLaunchEnabled" type="checkbox" checked={systemSettings.isAutoLaunchEnabled} onChange={handleIsAutoLaunchEnabledChange} />
          <div>{t('auto-launch-label')}</div>
        </div>
        <div className="setting-row">
          <input name="isAlwaysOnTop" type="checkbox" checked={systemSettings.isAlwaysOnTop} onChange={handleIsAlwaysOnTopChange} />
          <div>{t('always-on-top-label')}</div>
        </div>
      </div>
      <div className="setting-title mt-[6px]">{t('status-setting')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <input name="status-auto-idle" type="checkbox" checked={systemSettings.isStatusAutoIdleEnabled} onChange={handleIsStatusAutoIdleEnabledChange} />
          <div dir="auto" className="py-0 leading-[22px]">
            {textBeforeMinutes}
            <input
              name="status-auto-idle-minutes"
              type="number"
              value={systemSettings.statusAutoIdleMinutes}
              min={1}
              max={60}
              className="field w-[30px] align-top [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              onChange={handleStatusAutoIdleMinutesChange}
            />
            {textAfterMinutes}
          </div>
        </div>
        <div className="setting-row disabled">
          <input name="status-auto-dnd" type="checkbox" checked={systemSettings.isStatusAutoDndEnabled} disabled readOnly />
          <div>{t('status-auto-dnd-label')}</div>
        </div>
      </div>
      <div className="setting-title mt-[6px]">{t('channel-setting')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <input name="channel-classic-mode" type="radio" checked={systemSettings.channelUIMode === 'classic'} onChange={handleChannelUIModeClassicSelect} />
          <div>{t('channel-ui-mode-classic-label')}</div>
        </div>
        <div className="setting-row">
          <input name="channel-three-line-mode" type="radio" checked={systemSettings.channelUIMode === 'three-line'} onChange={handleChannelUIModeThreeLineSelect} />
          <div>{t('channel-ui-mode-three-line-label')}</div>
        </div>
        <div className="setting-row">
          <input name="channel-auto-mode" type="radio" checked={systemSettings.channelUIMode === 'auto'} onChange={handleChannelUIModeAutoSelect} />
          <div>{t('channel-ui-mode-auto-label')}</div>
        </div>
      </div>
      <div className="setting-title mt-[6px]">{t('close-setting')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <input name="close-to-tray" type="radio" checked={systemSettings.closeToTray} onChange={handleCloseToTraySelect} />
          <div>{t('close-to-tray-label')}</div>
        </div>
        <div className="setting-row">
          <input name="close-to-exit" type="radio" checked={!systemSettings.closeToTray} onChange={handleCloseToExitSelect} />
          <div>{t('close-to-exit-label')}</div>
        </div>
      </div>
      <div className="setting-title mt-[6px]">{t('font-setting')}</div>
      <div className="setting-group">
        <div className="setting-row">
          <div className="shrink-0 px-[3px]">{t('font')}</div>
          <div className="select-box flex-1 min-w-0 max-w-[180px]">
            <select name="font" value={systemSettings.font} style={{ fontFamily: getFontFamily(systemSettings.font, locale) }} onChange={handleFontSelect}>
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
          <div className="shrink-0 pr-[3px] pl-[15px]">{t('font-size')}</div>
          <input name="font-size" type="number" value={systemSettings.fontSize} min={10} max={14} className="field w-[50px]" onChange={handleFontSizeChange} />
        </div>
      </div>
    </div>
  );
});

BasicSettingPage.displayName = 'BasicSettingPage';

export default BasicSettingPage;
