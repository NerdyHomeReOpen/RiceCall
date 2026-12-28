import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface AudioSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const AudioSettingPage: React.FC<AudioSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);

  const handleInputAudioDeviceSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ inputAudioDevice: e.target.value });
  };

  const handleOutputAudioDeviceSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ outputAudioDevice: e.target.value });
  };

  const handleIsEchoCancellationEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isEchoCancellationEnabled: e.target.checked });
  };

  const handleIsNoiseCancellationEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isNoiseCancellationEnabled: e.target.checked });
  };

  const handleIsMicrophoneAmplificationEnabledChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSystemSettingsChange({ isMicrophoneAmplificationEnabled: e.target.checked });
  };

  useEffect(() => {
    navigator.mediaDevices.enumerateDevices().then((devices) => {
      const inputs = devices.filter((device) => device.kind === 'audioinput');
      const outputs = devices.filter((device) => device.kind === 'audiooutput');
      setInputDevices(inputs);
      setOutputDevices(outputs);
    });
  }, []);

  return (
    <div className="setting-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="setting-title min-h-[20px]">{t('advanced-setting')}</div>
      <div className="setting-group">
        <div className="setting-label min-h-[18px] py-0">{t('output-device')}</div>
        <div className="select-box w-[280px] min-w-0 mb-px ml-[5px]">
          <select name="output-audio-device" value={systemSettings.outputAudioDevice} onChange={handleOutputAudioDeviceSelect}>
            <option value="">
              {t('default-speaker')} ({outputDevices[0]?.label || t('unknown-device')})
            </option>
            {outputDevices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || `${t('speaker')} ${outputDevices.indexOf(device) + 1}`}
              </option>
            ))}
          </select>
        </div>
        <div className="setting-label min-h-[18px] py-0 mt-[2px]">{t('input-device')}</div>
        <div className="select-box w-[280px] min-w-0 mb-px ml-[5px]">
          <select name="input-audio-device" value={systemSettings.inputAudioDevice} onChange={handleInputAudioDeviceSelect}>
            <option value="">
              {t('default-microphone')} ({inputDevices[0]?.label || t('unknown-device')})
            </option>
            {inputDevices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || `${t('microphone')} ${inputDevices.indexOf(device) + 1}`}
              </option>
            ))}
          </select>
        </div>
        <div className="button disabled min-w-[100px] mt-[5px] ml-[5px]">{t('voice-test')}</div>
      </div>
      <div className="setting-title mt-[3px]">{t('audio-effect')}</div>
      <div className="setting-group">
        <div className="setting-row disabled min-h-[23px] pb-px">
          <input name="mix-effect" type="checkbox" checked={false} disabled readOnly />
          <div className="min-w-[47px]">{t('mix-effect-label')}</div>
          <div className="select-box w-[150px]">
            <select name="mix-effect-type" disabled />
          </div>
        </div>
        <div className="setting-row small disabled">
          <input name="mix-setting" type="radio" checked={false} disabled readOnly />
          <div>{t('mix-setting-auto-label')}</div>
        </div>
        <div className="setting-row small">
          <input name="mix-setting" type="radio" checked={true} readOnly />
          <div>{t('mix-setting-manual-label')}</div>
        </div>
        <div className="flex flex-col pl-[20px]">
          <div className="setting-row small">
            <input name="echo-cancellation" type="checkbox" checked={systemSettings.isEchoCancellationEnabled} onChange={handleIsEchoCancellationEnabledChange} />
            <div>{t('echo-cancellation-label')}</div>
          </div>
          <div className="setting-row small">
            <input name="noise-cancellation" type="checkbox" checked={systemSettings.isNoiseCancellationEnabled} onChange={handleIsNoiseCancellationEnabledChange} />
            <div>{t('noise-cancellation-label')}</div>
          </div>
          <div className="setting-row small">
            <input name="microphone-amplification" type="checkbox" checked={systemSettings.isMicrophoneAmplificationEnabled} onChange={handleIsMicrophoneAmplificationEnabledChange} />
            <div>{t('microphone-amplification-label')}</div>
          </div>
        </div>
      </div>
      <div className="h-[22px] min-h-[3px]" />
      <div className="setting-title">{t('mix-mode-setting')}</div>
      <div className="setting-group">
        <div className="setting-row small disabled">
          <input name="manual-mix-mode" type="checkbox" checked={false} disabled readOnly />
          <div>{t('manual-mix-mode-label')}</div>
        </div>
        <div className="flex flex-col pl-[20px]">
          <div className="setting-row small disabled">
            <input name="mix-mode" type="radio" checked={false} disabled readOnly />
            <div>{t('mix-all-source-label')}</div>
          </div>
          <div className="setting-row small disabled">
            <input name="mix-mode" type="radio" checked={false} disabled readOnly />
            <div>{t('mix-app-source-label')}</div>
          </div>
        </div>
      </div>
    </div>
  );
});

AudioSettingPage.displayName = 'AudioSettingPage';

export default AudioSettingPage;
