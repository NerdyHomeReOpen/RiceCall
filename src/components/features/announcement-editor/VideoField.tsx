import React from 'react';
import { useTranslation } from 'react-i18next';

import { isVideoFormValid, limitVideoForm } from '@/utils/announcement-video';
import type { VideoForm } from '@/utils/announcement-video';

interface VideoFieldProps {
  form: VideoForm;
  onFormChange: (form: VideoForm) => void;
}

const VideoField: React.FC<VideoFieldProps> = React.memo(({ form, onFormChange }) => {
  const { t } = useTranslation();
  const isInvalid = !isVideoFormValid(form);

  const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFormChange({ ...form, link: e.target.value });
  };

  const handleWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFormChange({ ...form, width: e.target.value.replace(/\D/g, '') });
  };

  const handleHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFormChange({ ...form, height: e.target.value.replace(/\D/g, '') });
  };

  // Only when the user leaves the field, since a number is too small until all of its digits are there.
  const handleSizeBlur = () => {
    const limited = limitVideoForm(form);
    if (limited.width !== form.width || limited.height !== form.height) onFormChange(limited);
  };

  const handleAutoSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFormChange({ ...form, isAutoSize: e.target.checked });
  };

  return (
    <div className="flex shrink-0 flex-col mt-[5px] border border-popup-box-border">
      <div className="flex shrink-0 gap-[8px] items-center h-[36px] px-[9px] bg-popup-box-title border-b border-b-popup-box-border">
        <div className="shrink-0 w-[16px] h-[16px] bg-[url('/play_swf.png')] bg-no-repeat" />
        <div className="truncate">{t('video-link')}</div>
      </div>
      <div className="flex flex-col pt-[6px] px-[10px]">
        <input
          name="video-link"
          type="text"
          className="field w-full h-[23px]"
          value={form.link}
          placeholder={t('video-link-placeholder')}
          aria-invalid={isInvalid}
          spellCheck={false}
          onChange={handleLinkChange}
        />
        {isInvalid && <div className="pt-[3px] px-[3px] leading-[1.25] text-text-field-error">{t('video-link-invalid')}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-y-[3px] py-[5px] pr-[10px] pl-[9px]">
        <div className="setting-label">{t('video-width')}:</div>
        <input
          name="video-width"
          type="text"
          inputMode="numeric"
          className="field w-[64px] h-[23px] mr-[5px]"
          value={form.width}
          disabled={form.isAutoSize}
          onChange={handleWidthChange}
          onBlur={handleSizeBlur}
        />
        <div className="setting-label">{t('video-height')}:</div>
        <input
          name="video-height"
          type="text"
          inputMode="numeric"
          className="field w-[64px] h-[23px] mr-[5px]"
          value={form.height}
          disabled={form.isAutoSize}
          onChange={handleHeightChange}
          onBlur={handleSizeBlur}
        />
        <div className="setting-row ml-auto">
          <input name="video-auto-size" type="checkbox" checked={form.isAutoSize} onChange={handleAutoSizeChange} />
          <div>{t('video-auto-size')}</div>
        </div>
      </div>
    </div>
  );
});

VideoField.displayName = 'VideoField';

export default VideoField;
