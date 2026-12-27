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
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="input-box row">
          <input name="disable-sound-effect-all" type="checkbox" checked={systemSettings.disableAllSoundEffect} onChange={handleDisableAllSoundEffectChange} />
          <div className="label">{t('disable-all-sound-effect-label')}</div>
        </div>
        <div className="label-header">
          <div className="label">{t('sound-effect-setting')}</div>
        </div>
        <div>{t('sound-effect-setting-description')}</div>
        <div className="input-box col">
          <table className="h-[330px]">
            <thead>
              <tr>
                <th>{t('sound-effect-type-label')}</th>
                <th>{t('sound-effect-preview-label')}</th>
                <th>{t('sound-effect-status-label')}</th>
              </tr>
            </thead>
            <tbody className="table">
              {SOUNDS.map(({ sound, setting, label }) => (
                <tr key={sound}>
                  <td>{t(label)}</td>
                  <td>
                    <div
                      className="min-w-[17px] min-h-[17px] cursor-pointer bg-[url('/playback.png')] bg-no-repeat bg-position-[0] bg-cover hover:bg-position-[-17px] active:bg-position-[-34px]"
                      onClick={() => playSound(sound, true)}
                    />
                  </td>
                  <td className="cursor-pointer" onClick={() => handleSoundEnabledChange(setting)}>
                    {!systemSettings[setting] || systemSettings.disableAllSoundEffect ? <div className={'disabled'}>{t('disable')}</div> : <div>{t('enable')}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});

SoundSettingPage.displayName = 'SoundSettingPage';

export default SoundSettingPage;
