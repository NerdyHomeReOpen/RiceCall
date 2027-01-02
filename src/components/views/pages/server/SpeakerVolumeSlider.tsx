import React, { useRef } from 'react';

import { useAppSelector } from '@/hooks/useStore';

import { useWebRTC } from '@/providers/WebRTC';

const SpeakerVolumeSlider = React.memo(() => {
  const { changeSpeakerVolume, toggleSpeakerMuted } = useWebRTC();
  const sliderRef = useRef<HTMLInputElement>(null);
  const isButtonHoveredRef = useRef<boolean>(false);
  const isSpeakerMuted = useAppSelector((state) => state.webrtc.isSpeakerMuted);
  const speakerVolume = useAppSelector((state) => state.webrtc.speakerVolume);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    changeSpeakerVolume(parseInt(e.target.value));
  };

  const handleButtonClick = () => {
    toggleSpeakerMuted();
  };

  const handleButtonMouseEnter = () => {
    isButtonHoveredRef.current = true;
  };

  const handleButtonMouseLeave = () => {
    isButtonHoveredRef.current = false;
  };

  const handleButtonWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    if (!isButtonHoveredRef.current || !sliderRef.current) return;
    const newValue = parseInt(sliderRef.current.value);

    if (e.deltaY > 0) sliderRef.current.value = (newValue - 4).toString();
    else sliderRef.current.value = (newValue + 4).toString();

    changeSpeakerVolume(parseInt(sliderRef.current.value));
  };

  return (
    <div className="relative flex items-center">
      <div
        className={`peer relative w-[20px] h-[20px] cursor-pointer before:absolute before:top-px before:left-px before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/channel/speaker.png')] after:absolute after:top-px after:left-px after:w-[18px] after:h-[18px] after:content-[''] after:bg-[url('/channel/speaker.png')] after:bg-position-[-18px_0] ${isSpeakerMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
      />
      <div className="volume-box absolute -bottom-[2px] -left-[4px] z-10000 hidden flex-col items-center justify-between w-[28px] h-[136px] pt-[4px] pb-[2px] peer-hover:flex hover:flex">
        <input
          ref={sliderRef}
          type="range"
          min="0"
          max="100"
          value={speakerVolume}
          onChange={handleSliderChange}
          className="slider-vertical h-[102px]"
          style={{ '--slider-value': speakerVolume / 100 } as React.CSSProperties}
        />
        <div
          className={`relative w-[20px] h-[20px] cursor-pointer before:absolute before:top-px before:left-px before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/channel/speaker.png')] after:absolute after:top-px after:left-px after:w-[18px] after:h-[18px] after:content-[''] after:bg-[url('/channel/speaker.png')] after:bg-position-[-18px_0] ${isSpeakerMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
          onClick={handleButtonClick}
          onMouseEnter={handleButtonMouseEnter}
          onMouseLeave={handleButtonMouseLeave}
          onWheel={handleButtonWheel}
        />
      </div>
    </div>
  );
});

SpeakerVolumeSlider.displayName = 'SpeakerVolumeSlider';

export default SpeakerVolumeSlider;
