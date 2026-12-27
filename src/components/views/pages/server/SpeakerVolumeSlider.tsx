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

  const handleButtonMouseDown = () => {
    isButtonHoveredRef.current = true;
  };

  const handleButtonMouseUp = () => {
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
    <div className="relative flex gap-[5px] items-center">
      <div
        className={`peer relative w-[18px] min-w-[18px] h-[18px] min-h-[18px] cursor-pointer bg-[url('/channel/speaker.png')] bg-no-repeat bg-[position:0_0] after:absolute after:min-w-[18px] after:min-h-[18px] after:content-[''] after:bg-[url('/channel/speaker.png')] after:bg-no-repeat after:bg-[position:-18px_0] ${isSpeakerMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
      />
      <div className="floating absolute bottom-[-3px] left-[-3px] z-10000 hidden flex-col items-center justify-end w-[24px] h-fit p-[3px] bg-background rounded-[3px] peer-hover:flex hover:flex">
        <input
          ref={sliderRef}
          type="range"
          min="0"
          max="100"
          value={speakerVolume}
          onChange={handleSliderChange}
          className="slider-vertical mt-[10px] mb-[10px]"
          style={{ '--slider-value': speakerVolume / 100 } as React.CSSProperties}
        />
        <div
          className={`relative w-[18px] min-w-[18px] h-[18px] min-h-[18px] cursor-pointer bg-[url('/channel/speaker.png')] bg-no-repeat bg-[position:0_0] after:absolute after:min-w-[18px] after:min-h-[18px] after:content-[''] after:bg-[url('/channel/speaker.png')] after:bg-no-repeat after:bg-[position:-18px_0] ${isSpeakerMuted ? 'after:opacity-100' : 'after:opacity-0'}`}
          onClick={handleButtonClick}
          onMouseEnter={handleButtonMouseDown}
          onMouseLeave={handleButtonMouseUp}
          onWheel={handleButtonWheel}
        />
      </div>
    </div>
  );
});

SpeakerVolumeSlider.displayName = 'SpeakerVolumeSlider';

export default SpeakerVolumeSlider;
