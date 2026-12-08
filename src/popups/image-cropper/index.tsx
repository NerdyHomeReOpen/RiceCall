import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

type ImageCropperPopupProps = Types.PopupProps<'imageCropper'>;

const INITIAL_CROP_SIZE = 200;
const MIN_CROP_SIZE = 100;

const ImageCropperPopup: React.FC<ImageCropperPopupProps> = React.memo(({ id, imageUint8Array }) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(new Image());
  const imageInfoRef = useRef({ drawX: 0, drawY: 0, drawWidth: 0, drawHeight: 0 });
  const startPositionRef = useRef({ x: 0, y: 0 });
  const [cropBox, setCropBox] = useState({ x: 100, y: 100, size: INITIAL_CROP_SIZE });
  const [isDraggingBox, setIsDraggingBox] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { drawX, drawY, drawWidth, drawHeight } = imageInfoRef.current;
    ctx.drawImage(imageRef.current, drawX, drawY, drawWidth, drawHeight);
    const { x: cropX, y: cropY, size } = cropBox;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.rect(cropX, cropY, size, size);
    ctx.fill('evenodd');
    ctx.restore();
    const previewCanvas = previewRef.current;
    const previewContext = previewCanvas?.getContext('2d');

    if (previewCanvas && previewContext) {
      const sourceX = ((cropX - drawX) / drawWidth) * imageRef.current.width;
      const sourceY = ((cropY - drawY) / drawHeight) * imageRef.current.height;
      const sourceSize = (cropBox.size / drawWidth) * imageRef.current.width;
      const previewSize = 500;
      previewCanvas.width = previewSize;
      previewCanvas.height = previewSize;
      previewContext.clearRect(0, 0, previewSize, previewSize);
      previewContext.imageSmoothingEnabled = true;
      previewContext.imageSmoothingQuality = 'high';
      previewContext.drawImage(imageRef.current, sourceX, sourceY, sourceSize, sourceSize, 0, 0, previewSize, previewSize);
    }
  }, [cropBox]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { x: boxX, y: boxY, size } = cropBox;

    if (x >= boxX && x <= boxX + size && y >= boxY && y <= boxY + size) {
      setIsDraggingBox(true);
      startPositionRef.current = { x, y };
    }
  };

  const handleMouseUp = () => setIsDraggingBox(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingBox || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const deltaX = x - startPositionRef.current.x;
    const deltaY = y - startPositionRef.current.y;
    const size = cropBox.size;
    const { drawX, drawY, drawWidth, drawHeight } = imageInfoRef.current;
    const newX = Math.min(Math.max(drawX, cropBox.x + deltaX), drawX + drawWidth - size);
    const newY = Math.min(Math.max(drawY, cropBox.y + deltaY), drawY + drawHeight - size);
    setCropBox({ ...cropBox, x: newX, y: newY });
    startPositionRef.current = { x, y };
  };

  const handleMouseLeave = () => setIsDraggingBox(false);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const delta = e.deltaY < 0 ? -10 : 10;
    const newSize = cropBox.size + delta;
    const { drawX, drawY, drawWidth, drawHeight } = imageInfoRef.current;
    const maxSize = Math.min(drawWidth, drawHeight);
    const clampedSize = Math.min(maxSize, Math.max(MIN_CROP_SIZE, newSize));
    const relativeX = (mouseX - cropBox.x) / cropBox.size;
    const relativeY = (mouseY - cropBox.y) / cropBox.size;
    let newX = mouseX - relativeX * clampedSize;
    let newY = mouseY - relativeY * clampedSize;
    newX = Math.min(drawX + drawWidth - clampedSize, Math.max(drawX, newX));
    newY = Math.min(drawY + drawHeight - clampedSize, Math.max(drawY, newY));
    setCropBox({ x: newX, y: newY, size: clampedSize });
  };

  const handleUploadButtonClick = async () => {
    if (!previewRef.current) return;

    previewRef.current.toBlob(async (blob) => {
      if (!blob) return;
      const arrayBuffer = await blob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      ipc.popup.submit(id, uint8Array.buffer);
      ipc.popup.close(id);
    }, 'image/webp');
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const blob = new Blob([imageUint8Array as unknown as ArrayBuffer]);
    const imageUrl = URL.createObjectURL(blob);
    imageRef.current.src = imageUrl;

    imageRef.current.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scale = Math.min(canvas.width / imageRef.current.width, canvas.height / imageRef.current.height);
      const drawWidth = imageRef.current.width * scale;
      const drawHeight = imageRef.current.height * scale;
      const drawX = (canvas.width - drawWidth) / 2;
      const drawY = (canvas.height - drawHeight) / 2;
      imageInfoRef.current = { drawX, drawY, drawWidth, drawHeight };
      const borderSize = 20;
      const maxCropSize = Math.max(borderSize, Math.min(drawWidth, drawHeight) - borderSize);
      const cropX = drawX + (drawWidth - maxCropSize) / 2;
      const cropY = drawY + (drawHeight - maxCropSize) / 2;
      setCropBox({ x: cropX, y: cropY, size: maxCropSize });
    };
  }, [imageUint8Array]);

  useEffect(() => {
    draw();
  }, [cropBox, draw]);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="popup-content row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            style={{ border: '1px solid #000' }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onWheel={handleWheel}
          />
          <div className="col">
            <div
              className="input-box col"
              style={{
                width: '150px',
                height: '150px',
                boxShadow: '0 1px 1px #00000080',
                padding: '5px',
                border: '1px solid #888',
                borderRadius: '12px',
              }}
            >
              <canvas
                ref={previewRef}
                style={{
                  width: '100%',
                  height: '100%',
                  border: '1px solid #888',
                  borderRadius: '8px',
                }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className="button" onClick={handleUploadButtonClick}>
          {t('upload')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

ImageCropperPopup.displayName = 'ImageCropperPopup';

export default ImageCropperPopup;
