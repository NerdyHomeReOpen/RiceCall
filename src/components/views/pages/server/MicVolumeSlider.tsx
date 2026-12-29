import React, { useEffect, useRef, useState } from 'react';

import { useAppSelector } from '@/hooks/useStore';

import { useWebRTC } from '@/providers/WebRTC';

import MicModeMenu from './MicModeMenu';

const MicVolumeSlider = React.memo(() => {
  const { changeMicVolume, toggleMicMuted } = useWebRTC();
  const sliderRef = useRef<HTMLInputElement>(null);
  const isButtonHoveredRef = useRef<boolean>(false);
  const isMicMuted = useAppSelector((state) => state.webrtc.isMicMuted);
  const micVolume = useAppSelector((state) => state.webrtc.micVolume);
  const [isMicModeMenuVisible, setIsMicModeMenuVisible] = useState<boolean>(false);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    changeMicVolume(parseInt(e.target.value));
  };

  const handleButtonClick = () => {
    toggleMicMuted();
  };

  const handleButtonMouseDown = () => {
    isButtonHoveredRef.current = true;
  };

  const handleButtonMouseUp = () => {
    isButtonHoveredRef.current = false;
  };

  const handleMicModeDropdownButtonClick = () => {
    setIsMicModeMenuVisible(true);
  };

  const handleMicModeMenuClose = () => {
    setIsMicModeMenuVisible(false);
  };

  const handleButtonWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    if (!isButtonHoveredRef.current || !sliderRef.current) return;
    const newValue = parseInt(sliderRef.current.value);

    if (e.deltaY > 0) sliderRef.current.value = (newValue - 4).toString();
    else sliderRef.current.value = (newValue + 4).toString();

    changeMicVolume(parseInt(sliderRef.current.value));
  };

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.mic-mode-menu')) {
        setIsMicModeMenuVisible(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <div className="relative flex items-center">
      <div
        className={`peer relative w-[20px] h-[20px] cursor-pointer before:absolute before:top-px before:left-[2px] before:w-[16px] before:h-[18px] before:content-[''] before:bg-[url('/channel/Mic.png')] after:absolute after:top-px after:left-[2px] after:w-[16px] after:h-[18px] after:content-[''] after:bg-[url('/channel/Mic.png')] after:bg-position-[-16px_0] ${isMicMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
      />
      <div className="volume-box absolute bottom-0 -left-[4px] z-10000 hidden flex-col items-center justify-between w-[28px] h-[136px] pt-[4px] pb-[2px] peer-hover:flex hover:flex">
        <input
          ref={sliderRef}
          type="range"
          min="0"
          max="100"
          value={micVolume}
          onChange={handleSliderChange}
          className="slider-vertical h-[102px]"
          style={{ '--slider-value': micVolume / 100 } as React.CSSProperties}
        />
        <div
          className={`relative w-[20px] h-[20px] cursor-pointer before:absolute before:top-px before:left-[2px] before:w-[16px] before:h-[18px] before:content-[''] before:bg-[url('/channel/Mic.png')] after:absolute after:top-px after:left-[2px] after:w-[16px] after:h-[18px] after:content-[''] after:bg-[url('/channel/Mic.png')] after:bg-position-[-16px_0] ${isMicMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
          onClick={handleButtonClick}
          onMouseEnter={handleButtonMouseDown}
          onMouseLeave={handleButtonMouseUp}
          onWheel={handleButtonWheel}
        />
      </div>
      <div className="relative ml-px">
        <div
          className="relative w-[11px] h-[24px] cursor-pointer before:absolute before:top-[9px] before:left-px before:w-[9px] before:h-[7px] before:content-[''] before:bg-[url('/channel/triangle.png')] hover:before:bg-position-[-9px_0] active:before:bg-position-[-18px_0]"
          onClick={handleMicModeDropdownButtonClick}
        />
        {isMicModeMenuVisible && <MicModeMenu onClose={handleMicModeMenuClose} />}
      </div>
    </div>
  );
});

MicVolumeSlider.displayName = 'MicVolumeSlider';

export default MicVolumeSlider;
