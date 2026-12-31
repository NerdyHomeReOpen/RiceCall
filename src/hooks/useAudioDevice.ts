import { useEffect, useRef, useState } from 'react';

import * as ipc from '@/main/ipc';

import { logFailure } from './web-rtc/log-failure';

type AudioDevice = {
  // '' is the one of the system.
  deviceId: string;
  // What the chosen one is called while it is not plugged in.
  missingName: string | null;
};

// The microphone or the speakers that the user has chosen, or those of the system while the chosen ones are not plugged in. The choice itself stays.
export function useAudioDevice(kind: 'audioinput' | 'audiooutput'): AudioDevice {
  const setting = kind === 'audioinput' ? ipc.systemSettings.inputAudioDevice : ipc.systemSettings.outputAudioDevice;
  const [chosenId, setChosenId] = useState<string>(() => setting.get());
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const namesRef = useRef<Record<string, string>>({});

  // Before the user allows the microphone, a browser tells of devices without their IDs.
  const known = devices.filter((device) => device.kind === kind && device.deviceId);

  const isMissing = !!chosenId && known.length > 0 && !known.some((device) => device.deviceId === chosenId);

  useEffect(() => {
    setChosenId(setting.get());
    const unsubscribe = setting.onUpdate(setChosenId);
    return () => unsubscribe();
  }, [setting]);

  useEffect(() => {
    const { mediaDevices } = navigator;
    if (!mediaDevices?.enumerateDevices) return;

    const readDevices = () => {
      mediaDevices
        .enumerateDevices()
        .then((present) => {
          for (const { deviceId, label } of present) if (label) namesRef.current[deviceId] = label;
          setDevices(present);
        })
        .catch(logFailure('Read audio devices'));
    };

    readDevices();
    mediaDevices.addEventListener('devicechange', readDevices);
    return () => mediaDevices.removeEventListener('devicechange', readDevices);
  }, []);

  return { deviceId: isMissing ? '' : chosenId, missingName: (isMissing && namesRef.current[chosenId]) || null };
}
