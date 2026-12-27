import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

const DEFAULT_HOT_KEYS = {
  defaultSpeakingKey: 'v',
  hotKeyOpenMainWindow: 'F1',
  hotKeyIncreaseVolume: 'PageUp',
  hotKeyDecreaseVolume: 'PageDown',
  hotKeyToggleSpeaker: 'Alt+m',
  hotKeyToggleMicrophone: 'Alt+v',
};

type HotKeySetting = keyof typeof DEFAULT_HOT_KEYS;

const HOT_KEY_SETTINGS = Object.keys(DEFAULT_HOT_KEYS) as HotKeySetting[];

interface HotKeyFieldProps {
  name: string;
  setting: HotKeySetting;
  className: string;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const HotKeyField: React.FC<HotKeyFieldProps> = React.memo(({ name, setting, className, systemSettings, onSystemSettingsChange }) => {
  const { t } = useTranslation();
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [conflicts, setConflicts] = useState<string[]>([]);

  const handleClick = () => {
    setIsRecording(true);
  };

  const handleBlur = () => {
    setConflicts([]);
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isRecording) return;

    const save = (value: string) => {
      onSystemSettingsChange({ [setting]: value });
      setConflicts([]);
      setIsRecording(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      e.preventDefault();

      if (e.key === 'Escape') {
        save(DEFAULT_HOT_KEYS[setting]);
        return;
      }

      if (e.key === 'Backspace') {
        save('');
        return;
      }

      if (new Set(['Shift', 'Control', 'Alt', 'Meta']).has(e.key)) return;
      const parts = [];
      if (e.ctrlKey) parts.push('Ctrl');
      if (e.shiftKey) parts.push('Shift');
      if (e.altKey) parts.push('Alt');
      let key = e.key;
      if (key === ' ') key = 'Space';
      if (/^f\d+$/i.test(key)) key = key.toUpperCase();
      parts.push(key.length === 1 ? key.toLowerCase() : key);
      const hotKey = parts.join('+');
      const usedBy = HOT_KEY_SETTINGS.filter((other) => other !== setting && systemSettings[other] === hotKey).map((other) => systemSettings[other]);

      if (usedBy.length > 0) setConflicts(usedBy);
      else save(hotKey);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRecording, setting, systemSettings, onSystemSettingsChange]);

  const value = systemSettings[setting];

  return (
    <>
      <input name={name} type="text" value={isRecording ? `> ${value} <` : value} className={className} onClick={handleClick} onBlur={handleBlur} readOnly />
      {conflicts.length > 0 && <div className="error">{t('set-hotkey-error', { '0': conflicts.join(',') })}</div>}
    </>
  );
});

HotKeyField.displayName = 'HotKeyField';

export default HotKeyField;
