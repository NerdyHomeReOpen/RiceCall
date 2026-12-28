import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { openSystemSetting } from '@/actions';

import { useWebRTC } from '@/providers/WebRTC';

import { useAppSelector } from '@/hooks/useStore';

interface MicModeMenuProps {
  onClose: () => void;
}

const MicModeMenu: React.FC<MicModeMenuProps> = React.memo(({ onClose }) => {
  const { t } = useTranslation();
  const { changeVoiceThreshold } = useWebRTC();
  const userId = useAppSelector((state) => state.user.data.userId);
  const voiceThreshold = useAppSelector((state) => state.webrtc.voiceThreshold, shallowEqual);
  const speakingMode = useAppSelector((state) => state.webrtc.speakingMode, shallowEqual);
  const volumePercent = useAppSelector((state) => state.webrtc.volumePercent, shallowEqual);
  const isActive = volumePercent > voiceThreshold;
  const defaultSpeakingKey = ipc.systemSettings.defaultSpeakingKey.get();
  const isKeyMode = speakingMode === 'key';
  const isAutoMode = speakingMode === 'auto';

  const handleAdvancedSettingClick = () => {
    openSystemSetting(userId, 'voice');
    onClose();
  };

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
    <div className="mic-mode-menu floating absolute right-0 bottom-full z-10000 flex flex-col w-max min-w-[240px] h-[180px] pt-[5px] whitespace-nowrap cursor-default bg-card-background outline outline-floating-border -outline-offset-1 rounded-[2px]">
      <div className="flex items-center h-[20px] px-[13px] text-text-color-quinary">
        {t('current-speaking-mode')}
        <div className="w-px h-[10px] ml-auto bg-[url('/channel/spliter.png')] bg-center" />
        <button
          type="button"
          className="flex gap-[2px] items-center pl-[4px] text-floating-note bg-transparent cursor-pointer before:w-[12px] before:h-[12px] before:content-[''] before:bg-[url('/channel/defSetting.png')] hover:text-text-color-secondary hover:before:bg-position-[-12px_0] active:before:bg-position-[-24px_0]"
          onClick={handleAdvancedSettingClick}
        >
          {t('advanced-setting')}
        </button>
      </div>
      <div className="flex items-center h-[20px] px-[10px] mt-[6px]">
        <label className={`flex gap-[5px] items-center min-w-[80px] pr-[5px] cursor-pointer ${isKeyMode ? 'text-text-color-secondary' : 'text-floating-note'}`}>
          <input name="speaking-mode" type="radio" checked={isKeyMode} onChange={handleKeyModeSelect} />
          {t('default-speaking-mode-key-label')}
        </label>
        {isKeyMode && <input name="speaking-key" type="text" value={defaultSpeakingKey} className="field w-[120px] h-[20px] px-[5px]" readOnly />}
      </div>
      <div className="flex items-center h-[20px] px-[10px] mt-[15px]">
        <label className={`flex gap-[5px] items-center min-w-[75px] pr-[5px] cursor-pointer ${isAutoMode ? 'text-text-color-secondary' : 'text-floating-note'}`}>
          <input name="speaking-mode" type="radio" checked={isAutoMode} onChange={handleAutoModeSelect} />
          {t('default-speaking-mode-auto-label')}
        </label>
        {isAutoMode && (
          <div className="flex gap-[6px] items-end">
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
        )}
      </div>
      <div className="h-px mt-[5px] mr-[30px] ml-[25px] bg-mic-mode-line" />
      <div className="flex items-center h-[20px] pl-[13px] mt-[4px] text-text-color-quinary">{t('audio-effect')}</div>
      {/* The reverb and the voice test do not exist yet. */}
      <div className="flex gap-[10px] items-center h-[27px] pr-[10px] pl-[14px] disabled">
        <label className="flex gap-[5px] items-center">
          <input name="mix-effect-enabled" type="checkbox" checked={false} disabled readOnly />
          {t('mix-effect-label')}
        </label>
        <input name="mix-effect" type="range" value={0} className="slider-horizontal" disabled readOnly />
      </div>
      <div className="h-px mr-[30px] ml-[25px] bg-mic-mode-line" />
      <button
        type="button"
        className="flex gap-[3px] items-center self-end h-[33px] pr-[14px] pl-[10px] bg-transparent before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/audioTest.png')] before:opacity-50 disabled"
        disabled
      >
        {t('voice-test')}
      </button>
    </div>
  );
});

MicModeMenu.displayName = 'MicModeMenu';

export default MicModeMenu;
