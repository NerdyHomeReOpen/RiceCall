import { useCallback, useRef } from 'react';

import * as ipc from '@/main/ipc';

type Submit = () => void | Promise<boolean>;

// A desktop window still takes clicks between the request to close it and its destruction, so only the first submit counts.
// A submit that resolves to false did not go through: the popup stays open and can be submitted again.
export const usePopupSubmit = (id: string): ((submit: Submit) => Promise<void>) => {
  const isSubmittedRef = useRef<boolean>(false);

  return useCallback(
    async (submit: Submit) => {
      if (isSubmittedRef.current) return;
      isSubmittedRef.current = true;
      let isSent = false;

      try {
        isSent = (await submit()) !== false;
      } finally {
        isSubmittedRef.current = isSent;
      }

      if (isSent) ipc.popup.close(id);
    },
    [id],
  );
};
