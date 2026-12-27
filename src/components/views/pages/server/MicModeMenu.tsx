import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { useWebRTC } from '@/providers/WebRTC';

import { useAppSelector } from '@/hooks/useStore';

const MicModeMenu: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { changeVoiceThreshold } = useWebRTC();
  const voiceThreshold = useAppSelector((state) => state.webrtc.voiceThreshold, shallowEqual);
  const speakingMode = useAppSelector((state) => state.webrtc.speakingMode, shallowEqual);
  const volumePercent = useAppSelector((state) => state.webrtc.volumePercent, shallowEqual);
  const isActive = volumePercent > voiceThreshold;
  const defaultSpeakingKey = ipc.systemSettings.defaultSpeakingKey.get();
  const isKeyMode = speakingMode === 'key';
  const isAutoMode = speakingMode === 'auto';

  const handleKeyModeSelect = () => {
    if (isKeyMode) return;
    ipc.systemSettings.speakingMode.set('key');
  };

  const handleAutoModeSelect = () => {
    if (isAutoMode) return;
    ipc.systemSettings.speakingMode.set('auto');
  };

  const handleVoiceThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    changeVoiceThreshold(parseInt(e.target.value));
  };

  return (
    <div className="mic-mode-menu floating absolute right-0 bottom-full z-10000 flex flex-col justify-around w-[250px] p-[10px] overflow-hidden cursor-default bg-background rounded-[3px]">
      <div className="col">
        <div className="label">{t('current-speaking-mode')}</div>
        <div className="input-box row">
          <input type="radio" name="visibility" checked={isKeyMode} onChange={handleKeyModeSelect} />
          <div className="label">{t('default-speaking-mode-key-label')}</div>
          <div style={isKeyMode ? {} : { display: 'none' }} className="input-box">
            <input name="speaking-key" type="text" value={defaultSpeakingKey} className="max-w-[200px]" readOnly />
          </div>
        </div>
        <div className="input-box row">
          <input type="radio" name="visibility" checked={isAutoMode} onChange={handleAutoModeSelect} />
          <div className="label">{t('default-speaking-mode-auto-label')}</div>
          <div style={isAutoMode ? {} : { display: 'none' }} className="flex gap-[6px] items-end">
            <input
              className={`threshold-bar ${isActive ? 'speaking' : ''}`}
              type="range"
              min="0"
              max="100"
              value={voiceThreshold}
              style={{ '--volume': volumePercent / 100 } as React.CSSProperties}
              onChange={handleVoiceThresholdChange}
            />
            <div className={`threshold-speaking ${isActive ? 'active' : ''}`} />
          </div>
        </div>
      </div>
    </div>
  );
});

MicModeMenu.displayName = 'MicModeMenu';

export default MicModeMenu;
