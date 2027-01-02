import React from 'react';
import { useTranslation } from 'react-i18next';

interface SendButtonProps {
  className?: string;
  isDisabled: boolean;
  onClick: () => void;
  // While something is sent that can be cancelled.
  onCancel?: () => void;
}

// The button beside a text box that sends what Enter sends. A press leaves the cursor in the box. While the button is grey, the press reaches the element around it.
const SendButton: React.FC<SendButtonProps> = React.memo(({ className = '', isDisabled, onClick, onCancel }) => {
  const { t } = useTranslation();

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className={`shrink-0 ${className}`} onMouseDown={handleMouseDown}>
      {onCancel ? (
        <button type="button" className="button min-w-[50px] h-[34px] px-[4px]" aria-label={t('cancel')} onClick={onCancel}>
          {t('cancel')}
        </button>
      ) : (
        <button
          type="button"
          className="block w-[50px] h-[34px] cursor-pointer bg-transparent bg-[url('/im/icon_enter.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-50px_0] active:bg-position-[-100px_0] disabled:opacity-50"
          aria-label={t('send')}
          data-tooltip={t('send')}
          onClick={onClick}
          disabled={isDisabled}
        />
      )}
    </div>
  );
});

SendButton.displayName = 'SendButton';

export default SendButton;
