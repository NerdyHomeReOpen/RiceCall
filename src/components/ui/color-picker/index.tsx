import React, { useLayoutEffect, useRef, useState } from 'react';

import Logger from '@/utils/logger';
import { addRecentColor, getPaletteColor, toHexString } from '@/utils/color';

interface ColorPickerProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  onColorSelect: (color: string) => void;
  onClose: () => void;
}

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

const ColorPicker: React.FC<ColorPickerProps> = React.memo(({ x, y, direction, onColorSelect, onClose }) => {
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [pickerX, setPickerX] = useState<number>(x);
  const [pickerY, setPickerY] = useState<number>(y);
  const [recentColors] = useState<string[]>(loadRecentColors);
  const [marker, setMarker] = useState<{ x: number; y: number; color: string } | null>(null);
  const isDraggingRef = useRef(false);
  const markerRequestRef = useRef(0);

  const selectColor = (color: string) => {
    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(addRecentColor(recentColors, color)));
    onColorSelect(color);
    onClose();
  };

  // The pointer is clamped to the palette, so dragging past an edge keeps the colour at that edge.
  const readPaletteColor = (e: React.PointerEvent<HTMLDivElement>, onColor: (x: number, y: number, color: string) => void) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.max(0, Math.min(e.clientX - rect.left, rect.width - 1));
    const py = Math.max(0, Math.min(e.clientY - rect.top, rect.height - 1));

    getPaletteColor(px, py, rect.width, rect.height)
      .then((rgb) => onColor(px, py, toHexString(rgb)))
      .catch((e: unknown) => new Logger('COLOR_PICKER').error(`Error loading the colour palette image: ${e instanceof Error ? e.message : String(e)}`));
  };

  // Only the newest lookup moves the marker, so a slow earlier one cannot jump it back.
  const moveMarker = (e: React.PointerEvent<HTMLDivElement>) => {
    const request = ++markerRequestRef.current;

    readPaletteColor(e, (px, py, color) => {
      if (request === markerRequestRef.current) setMarker({ x: px, y: py, color });
    });
  };

  const handlePalettePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    moveMarker(e);
  };

  const handlePalettePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) moveMarker(e);
  };

  const handlePalettePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    markerRequestRef.current++;
    readPaletteColor(e, (_px, _py, color) => selectColor(color));
  };

  const handlePalettePointerCancel = () => {
    isDraggingRef.current = false;
    markerRequestRef.current++;
    setMarker(null);
  };

  useLayoutEffect(() => {
    if (!colorPickerRef.current) return;
    const { offsetWidth: pickerWidth, offsetHeight: pickerHeight } = colorPickerRef.current;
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
      ref={colorPickerRef}
      className="color-picker-container context-menu-container floating menu-box absolute z-10000 p-[5px]"
      style={isVisible ? { left: pickerX, top: pickerY } : { opacity: 0 }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        className="relative w-[270px] h-[105px] cursor-crosshair touch-none bg-[url('/skin_palette.png')] bg-no-repeat bg-position-[0_0] bg-cover"
        onPointerDown={handlePalettePointerDown}
        onPointerMove={handlePalettePointerMove}
        onPointerUp={handlePalettePointerUp}
        onPointerCancel={handlePalettePointerCancel}
      >
        {marker && (
          <div
            className="absolute w-[12px] h-[12px] -translate-x-1/2 -translate-y-1/2 pointer-events-none border-2 border-text-inverse rounded-full shadow-marker"
            style={{ left: marker.x, top: marker.y, backgroundColor: marker.color }}
          />
        )}
      </div>
      <div className="grid grid-cols-[repeat(8,1fr)] gap-[4px] mt-[5px]">
        {Array.from({ length: RECENT_COLOR_SLOTS }, (_, i) => recentColors[i]).map((color, i) =>
          color ? (
            <div
              key={i}
              className="h-[20px] cursor-pointer border border-border hover:border-border-highlight"
              style={{ backgroundColor: color }}
              aria-label={color}
              data-tooltip={color}
              onClick={() => selectColor(color)}
            />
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
