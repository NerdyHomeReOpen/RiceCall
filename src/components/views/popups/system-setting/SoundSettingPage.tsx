import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useSoundPlayer } from '@/providers/SoundPlayer';

interface SoundSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const SOUNDS = [
  { sound: 'enterVoiceChannel', setting: 'isEnterVoiceChannelSoundEnabled', label: 'enter-channel-sound-label' },
  { sound: 'leaveVoiceChannel', setting: 'isLeaveVoiceChannelSoundEnabled', label: 'leave-channel-sound-label' },
  { sound: 'startSpeaking', setting: 'isStartSpeakingSoundEnabled', label: 'start-speaking-sound-label' },
  { sound: 'stopSpeaking', setting: 'isStopSpeakingSoundEnabled', label: 'stop-speaking-sound-label' },
  { sound: 'receiveDirectMessage', setting: 'isReceiveDirectMessageSoundEnabled', label: 'receive-direct-message-sound-label' },
  { sound: 'receiveChannelMessage', setting: 'isReceiveChannelMessageSoundEnabled', label: 'receive-channel-message-sound-label' },
] as const;

const SoundSettingPage: React.FC<SoundSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();
  const { playSound } = useSoundPlayer();

  const handleDisableAllSoundEffectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ disableAllSoundEffect: e.target.checked });
  };

  const handleSoundEnabledChange = (setting: (typeof SOUNDS)[number]['setting']) => {
    onSystemSettingsChange({ [setting]: !systemSettings[setting] });
  };

  return (
    <div className="setting-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-row">
        <input name="disable-sound-effect-all" type="checkbox" checked={systemSettings.disableAllSoundEffect} onChange={handleDisableAllSoundEffectChange} />
        <div>{t('disable-all-sound-effect-label')}</div>
      </div>
      <div className="flex shrink-0 flex-col pl-[10px]">
        <div className="setting-title">{t('sound-effect-setting')}</div>
        <div className="setting-label">{t('sound-effect-setting-description')}</div>
        <div className="w-[397px] h-[236px] mt-[10px] border border-setting-line">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr className="h-[30px] *:px-[10px] *:font-normal *:text-left *:whitespace-nowrap *:bg-setting-table-header *:border-b *:border-setting-line">
                <th className="border-r">{t('sound-effect-type-label')}</th>
                <th className="w-[80px] border-r">{t('sound-effect-preview-label')}</th>
                <th className="w-[100px]">{t('sound-effect-status-label')}</th>
              </tr>
            </thead>
            <tbody>
              {SOUNDS.map(({ sound, setting, label }) => (
                <tr key={sound} className="h-[25px] *:px-[10px]">
                  <td>{t(label)}</td>
                  <td>
                    <div
                      className="w-[17px] h-[17px] cursor-pointer bg-[url('/playback.png')] bg-no-repeat bg-position-[0] bg-cover hover:bg-position-[-17px] active:bg-position-[-34px]"
                      onClick={() => playSound(sound, true)}
                    />
                  </td>
                  <td
                    className={`whitespace-nowrap ${systemSettings.disableAllSoundEffect ? '' : 'cursor-pointer'}`}
                    onClick={systemSettings.disableAllSoundEffect ? undefined : () => handleSoundEnabledChange(setting)}
                  >
                    {!systemSettings[setting] || systemSettings.disableAllSoundEffect ? <div className="disabled">{t('disable')}</div> : <div>{t('enable')}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="disabled flex gap-[12px] w-[387px] mt-[20px]">
          <input name="sound-effect-path" type="text" value="" className="field flex-1 min-w-0" disabled readOnly />
          <div className="button disabled min-w-[96px]">{t('change-folder')}</div>
        </div>
      </div>
    </div>
  );
});

SoundSettingPage.displayName = 'SoundSettingPage';

export default SoundSettingPage;
