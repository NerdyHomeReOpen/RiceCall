import type { ReactNode } from 'react';
import React, { useContext, createContext, useRef, useEffect, useCallback, useState, useMemo } from 'react';

import * as ipc from '@/main/ipc';

import Logger from '@/utils/logger';

import { useWebRTC } from './WebRTC';

type ActionScannerContextType = {
  isIdling: boolean;
  isManualIdling: boolean;
  setIsManualIdling: (value: boolean) => void;
};

// As buildKey and the settings write them.
const MODIFIER_NAMES: Record<string, string | undefined> = { Control: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Meta: 'Cmd' };

const ActionScannerContext = createContext<ActionScannerContextType | null>(null);

export const useActionScanner = (): ActionScannerContextType => {
  const context = useContext(ActionScannerContext);
  if (!context) throw new Error('useActionScanner must be used within a ActionScannerProvider');
  return context;
};

interface ActionScannerProviderProps {
  children: ReactNode;
}

const ActionScannerProvider = ({ children }: ActionScannerProviderProps): React.JSX.Element => {
  const { pressSpeakKey, releaseSpeakKey, addSpeakerVolume, subtractSpeakerVolume, toggleSpeakerMuted, toggleMicMuted } = useWebRTC();
  const isCheckingIdleRef = useRef<boolean>(false);
  const idleMinutes = useRef<number>(0);
  const speakingKeyRef = useRef<string>('v');
  const speakingCodeRef = useRef<string>('');
  const openMainWindowKeyRef = useRef<string>('F1');
  const increaseVolumeKeyRef = useRef<string>('Ctrl+m');
  const decreaseVolumeKeyRef = useRef<string>('Shift+m');
  const toggleSpeakerKeyRef = useRef<string>('Alt+m');
  const toggleMicrophoneKeyRef = useRef<string>('Alt+v');
  const lastActiveRef = useRef<number>(Date.now());
  const isSpeakingRef = useRef<boolean>(false);
  const isManualIdlingRef = useRef<boolean>(false);
  const [isIdling, setIsIdling] = useState<boolean>(false);

  const buildKey = (e: KeyboardEvent) => {
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Cmd');
    let key = e.key;
    if (key === ' ') key = 'Space';
    if (/^f\d+$/i.test(key)) key = key.toUpperCase();
    if (key === 'Meta') key = 'Cmd';
    parts.push(key.length === 1 ? key.toLowerCase() : key);
    return parts.join('+');
  };

  const startSpeak = useCallback(() => {
    if (isSpeakingRef.current) return;
    isSpeakingRef.current = true;
    pressSpeakKey();
  }, [pressSpeakKey]);

  const stopSpeak = useCallback(() => {
    if (!isSpeakingRef.current) return;
    isSpeakingRef.current = false;
    releaseSpeakKey();
  }, [releaseSpeakKey]);

  const toggleMainWindows = useCallback(() => {
    // TODO(backlog#5): key detection in background
  }, []);

  const toggleUpVolume = useCallback(() => {
    addSpeakerVolume();
  }, [addSpeakerVolume]);

  const toggleDownVolume = useCallback(() => {
    subtractSpeakerVolume();
  }, [subtractSpeakerVolume]);

  const toggleSpeakerMute = useCallback(() => {
    toggleSpeakerMuted();
  }, [toggleSpeakerMuted]);

  const toggleMicMute = useCallback(() => {
    toggleMicMuted();
  }, [toggleMicMuted]);

  const setIsManualIdling = useCallback((value: boolean) => {
    isManualIdlingRef.current = value;

    requestAnimationFrame(() => {
      setIsIdling(value);
    });
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();

      if (isCheckingIdleRef.current && now - lastActiveRef.current >= idleMinutes.current * 60_000) {
        setIsIdling(true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let isTicking = false;

    const updateActivity = () => {
      if (!isTicking) {
        isTicking = true;

        requestAnimationFrame(() => {
          lastActiveRef.current = Date.now();
          if (isIdling && !isManualIdlingRef.current) setIsIdling(false);
          isTicking = false;
        });
      }
    };

    const events: Array<[keyof WindowEventMap, AddEventListenerOptions?]> = [
      ['mousemove', { passive: true }],
      ['scroll', { passive: true }],
    ];

    events.forEach(([e, opt]) => window.addEventListener(e, updateActivity, opt));
    return () => events.forEach(([e, opt]) => window.removeEventListener(e, updateActivity, opt));
  }, [isIdling]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (new Set(['Shift', 'Control', 'Alt', 'Meta']).has(e.key)) return;
      if (e.repeat) return;
      const mk = buildKey(e);

      switch (mk) {
        case speakingKeyRef.current:
          speakingCodeRef.current = e.code;
          startSpeak();
          break;
        case openMainWindowKeyRef.current:
          toggleMainWindows();
          break;
        case increaseVolumeKeyRef.current:
          toggleUpVolume();
          break;
        case decreaseVolumeKeyRef.current:
          toggleDownVolume();
          break;
        case toggleSpeakerKeyRef.current:
          toggleSpeakerMute();
          break;
        case toggleMicrophoneKeyRef.current:
          toggleMicMute();
          break;
      }
    };

    // Any part of a combination ends it. The code of a key stays the same when another one is held with it, its name does not.
    const onKeyUp = (e: KeyboardEvent) => {
      const modifier = MODIFIER_NAMES[e.key];
      const isPartOfCombination = !!modifier && speakingKeyRef.current.split('+').includes(modifier);

      // macOS does not report the release of another key while Command is held.
      if (e.code === speakingCodeRef.current || isPartOfCombination || e.key === 'Meta') stopSpeak();
    };

    // TODO(backlog#6): Use system event instead of window event
    const onBlur = () => stopSpeak();

    const onVisibility = () => {
      if (document.hidden) stopSpeak();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [startSpeak, stopSpeak, toggleMainWindows, toggleUpVolume, toggleDownVolume, toggleSpeakerMute, toggleMicMute]);

  useEffect(() => {
    const changeIsStatusAutoIdleEnabled = (isEnabled: boolean) => {
      new Logger('ACTION_SCANNER').info(`Status auto idle updated: ${isEnabled}`);
      isCheckingIdleRef.current = isEnabled;
      lastActiveRef.current = Date.now();
    };

    changeIsStatusAutoIdleEnabled(ipc.systemSettings.isStatusAutoIdleEnabled.get());
    const unsubscribe = ipc.systemSettings.isStatusAutoIdleEnabled.onUpdate(changeIsStatusAutoIdleEnabled);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeStatusAutoIdleMinutes = (value: number) => {
      new Logger('ACTION_SCANNER').info(`Status auto idle minutes updated: ${value}`);
      idleMinutes.current = value;
    };

    changeStatusAutoIdleMinutes(ipc.systemSettings.statusAutoIdleMinutes.get());
    const unsubscribe = ipc.systemSettings.statusAutoIdleMinutes.onUpdate(changeStatusAutoIdleMinutes);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeDefaultSpeakingKey = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Default speaking key updated: ${key}`);
      speakingKeyRef.current = key;
    };

    changeDefaultSpeakingKey(ipc.systemSettings.defaultSpeakingKey.get());
    const unsubscribe = ipc.systemSettings.defaultSpeakingKey.onUpdate(changeDefaultSpeakingKey);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeHotKeyOpenMainWindow = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Hot key open main window updated: ${key}`);
      openMainWindowKeyRef.current = key;
    };

    changeHotKeyOpenMainWindow(ipc.systemSettings.hotKeyOpenMainWindow.get());
    const unsubscribe = ipc.systemSettings.hotKeyOpenMainWindow.onUpdate(changeHotKeyOpenMainWindow);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeHotKeyIncreaseVolume = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Hot key increase volume updated: ${key}`);
      increaseVolumeKeyRef.current = key;
    };

    changeHotKeyIncreaseVolume(ipc.systemSettings.hotKeyIncreaseVolume.get());
    const unsubscribe = ipc.systemSettings.hotKeyIncreaseVolume.onUpdate(changeHotKeyIncreaseVolume);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeHotKeyDecreaseVolume = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Hot key decrease volume updated: ${key}`);
      decreaseVolumeKeyRef.current = key;
    };

    changeHotKeyDecreaseVolume(ipc.systemSettings.hotKeyDecreaseVolume.get());
    const unsubscribe = ipc.systemSettings.hotKeyDecreaseVolume.onUpdate(changeHotKeyDecreaseVolume);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeHotKeyToggleSpeaker = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Hot key toggle speaker updated: ${key}`);
      toggleSpeakerKeyRef.current = key;
    };

    changeHotKeyToggleSpeaker(ipc.systemSettings.hotKeyToggleSpeaker.get());
    const unsubscribe = ipc.systemSettings.hotKeyToggleSpeaker.onUpdate(changeHotKeyToggleSpeaker);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const changeHotKeyToggleMicrophone = (key: string) => {
      new Logger('ACTION_SCANNER').info(`Hot key toggle microphone updated: ${key}`);
      toggleMicrophoneKeyRef.current = key;
    };

    changeHotKeyToggleMicrophone(ipc.systemSettings.hotKeyToggleMicrophone.get());
    const unsubscribe = ipc.systemSettings.hotKeyToggleMicrophone.onUpdate(changeHotKeyToggleMicrophone);
    return () => unsubscribe();
  }, []);

  const contextValue = useMemo(() => ({ isIdling, isManualIdling: isManualIdlingRef.current, setIsManualIdling }), [isIdling, setIsManualIdling]);
  return <ActionScannerContext.Provider value={contextValue}>{children}</ActionScannerContext.Provider>;
};

ActionScannerProvider.displayName = 'ActionScannerProvider';

export default ActionScannerProvider;
