import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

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

  const handleRecordFormatSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ recordFormat: e.target.value as Types.RecordFormat });
  };

  const handleRecordSavePathSelectButtonClick = () => {
    ipc.record.savePath.select().then((path) => {
      if (path) onSystemSettingsChange({ recordSavePath: path });
    });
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
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
      <div className="col">
        <div className="label-header">
          <div className="label">{t('audio-setting')}</div>
        </div>
        <div className="input-box col">
          <div className="label">{t('input-device')}</div>
          <div className="select-box w-full min-w-0">
            <select value={systemSettings.inputAudioDevice} onChange={handleInputAudioDeviceSelect}>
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
        </div>
        <div className="input-box col">
          <div className="label">{t('output-device')}</div>
          <div className="select-box w-full min-w-0">
            <select value={systemSettings.outputAudioDevice} onChange={handleOutputAudioDeviceSelect}>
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
        </div>
        <div className="label-header">
          <div className="label">{t('record-setting')}</div>
        </div>
        <div className="input-box col">
          <div className="label">{t('record-format')}</div>
          <div className="select-box">
            <select value={systemSettings.recordFormat} onChange={handleRecordFormatSelect}>
              <option value="wav">{'WAV'}</option>
              <option value="mp3">{'MP3'}</option>
            </select>
          </div>
          <div className="input-box col">
            <div className="label">{t('record-save-path')}</div>
            <div className="row">
              <input name="record-save-path" type="text" value={systemSettings.recordSavePath} className="max-w-[300px]" readOnly />
              <button className="button" onClick={handleRecordSavePathSelectButtonClick}>
                {t('select-record-save-path')}
              </button>
            </div>
          </div>
        </div>
        <div className="label-header">
          <div className="label">{t('mix-setting')}</div>
        </div>
        <div className="input-box row">
          <input name="echo-cancellation" type="checkbox" checked={systemSettings.isEchoCancellationEnabled} onChange={handleIsEchoCancellationEnabledChange} />
          <div className="label">{t('echo-cancellation-label')}</div>
        </div>
        <div className="input-box row">
          <input name="noise-cancellation" type="checkbox" checked={systemSettings.isNoiseCancellationEnabled} onChange={handleIsNoiseCancellationEnabledChange} />
          <div className="label">{t('noise-cancellation-label')}</div>
        </div>
        <div className="input-box row">
          <input name="microphone-amplification" type="checkbox" checked={systemSettings.isMicrophoneAmplificationEnabled} onChange={handleIsMicrophoneAmplificationEnabledChange} />
          <div className="label">{t('microphone-amplification-label')}</div>
        </div>
      </div>
    </div>
  );
});

AudioSettingPage.displayName = 'AudioSettingPage';

export default AudioSettingPage;
