import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { VOICE_MODES } from '@/constants';

import { useAppSelector } from '@/hooks/useStore';

import VoiceModeMenu from './VoiceModeMenu';

const VoiceModeButton: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const translationKey = useAppSelector((state) => VOICE_MODES.find(({ voiceMode }) => voiceMode === state.currentChannel.data.voiceMode)?.translationKey ?? '');
  const [isMenuVisible, setIsMenuVisible] = useState<boolean>(false);

  const handleButtonClick = () => {
    setIsMenuVisible(true);
  };

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.voice-mode-menu')) {
        setIsMenuVisible(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <div className="relative">
      <div
        className="flex gap-[10px] items-center min-h-[30px] px-[10px] leading-[15px] break-keep text-text-toolbar cursor-pointer hover:text-text-color-secondary after:shrink-0 after:w-[9px] after:h-[7px] after:content-[''] after:bg-[url('/channel/triangle.png')] hover:after:bg-position-[-9px_0] active:after:bg-position-[-18px_0]"
        onClick={handleButtonClick}
      >
        {t(translationKey)}
      </div>
      {isMenuVisible && <VoiceModeMenu />}
    </div>
  );
});

VoiceModeButton.displayName = 'VoiceModeButton';

export default VoiceModeButton;
