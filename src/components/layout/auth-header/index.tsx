import React from 'react';

interface AuthHeaderProps {
  /** The text of the title bar; without it the bar shows the name of the App as a picture. */
  title?: string;
  onMinimize: () => void;
  onClose: () => void;
}

const AuthHeader: React.FC<AuthHeaderProps> = React.memo(({ title, onMinimize, onClose }) => {
  const handleMinimizeClick = () => {
    onMinimize();
  };

  const handleCloseClick = () => {
    onClose();
  };

  return (
    <header
      className={`z-10 flex shrink-0 justify-between h-[38px] ${title ? 'pr-[5px] pb-px pl-[6px]' : 'pt-px pr-[11px] pl-[11px]'} text-secondary-color bg-main-color bg-(image:--header-image) bg-no-repeat bg-[position:0_0] bg-cover [-webkit-app-region:drag]`}
    >
      <div className="flex gap-px items-center min-w-0 before:inline-block before:min-w-[18px] before:min-h-[18px] before:content-[''] before:bg-[url('/rc_logo_small.png')] before:bg-no-repeat before:bg-center before:bg-auto">
        {title ? (
          <div className="px-[3px] overflow-hidden text-ellipsis text-[12px] text-title-color whitespace-nowrap">{title}</div>
        ) : (
          <div className="w-[80px] h-[24px] ml-[-3px] bg-[url('/login_logo_title.png')] bg-no-repeat bg-center bg-contain" />
        )}
      </div>
      <div className="flex gap-[5px] items-center justify-end min-w-fit [-webkit-app-region:no-drag] cursor-pointer">
        <div
          className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-[url('/Button_Minsize.png')] bg-no-repeat bg-[position:0_0] bg-cover hover:bg-[position:-20px_0] active:bg-[position:-40px_0]"
          onClick={handleMinimizeClick}
        />
        <div
          className="inline-block min-w-[20px] min-h-[20px] cursor-pointer bg-[url('/Button_Close.png')] bg-no-repeat bg-[position:0_0] bg-cover hover:bg-[position:-20px_0] active:bg-[position:-40px_0]"
          onClick={handleCloseClick}
        />
      </div>
    </header>
  );
});

AuthHeader.displayName = 'AuthHeader';

export default AuthHeader;
