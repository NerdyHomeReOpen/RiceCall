import React, { useLayoutEffect, useRef, useState } from 'react';

import { DEFAULT_EMOJIS, DEFAULT_FONT_SIZE, TEXT_SIZES, TW_EMOJIS } from '@/constants';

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
    textColor: propTextColor = 'var(--text-color)',
    onEmojiSelect,
    onFontSizeChange,
    onTextColorChange,
  }) => {
    const { showColorPicker } = useContextMenu();
    const emojiPickerRef = useRef<HTMLDivElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [pickerX, setPickerX] = useState<number>(x);
    const [pickerY, setPickerY] = useState<number>(y);
    const [activeTab, setActiveTab] = useState<'def' | 'other'>('def');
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
        className="context-menu-container floating absolute z-10000 flex flex-col gap-[5px] w-[300px] px-px pt-[11px] pb-px bg-background outline outline-floating-border -outline-offset-1 rounded-[2px]"
        style={isVisible ? { left: pickerX, top: pickerY, position: 'fixed' } : { opacity: 0, position: 'fixed' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {shouldShowFontbar && (
          <div className="flex gap-[5px] items-center h-[24px] pl-[10px]">
            <div className="flex-[0_0_12px] w-[12px] h-[12px] mr-[8px] ml-[10px] bg-[url('/channel/FontButton.png')] bg-no-repeat bg-center bg-contain" aria-hidden="true" />
            <div className="select-box w-[65px]!">
              <select value={fontSize} onChange={handleFontSizeChange}>
                {TEXT_SIZES.map((size) => (
                  <option key={size} value={`${size}px`}>
                    {size}px
                  </option>
                ))}
              </select>
            </div>
            <div className="select-box w-[90px]! ml-[8px] cursor-pointer" onMouseDown={handleColorPickerClick}>
              <div className="color-box flex items-center w-full h-[23px] pl-[5px]">
                <div className="w-[50px] h-[13px] border border-border" style={{ backgroundColor: selectedColor }} />
              </div>
            </div>
          </div>
        )}
        <div className="h-[170px] pl-[8px]">
          <div className="emoji-grid" style={activeTab === 'def' ? {} : { display: 'none' }} role="tabpanel" aria-labelledby="btn-def" tabIndex={0}>
            {DEFAULT_EMOJIS.map((e) => (
              <EmojiItem key={`def-${e.code}`} emoji={e} onEmojiSelect={handleEmojiSelect} />
            ))}
          </div>
          <div className="emoji-grid" style={activeTab === 'other' ? {} : { display: 'none' }} role="tabpanel" aria-labelledby="btn-other" tabIndex={0}>
            {TW_EMOJIS.map((e) => (
              <EmojiItem key={`other-${e.code}`} emoji={e} onEmojiSelect={handleEmojiSelect} />
            ))}
          </div>
        </div>
        <div className="flex gap-[8px] h-[32px] mt-[6px] pl-[10px] bg-background-secondary border-t border-floating-line" role="tablist">
          <button id="btn-def" type="button" className="emoji-tab bg-[url('/im/deftab.png')]" role="tab" aria-selected={activeTab === 'def'} onClick={handleDefTabClick} />
          <button id="btn-other" type="button" className="emoji-tab bg-[url('/im/vipEm_Sign.png')]" role="tab" aria-selected={activeTab === 'other'} onClick={handleOtherTabClick} />
          <button id="btn-vip" type="button" className="emoji-tab bg-[url('/im/viptab.png')]" role="tab" aria-selected={false} disabled />
        </div>
      </div>
    );
  },
);

EmojiPicker.displayName = 'EmojiPicker';

export default EmojiPicker;
