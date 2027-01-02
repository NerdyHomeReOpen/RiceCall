import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { MODIFIER_KEYS, isGlobalHotKey, toHotKey } from '@/utils/hot-key';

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
  const [error, setError] = useState<string>('');

  const handleClick = () => {
    setIsRecording(true);
  };

  const handleBlur = () => {
    setError('');
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isRecording) return;

    const save = (hotKey: string) => {
      const isUsed = HOT_KEY_SETTINGS.some((other) => other !== setting && hotKey !== '' && systemSettings[other] === hotKey);
      if (isUsed) return setError(t('set-hotkey-error', { '0': hotKey }));
      const isModifierMissing = setting === 'hotKeyOpenMainWindow' && hotKey !== '' && !isGlobalHotKey(hotKey);
      if (isModifierMissing) return setError(t('hot-key-modifier-required'));
      setError('');
      onSystemSettingsChange({ [setting]: hotKey });
      setIsRecording(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      e.preventDefault();
      if (e.key === 'Escape') return save(DEFAULT_HOT_KEYS[setting]);
      if (e.key === 'Backspace') return save('');
      if (!MODIFIER_KEYS.has(e.key)) save(toHotKey(e));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRecording, setting, systemSettings, onSystemSettingsChange, t]);

  const value = systemSettings[setting];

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
