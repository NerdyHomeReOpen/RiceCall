import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

interface FileSettingPageProps {
  isVisible: boolean;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const FileSettingPage: React.FC<FileSettingPageProps> = React.memo(({ isVisible, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();

  const handleRecordFormatSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSystemSettingsChange({ recordFormat: e.target.value as Types.RecordFormat });
  };

  const handleRecordSavePathSelectButtonClick = () => {
    ipc.record.savePath.select().then((path) => {
      if (path) onSystemSettingsChange({ recordSavePath: path });
    });
  };

  return (
    <div className="setting-page gap-[15px] pt-[30px]!" style={isVisible ? {} : { display: 'none' }}>
      <div className="flex shrink-0 flex-col gap-[4px]">
        <div className="setting-label">{t('record-save-path')}</div>
        <div className="flex gap-[10px] w-[392px] h-[24px]">
          <input name="record-save-path" type="text" value={systemSettings.recordSavePath} className="field flex-1 min-w-0" readOnly />
          <button className="button" onClick={handleRecordSavePathSelectButtonClick}>
            {t('change-folder')}
          </button>
        </div>
      </div>
      <div className="disabled flex shrink-0 flex-col gap-[4px]">
        <div className="setting-label">{t('screenshot-save-path')}</div>
        <div className="flex gap-[10px] w-[392px] h-[24px]">
          <input name="screenshot-save-path" type="text" value="" className="field flex-1 min-w-0" disabled readOnly />
          <div className="button disabled">{t('change-folder')}</div>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-[4px]">
        <div className="setting-label">{t('record-format')}</div>
        <div className="select-box">
          <select name="record-format" value={systemSettings.recordFormat} onChange={handleRecordFormatSelect}>
            <option value="wav">{'WAV'}</option>
            <option value="mp3">{'MP3'}</option>
          </select>
        </div>
      </div>
    </div>
  );
});

FileSettingPage.displayName = 'FileSettingPage';

export default FileSettingPage;
