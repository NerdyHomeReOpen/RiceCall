import { useEffect, useRef } from 'react';

import * as Store from '@/store';

// Writes into the messages of the channel, as Main Service does for its own, that a device was pulled out. A headset can be both the microphone and the speakers.
export function useMissingDeviceNotice(...names: (string | null)[]): void {
  const toldRef = useRef<string[]>([]);
  const missing = [...new Set(names.filter((name) => name !== null))].join('\n');

  useEffect(() => {
    const missingNames = missing ? missing.split('\n') : [];
    const newNames = missingNames.filter((name) => !toldRef.current.includes(name));
    toldRef.current = missingNames;
    if (!Store.store.getState().currentChannel.data.channelId || !newNames.length) return;

    Store.store.dispatch(
      Store.addChannelMessages(newNames.map((name) => ({ type: 'info', content: 'message:audio-device-unavailable', parameter: { 0: name }, contentMetadata: {}, sentAt: Date.now() }))),
    );
  }, [missing]);
}
