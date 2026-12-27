import React from 'react';

import type * as Types from '@/types';

interface PopupHeaderProps {
  title: string;
  buttons: ('minimize' | 'maximize' | 'close')[];
  popupType: Types.PopupType;
  isFullscreen: boolean;
  onMinimize: () => void;
  onMaximize: () => void;
  onRestore: () => void;
  onClose: () => void;
}

const PopupHeader: React.FC<PopupHeaderProps> = React.memo(({ title, buttons, popupType, isFullscreen, onMinimize, onMaximize, onRestore, onClose }) => {
  const handleMinimizeButtonClick = () => {
    onMinimize();
  };

  const handleMaximizeButtonClick = () => {
    onMaximize();
  };

  const handleRestoreButtonClick = () => {
    onRestore();
  };

  const handleCloseButtonClick = () => {
    onClose();
  };

  return (
    <header
      className="z-10 flex shrink-0 items-center justify-between h-[30px] px-[5px] text-secondary-color bg-main-color bg-(image:--header-image) bg-no-repeat bg-position-[0_0] bg-cover [-webkit-app-region:drag]"
      data-draggable
    >
      <div
        className={`flex min-w-0 items-center before:shrink-0 ${buttons.includes('maximize') ? 'before:w-[22px] before:h-[22px]' : 'before:w-[20px] before:h-[20px]'} before:content-[''] before:bg-[url('/rc_logo_small.png')] before:bg-no-repeat before:bg-center before:bg-auto`}
        data-popup-type={popupType}
      >
        <div className="px-[3px] overflow-hidden text-ellipsis text-[12px] whitespace-nowrap">{title}</div>
      </div>
      <div className="flex gap-[5px] items-center justify-end min-w-fit [-webkit-app-region:no-drag] cursor-pointer">
        {buttons.includes('minimize') && (
          <div
            className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-no-repeat bg-position-[0_0] bg-cover hover:bg-position-[-20px_0] active:bg-position-[-40px_0] bg-[url('/Button_Minsize.png')]"
            onClick={handleMinimizeButtonClick}
          />
        )}
        {buttons.includes('maximize') &&
          (isFullscreen ? (
            <div
              className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-no-repeat bg-position-[0_0] bg-cover hover:bg-position-[-20px_0] active:bg-position-[-40px_0] bg-[url('/Button_Restore.png')]"
              onClick={handleRestoreButtonClick}
            />
          ) : (
            <div
              className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-no-repeat bg-position-[0_0] bg-cover hover:bg-position-[-20px_0] active:bg-position-[-40px_0] bg-[url('/Button_Maxsize.png')]"
              onClick={handleMaximizeButtonClick}
            />
          ))}
        {buttons.includes('close') && (
          <div
            className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-no-repeat bg-position-[0_0] bg-cover hover:bg-position-[-20px_0] active:bg-position-[-40px_0] bg-[url('/Button_Close.png')]"
            onClick={handleCloseButtonClick}
          />
        )}
      </div>
    </header>
  );
});

PopupHeader.displayName = 'PopupHeader';

export default PopupHeader;
