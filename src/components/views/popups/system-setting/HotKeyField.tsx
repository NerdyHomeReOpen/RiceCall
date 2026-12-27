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
  label?: string;
  hint?: string;
  className?: string;
  systemSettings: Types.SystemSettings;
  onSystemSettingsChange: (update: Partial<Types.SystemSettings>) => void;
}

const HotKeyField: React.FC<HotKeyFieldProps> = React.memo(({ name, setting, label, hint, className = 'w-full', systemSettings, onSystemSettingsChange }) => {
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
  const error = conflicts.length > 0 ? t('set-hotkey-error', { '0': conflicts.join(',') }) : '';

  return (
    <div className="flex shrink-0 flex-col">
      {label && (
        <div className="setting-label gap-[10px] justify-between">
          <div>{label}</div>
          <div className="error-text">{error}</div>
        </div>
      )}
      <input name={name} type="text" value={isRecording ? `> ${value} <` : value} className={`field ${className}`} onClick={handleClick} onBlur={handleBlur} readOnly />
      {hint && <div className={`setting-label ${error && 'error-text'}`}>{error || hint}</div>}
    </div>
  );
});

HotKeyField.displayName = 'HotKeyField';

export default HotKeyField;
