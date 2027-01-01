import { useCallback, useRef } from 'react';

import * as ipc from '@/main/ipc';

import { isAccepted } from '@/utils/action-result';

// A desktop window still takes clicks between the request to close it and its destruction, so only the first submit counts.
// A submit that resolves to false or to a failure did not go through: the popup stays open with what was typed and can be submitted again.
// Before `isReady`, while the window does not know yet what it is about, nothing is submitted.
export const usePopupSubmit = (id: string, isReady = true): ((submit: () => unknown) => Promise<void>) => {
  const isSubmittedRef = useRef<boolean>(false);

  return useCallback(
    async (submit: () => unknown) => {
      if (!isReady || isSubmittedRef.current) return;
      isSubmittedRef.current = true;
      let isDone = false;

      try {
        const result = await submit();
        isDone = result !== false && isAccepted(result);
      } finally {
        isSubmittedRef.current = isDone;
      }

      if (isDone) ipc.popup.close(id);
    },
    [id, isReady],
  );
};
