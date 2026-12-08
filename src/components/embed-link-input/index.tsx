import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface EmbedLinkInputProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  onSubmit: (linkUrl: string) => void;
  onClose: () => void;
}

const EmbedLinkInput: React.FC<EmbedLinkInputProps> = React.memo(({ x, y, direction, onSubmit, onClose }) => {
  const { t } = useTranslation();
  const embedLinkInputRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [pickerX, setPickerX] = useState<number>(x);
  const [pickerY, setPickerY] = useState<number>(y);
  const [linkUrl, setLinkUrl] = useState<string>('');

  const handleLinkUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLinkUrl(e.target.value);
  };

  const handleConfirmButtonClick = () => {
    onSubmit(linkUrl);
    onClose();
  };

  const handleCloseButtonClick = () => {
    onClose();
  };

  useLayoutEffect(() => {
    if (!embedLinkInputRef.current) return;
    const { offsetWidth: pickerWidth, offsetHeight: pickerHeight } = embedLinkInputRef.current;
    const { innerWidth: windowWidth, innerHeight: windowHeight } = window;
    const marginEdge = 10;
    let newPositionX = x;
    let newPositionY = y;

    if (direction === 'left-top' || direction === 'right-top') {
      newPositionY -= pickerHeight;
    }

    if (direction === 'left-top' || direction === 'left-bottom') {
      newPositionX -= pickerWidth;
    }

    if (newPositionX + pickerWidth + marginEdge > windowWidth) {
      newPositionX = windowWidth - pickerWidth - marginEdge;
    }

    if (newPositionX < marginEdge) {
      newPositionX = marginEdge;
    }

    if (newPositionY + pickerHeight + marginEdge > windowHeight) {
      newPositionY = windowHeight - pickerHeight - marginEdge;
    }

    if (newPositionY < marginEdge) {
      newPositionY = marginEdge;
    }

    setPickerX(newPositionX);
    setPickerY(newPositionY);
    setIsVisible(true);
  }, [x, y, direction]);

  return (
    <div
      ref={embedLinkInputRef}
      className={`context-menu-container col absolute z-10000 w-[200px] p-[5px] bg-background rounded-[5px] shadow-box-shadow`}
      style={isVisible ? { left: pickerX, top: pickerY } : { opacity: 0 }}
    >
      <div className="input-box col">
        <div className="label">{t('link')}</div>
        <input type="text" placeholder="YouTube/Twitch/Kick" value={linkUrl} onChange={handleLinkUrlChange} />
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="button" onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
    </div>
  );
});

EmbedLinkInput.displayName = 'EmbedLinkInput';

export default EmbedLinkInput;
