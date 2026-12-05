import React, { useLayoutEffect, useRef, useState } from 'react';

import Logger from '@/utils/logger';
import { addRecentColor, getPaletteColor, toHexString } from '@/utils/color';

const RECENT_COLORS_KEY = 'recent-text-colors';
const RECENT_COLOR_SLOTS = 8;

function loadRecentColors(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_COLORS_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((color) => typeof color === 'string') : [];
  } catch {
    return [];
  }
}

interface ColorPickerProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  onColorSelect: (color: string) => void;
  onClose: () => void;
}

const ColorPicker: React.FC<ColorPickerProps> = React.memo(({ x, y, direction, onColorSelect, onClose }) => {
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [pickerX, setPickerX] = useState<number>(x);
  const [pickerY, setPickerY] = useState<number>(y);
  const [recentColors] = useState<string[]>(loadRecentColors);

  const selectColor = (color: string) => {
    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(addRecentColor(recentColors, color)));
    onColorSelect(color);
    onClose();
  };

  const handlePaletteClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    getPaletteColor(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height)
      .then((rgb) => selectColor(toHexString(rgb)))
      .catch(() => new Logger('COLOR_PICKER').error('Error loading the colour palette image'));
  };

  useLayoutEffect(() => {
    if (!colorPickerRef.current) return;
    const { offsetWidth: pickerWidth, offsetHeight: pickerHeight } = colorPickerRef.current;
    const { innerWidth: windowWidth, innerHeight: windowHeight } = window;
    const marginEdge = 10;
    let newPosX = x;
    let newPosY = y;

    if (direction === 'left-top' || direction === 'right-top') {
      newPosY -= pickerHeight;
    }

    if (direction === 'left-top' || direction === 'left-bottom') {
      newPosX -= pickerWidth;
    }

    if (newPosX + pickerWidth + marginEdge > windowWidth) {
      newPosX = windowWidth - pickerWidth - marginEdge;
    }

    if (newPosX < marginEdge) {
      newPosX = marginEdge;
    }

    if (newPosY + pickerHeight + marginEdge > windowHeight) {
      newPosY = windowHeight - pickerHeight - marginEdge;
    }

    if (newPosY < marginEdge) {
      newPosY = marginEdge;
    }

    setPickerX(newPosX);
    setPickerY(newPosY);
    setIsVisible(true);
  }, [x, y, direction]);

  return (
    <div
      ref={colorPickerRef}
      className="color-picker-container context-menu-container absolute z-10000 p-[5px] bg-background border border-border shadow-box-shadow"
      style={isVisible ? { left: pickerX, top: pickerY } : { opacity: 0 }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="w-[270px] h-[105px] cursor-crosshair bg-[url('/skin_palette.svg')] bg-no-repeat bg-position-[0_0] bg-cover" onClick={handlePaletteClick} />
      <div className="grid grid-cols-[repeat(8,1fr)] gap-[4px] mt-[5px]">
        {Array.from({ length: RECENT_COLOR_SLOTS }, (_, i) => recentColors[i]).map((color, i) =>
          color ? (
            <div key={i} className="h-[20px] cursor-pointer border border-border hover:border-[#20a5d8]" style={{ backgroundColor: color }} title={color} onClick={() => selectColor(color)} />
          ) : (
            <div key={i} className="h-[20px] border border-border" />
          ),
        )}
      </div>
    </div>
  );
});

ColorPicker.displayName = 'ColorPicker';

export default ColorPicker;
