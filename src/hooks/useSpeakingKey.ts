import { useEffect, useState } from 'react';

import * as ipc from '@/main/ipc';

// The key to speak, as the settings have it. Asked for once, since the main process answers while the page waits.
export function useSpeakingKey(): string {
  const [speakingKey, setSpeakingKey] = useState<string>('');

  useEffect(() => {
    setSpeakingKey(ipc.systemSettings.defaultSpeakingKey.get());
    const unsubscribe = ipc.systemSettings.defaultSpeakingKey.onUpdate(setSpeakingKey);
    return () => unsubscribe();
  }, []);

  return speakingKey;
}
