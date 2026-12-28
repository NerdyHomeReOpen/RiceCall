import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import Logger from '@/utils/logger';
import type { RGB } from '@/utils/color';
import { getDominantColor, getVisibleColor, getContrastColor, getPaletteColor, toRGBString } from '@/utils/color';

import { openAlertDialog, openImageCropper } from '@/actions';

import { useContextMenu } from '@/providers/ContextMenu';

// Preset theme tiles: handleThemeSelect reads --header-image / --main-color / --secondary-color back with getComputedStyle.
const PRESET_THEMES = [
  "bg-black bg-[url('/skin/57KJ57SF5Zue5oa2_preview.jpg')] [--header-image:url('/skin/57KJ57SF5Zue5oa2.jpg')] [--main-color:#f6e6d7] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/57SU55yf56ul5bm0_preview.jpg')] [--header-image:url('/skin/57SU55yf56ul5bm0.jpg')] [--main-color:#1b71ac] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/5Y+v5oSb6LKT5ZKq_preview.jpg')] [--header-image:url('/skin/5Y+v5oSb6LKT5ZKq.jpg')] [--main-color:#efd1ab] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/6YKj5LiA5bm0_preview.jpg')] [--header-image:url('/skin/6YKj5LiA5bm0.jpg')] [--main-color:#d4be99] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_greenmood_preview.jpg')] [--header-image:url('/skin/img_greenmood.jpg')] [--main-color:#89c68b] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_sunflower_preview.jpg')] [--header-image:url('/skin/img_sunflower.jpg')] [--main-color:#edd569] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_sunset_preview.jpg')] [--header-image:url('/skin/img_sunset.jpg')] [--main-color:#7464ad] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_colddrink_preview.jpg')] [--header-image:url('/skin/img_colddrink.jpg')] [--main-color:#e3908f] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_pebble_preview.jpg')] [--header-image:url('/skin/img_pebble.jpg')] [--main-color:#a4cfd5] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_love_preview.jpg')] [--header-image:url('/skin/img_love.jpg')] [--main-color:#aa7a52] [--secondary-color:#000]",
  "bg-black bg-[url('/skin/img_hamburger_preview.jpg')] [--header-image:url('/skin/img_hamburger.jpg')] [--main-color:#591234] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_coastline_preview.jpg')] [--header-image:url('/skin/img_coastline.jpg')] [--main-color:#313131] [--secondary-color:#fff]",
  'bg-black bg-[linear-gradient(to_bottom,#0073c6,#0073c6)] [--header-image:linear-gradient(to_bottom,#0073c6,#0073c6)] [--main-color:#0073c6] [--secondary-color:#fff]',
  "bg-black bg-[url('/skin/img_darkblue_preview.png')] [--header-image:url('/skin/img_darkblue.png')] [--main-color:#6d95da] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_green_preview.png')] [--header-image:url('/skin/img_green.png')] [--main-color:#91b719] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_naturals_preview.png')] [--header-image:url('/skin/img_naturals.png')] [--main-color:#d7aa35] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_paleyellow_preview.png')] [--header-image:url('/skin/img_paleyellow.png')] [--main-color:#f3c89a] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_red_preview.png')] [--header-image:url('/skin/img_red.png')] [--main-color:#d74a33] [--secondary-color:#fff]",
  "bg-black bg-[url('/skin/img_pink_preview.png')] [--header-image:url('/skin/img_pink.png')] [--main-color:#ae6b73] [--secondary-color:#fff]",
];

const TILE_CLASS = 'cursor-pointer bg-no-repeat bg-cover bg-origin-border border border-transparent hover:border-border-highlight';

interface CustomThemeItemProps {
  index: number;
  customTheme: Types.Theme;
  onThemeSelect: (event: React.MouseEvent<HTMLDivElement>) => void;
  onThemeRemove: (index: number) => void;
}

const CustomThemeItem: React.FC<CustomThemeItemProps> = React.memo(({ index, customTheme, onThemeSelect, onThemeRemove }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();

  const handleThemeSelect = (e: React.MouseEvent<HTMLDivElement>) => {
    onThemeSelect(e);
  };

  const handleRemoveButtonClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onThemeRemove(index);
  };

  const handleThemeContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', (() => [{ id: 'delete', label: t('delete'), onClick: () => onThemeRemove(index) }])());
  };

  return customTheme ? (
    <div
      className={`group relative h-[60px] bg-theme-slot ${TILE_CLASS}`}
      style={
        {
          'backgroundColor': customTheme.mainColor,
          'backgroundImage': customTheme.headerImage,
          '--main-color': customTheme.mainColor,
          '--secondary-color': customTheme.secondaryColor,
          '--header-image': customTheme.headerImage,
        } as React.CSSProperties
      }
      onClick={handleThemeSelect}
      onContextMenu={handleThemeContextMenu}
    >
      {customTheme.mainColor && (
        <div
          className="invisible absolute top-px right-px w-[13px] h-[13px] bg-[url('/icon_del_skin.png')] bg-position-[0_0] group-hover:visible hover:bg-position-[-13px_0] active:bg-position-[-26px_0]"
          onClick={handleRemoveButtonClick}
        />
      )}
    </div>
  ) : null;
});

CustomThemeItem.displayName = 'CustomThemeItem';

type ChangeThemePopupProps = Types.PopupProps<'changeTheme'>;

const ChangeThemePopup: React.FC<ChangeThemePopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const isSelectingColorRef = useRef<boolean>(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const colorSelectorRef = useRef<HTMLDivElement>(null);
  const [isColorPickerVisible, setIsColorPickerVisible] = useState<boolean>(false);
  const [pickedColor, setPickedColor] = useState<RGB>({ r: 0, g: 0, b: 0 });
  const [customThemes, setCustomThemes] = useState<Types.Theme[]>(Array.from({ length: 7 }));

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  const handleThemeSelect = (event: React.MouseEvent<HTMLDivElement>) => {
    const clickedElement = event.currentTarget;
    const computedStyle = window.getComputedStyle(clickedElement as Element);
    const headerImage = computedStyle.getPropertyValue('--header-image');
    const mainColor = computedStyle.getPropertyValue('--main-color');
    const secondaryColor = computedStyle.getPropertyValue('--secondary-color');
    ipc.customThemes.current.set({ headerImage, mainColor, secondaryColor });
  };

  const handleThemeRemove = (index: number) => {
    ipc.customThemes.delete(index);
  };

  const handleColorSelect = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!colorSelectorRef.current || !isSelectingColorRef.current) return;
    const rect = colorSelectorRef.current.getBoundingClientRect();

    getPaletteColor(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height)
      .then(setPickedColor)
      .catch((e: unknown) => new Logger('COLOR_SELECTOR').error(`Error loading the colour palette image: ${e instanceof Error ? e.message : String(e)}`));
  };

  const handleColorSaveButtonClick = () => {
    const headerImage = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 20;
      canvas.height = 20;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = `rgb(${pickedColor.r} ${pickedColor.g} ${pickedColor.b})`;
      ctx.fillRect(0, 0, 20, 20);
      return canvas.toDataURL('webp', 1);
    };

    const visibleColor = getVisibleColor(pickedColor);
    const contrastColor = getContrastColor(pickedColor);

    const newTheme: Types.Theme = {
      headerImage: `url(${headerImage()})`,
      mainColor: toRGBString(visibleColor),
      secondaryColor: toRGBString(contrastColor),
    };

    ipc.customThemes.current.set(newTheme);
    ipc.customThemes.add(newTheme);
    setIsColorPickerVisible(false);
  };

  const handleColorCancelButtonClick = () => {
    setIsColorPickerVisible(false);
  };

  const handleColorSelectButtonClick = () => {
    setIsColorPickerVisible((prev) => !prev);
  };

  const handleUploadImageButtonClick = () => {
    imageInputRef.current?.click();
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const image = e.target.files?.[0];
    if (!image) return;
    e.target.value = '';

    image.arrayBuffer().then((arrayBuffer) => {
      openImageCropper(new Uint8Array(arrayBuffer), async (imageUint8Array) => {
        const dominantColor = await getDominantColor(imageUint8Array).catch((e: unknown) => {
          const errorMessage = e instanceof Error ? e.message : String(e);
          new Logger('CHANGE_THEME').error(`Error reading the colours of the image: ${errorMessage}`);
          return null;
        });

        // Only a picture that can become the theme is saved, so no file is left without a theme.
        if (!dominantColor) return openAlertDialog(t('cannot-read-image'), () => {});

        const imageUrl = await ipc.customThemes.saveImage(imageUint8Array).catch((e: unknown) => {
          const errorMessage = e instanceof Error ? e.message : String(e);
          new Logger('CHANGE_THEME').error(`Error saving image: ${errorMessage}`);
          return null;
        });

        if (!imageUrl) return openAlertDialog(t('message:upload-image-failed'), () => {});
        const visibleColor = getVisibleColor(dominantColor);
        const contrastColor = getContrastColor(dominantColor);

        const newTheme: Types.Theme = {
          headerImage: `url(${imageUrl})`,
          mainColor: toRGBString(visibleColor),
          secondaryColor: toRGBString(contrastColor),
        };

        ipc.customThemes.current.set(newTheme);
        ipc.customThemes.add(newTheme);
      });
    });
  };

  useEffect(() => {
    const changeCustomTheme = (customThemes: Types.Theme[]) => {
      new Logger('CUSTOM_THEMES').info(`Custom themes updated (${customThemes.filter(Boolean).length} items)`);
      setCustomThemes(customThemes);
    };

    changeCustomTheme(ipc.customThemes.get());
    const unsubscribe = ipc.customThemes.onUpdate(changeCustomTheme);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.target === colorSelectorRef.current) {
        isSelectingColorRef.current = true;
      }
    };

    const onPointerUp = () => {
      isSelectingColorRef.current = false;
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointerup', onPointerUp);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <div className="relative flex flex-1 flex-col min-h-0 p-px -m-px [border-image:url('/skinview_bg.png')_50_3_3_fill/50px_3px_3px]">
      <header className="flex shrink-0 items-center justify-between h-[40px] pr-[8px] pl-[5px] text-title-color [-webkit-app-region:drag]" data-draggable>
        <div className="flex items-center min-w-0 before:shrink-0 before:w-[20px] before:h-[20px] before:content-[''] before:bg-[url('/icon_skin.png')] before:bg-no-repeat before:bg-center">
          <div className="px-[3px] overflow-hidden text-ellipsis text-[15px] whitespace-nowrap">{t('change-theme')}</div>
        </div>
        <div
          className="shrink-0 w-[20px] h-[20px] cursor-pointer bg-[url('/Button_Close.png')] bg-no-repeat bg-position-[0_0] bg-cover hover:bg-position-[-20px_0] active:bg-position-[-40px_0] [-webkit-app-region:no-drag]"
          onClick={handleCloseButtonClick}
        />
      </header>
      <div className="flex flex-col gap-px pt-[5px] pl-[5px]">
        <div className="flex gap-px">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`group w-[121px] h-[121px] ${TILE_CLASS} ${PRESET_THEMES[i]}`} onClick={handleThemeSelect}>
              <div className="invisible flex items-center justify-center w-full h-full text-text-inverse bg-[url('/skin_name_bg.png')] group-hover:visible">
                {i === 0 && t('pink-memory')}
                {i === 1 && t('pure-childhood')}
                {i === 2 && t('cute-cat')}
                {i === 3 && t('that-year')}
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(8,60px)] gap-px">
          {Array.from({ length: 15 }, (_, i) => (
            <div key={i + 4} className={`h-[60px] ${TILE_CLASS} ${PRESET_THEMES[i + 4]}`} onClick={handleThemeSelect} />
          ))}
          <div className={`h-[60px] bg-[url('/palette.png')] ${TILE_CLASS}`} onClick={handleColorSelectButtonClick} />
          {customThemes.slice(0, 7).map((customTheme, i) => (
            <CustomThemeItem key={`custom-${i}`} index={i} customTheme={customTheme} onThemeSelect={handleThemeSelect} onThemeRemove={handleThemeRemove} />
          ))}
          <div className="h-[60px] cursor-pointer bg-[url('/user_defined.png')] bg-position-[0_0] hover:bg-position-[-60px_0] active:bg-position-[-120px_0]" onClick={handleUploadImageButtonClick} />
          <input type="file" ref={imageInputRef} className="hidden" accept="image/png, image/jpg, image/jpeg, image/webp" onChange={handleImageChange} />
        </div>
      </div>
      {isColorPickerVisible && (
        <div className="absolute top-[105px] left-[109px] w-[280px] h-[145px] p-[4px] bg-palette-background border border-palette-border">
          <div ref={colorSelectorRef} className="w-[270px] h-[105px] cursor-crosshair bg-[url('/skin_palette.png')] bg-no-repeat" onMouseDown={handleColorSelect} onMouseMove={handleColorSelect} />
          <div className="flex gap-[5px] items-center mt-[4px]">
            <div className="w-[76px] h-[25px] mr-auto" style={{ backgroundColor: toRGBString(pickedColor) }} />
            <div
              className="w-[56px] h-[25px] cursor-pointer bg-[url('/palette_ok.png')] bg-no-repeat bg-center border border-palette-border hover:bg-palette-button-hover"
              onClick={handleColorSaveButtonClick}
            />
            <div
              className="w-[56px] h-[25px] cursor-pointer bg-[url('/palette_cancel.png')] bg-no-repeat bg-center border border-palette-border hover:bg-palette-button-hover"
              onClick={handleColorCancelButtonClick}
            />
          </div>
        </div>
      )}
    </div>
  );
});

ChangeThemePopup.displayName = 'ChangeThemePopup';

export default ChangeThemePopup;
