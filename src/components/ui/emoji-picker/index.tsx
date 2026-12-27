import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_EMOJIS, DEFAULT_FONT_SIZE, TW_EMOJIS } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import EmojiItem from './EmojiItem';

interface EmojiPickerProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  anchorElement?: HTMLElement | null;
  shouldShowFontbar?: boolean;
  fontSize?: string;
  textColor?: string;
  onEmojiSelect?: (code: string, full: string) => void;
  onFontSizeChange?: (size: string) => void;
  onTextColorChange?: (color: string) => void;
}

const EmojiPicker: React.FC<EmojiPickerProps> = React.memo(
  ({
    x,
    y,
    direction,
    anchorElement,
    shouldShowFontbar = false,
    fontSize: propFontSize = `${DEFAULT_FONT_SIZE}px`,
    textColor: propTextColor = '#000000',
    onEmojiSelect,
    onFontSizeChange,
    onTextColorChange,
  }) => {
    const { showColorPicker } = useContextMenu();
    const { t } = useTranslation();
    const emojiPickerRef = useRef<HTMLDivElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [pickerX, setPickerX] = useState<number>(x);
    const [pickerY, setPickerY] = useState<number>(y);
    const [activeTab, setActiveTab] = useState<'def' | 'other' | 'vip'>('def');
    const [fontSize, setFontSize] = useState<string>(propFontSize);
    const [selectedColor, setSelectedColor] = useState<string>(propTextColor);

    const handleFontSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      const size = e.target.value;
      setFontSize(size);
      onFontSizeChange?.(size);
    };

    const handleColorPickerClick = (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const { right: x, top: y } = e.currentTarget.getBoundingClientRect();

      showColorPicker(x, y, 'left-top', (color) => {
        setSelectedColor(color);
        onTextColorChange?.(color);
      });
    };

    const handleDefTabClick = () => {
      setActiveTab('def');
    };

    const handleOtherTabClick = () => {
      setActiveTab('other');
    };

    const handleVipTabClick = () => {
      setActiveTab('vip');
    };

    const handleEmojiSelect = (code: string, full: string) => {
      onEmojiSelect?.(code, full);
    };

    useLayoutEffect(() => {
      setFontSize(propFontSize);
    }, [propFontSize]);

    useLayoutEffect(() => {
      setSelectedColor(propTextColor);
    }, [propTextColor]);

    useLayoutEffect(() => {
      if (!emojiPickerRef.current) return;

      const recalc = () => {
        if (!emojiPickerRef.current) return;
        const { offsetWidth: pickerWidth, offsetHeight: pickerHeight } = emojiPickerRef.current;
        const { innerWidth: windowWidth, innerHeight: windowHeight } = window;
        const marginEdge = 10;
        let newPositionX = x;
        let newPositionY = y;

        if (anchorElement) {
          const rect = anchorElement.getBoundingClientRect();
          const isTop = direction === 'left-top' || direction === 'right-top';
          const isLeft = direction === 'left-top' || direction === 'left-bottom';
          const gap = 6;
          newPositionX = isLeft ? rect.left - (pickerWidth - rect.width) : rect.left;

          if (!isLeft && newPositionX + pickerWidth + marginEdge > windowWidth) {
            newPositionX = rect.right - pickerWidth;
          }

          if (isLeft && newPositionX < marginEdge) {
            newPositionX = rect.left;
          }

          newPositionY = isTop ? rect.top - pickerHeight - gap : rect.bottom + gap;
        } else {
          if (direction === 'left-top' || direction === 'right-top') {
            newPositionY -= pickerHeight;
          }

          if (direction === 'left-top' || direction === 'left-bottom') {
            newPositionX -= pickerWidth;
          }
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
      };

      recalc();

      if (anchorElement) {
        window.addEventListener('resize', recalc);
        window.addEventListener('scroll', recalc, true);

        return () => {
          window.removeEventListener('resize', recalc);
          window.removeEventListener('scroll', recalc, true);
        };
      }
    }, [x, y, direction, anchorElement]);

    return (
      <div
        ref={emojiPickerRef}
        className={`context-menu-container absolute z-10000 box-border flex flex-col pr-px pb-px overflow-hidden bg-background rounded-[2px] shadow-box-shadow ${!shouldShowFontbar ? 'h-[200px]' : ''}`}
        style={isVisible ? { left: pickerX, top: pickerY, position: 'fixed' } : { opacity: 0, position: 'fixed' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {shouldShowFontbar && (
          <div className="flex gap-[5px] items-center h-[34px] pt-[10px] pl-[10px]">
            <div className="flex-[0_0_12px] w-[12px] h-[12px] mr-[8px] ml-[10px] bg-[url('/channel/FontButton.png')] bg-no-repeat bg-center bg-contain" aria-hidden="true" />
            <div className="select-box w-[65px]!">
              <div className="select-box w-full">
                <select value={fontSize} onChange={handleFontSizeChange}>
                  {Array.from({ length: 17 }, (_, i) => (
                    <option key={i} value={`${i + 8}px`}>
                      {i + 8}px
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="group select-box w-[90px]! ml-[8px] cursor-pointer" onMouseDown={handleColorPickerClick}>
              <div className="flex items-center w-full h-[28px] pr-[25px] bg-background border border-border shadow-input-inset group-hover:border-border-secondary">
                <div className="w-[50px] h-[17px] ml-[6px] border border-border" style={{ backgroundColor: selectedColor }} />
              </div>
            </div>
          </div>
        )}
        <div className="relative box-border self-center w-[250px] h-[145px] m-[10px] overflow-hidden">
          <div
            className={`w-full h-full overflow-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar]:h-0 ${activeTab === 'def' ? 'block' : 'hidden'}`}
            aria-labelledby="btn-def"
            tabIndex={0}
          >
            <div className="grid grid-cols-[repeat(10,1fr)] auto-rows-[24px] gap-0 w-full h-full p-0 overflow-auto bg-background border-t border-l border-t-border-subtle border-l-border-subtle">
              {DEFAULT_EMOJIS.map((e) => (
                <EmojiItem key={`def-${e.code}`} emoji={e} onEmojiSelect={handleEmojiSelect} />
              ))}
            </div>
          </div>
          <div
            className={`w-full h-full overflow-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar]:h-0 ${activeTab === 'other' ? 'block' : 'hidden'}`}
            aria-labelledby="btn-other"
            tabIndex={0}
          >
            <div className="grid grid-cols-[repeat(10,1fr)] auto-rows-[24px] gap-0 w-full h-full p-0 overflow-auto bg-background border-t border-l border-t-border-subtle border-l-border-subtle">
              {TW_EMOJIS.map((e) => (
                <EmojiItem key={`other-${e.code}`} emoji={e} onEmojiSelect={handleEmojiSelect} />
              ))}
            </div>
          </div>
          <div
            className={`w-full h-full overflow-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [&::-webkit-scrollbar]:h-0 ${activeTab === 'vip' ? 'block' : 'hidden'}`}
            aria-labelledby="btn-vip"
            tabIndex={0}
          >
            <div className="grid place-items-center w-full h-full text-text-color-quaternary">{t('soon')}</div>
          </div>
        </div>
        <div className="flex gap-[8px] items-center h-[32px] bg-background-secondary border-t border-t-border" role="tablist">
          <button
            id="btn-def"
            className="relative w-[42px] h-[32px] p-0 cursor-pointer bg-transparent border-none before:block before:w-[42px] before:h-[32px] before:content-[''] before:bg-no-repeat before:bg-position-[0_-1px] before:opacity-85 hover:before:bg-position-[-42px_-1px] aria-selected:before:bg-position-[0_-32px] ml-[15px] before:bg-[url('/im/deftab.png')]"
            role="tab"
            aria-selected={activeTab === 'def'}
            onClick={handleDefTabClick}
          />
          <button
            id="btn-other"
            className="relative w-[42px] h-[32px] p-0 cursor-pointer bg-transparent border-none before:block before:w-[42px] before:h-[32px] before:content-[''] before:bg-no-repeat before:bg-position-[0_-1px] before:opacity-85 hover:before:bg-position-[-42px_-1px] aria-selected:before:bg-position-[0_-32px] before:bg-[url('/im/vipEm_Sign.png')]"
            role="tab"
            aria-selected={activeTab === 'other'}
            onClick={handleOtherTabClick}
          />
          <button
            id="btn-vip"
            className="relative w-[42px] h-[32px] p-0 cursor-pointer bg-transparent border-none before:block before:w-[42px] before:h-[32px] before:content-[''] before:bg-no-repeat before:bg-position-[0_-1px] before:opacity-85 hover:before:bg-position-[-42px_-1px] aria-selected:before:bg-position-[0_-32px] before:bg-[url('/im/viptab.png')]"
            role="tab"
            aria-selected={activeTab === 'vip'}
            onClick={handleVipTabClick}
          />
        </div>
      </div>
    );
  },
);

EmojiPicker.displayName = 'EmojiPicker';

export default EmojiPicker;
