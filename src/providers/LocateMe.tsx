import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { store } from '@/store';

type LocatedItem = { itemId: string; channelIdsToOpen: (string | null)[] };

interface LocateMeContextType {
  pendingItem: LocatedItem | null;
  locate: (item: LocatedItem) => void;
  locateMe: () => void;
}

const LocateMeContext = createContext<LocateMeContextType | null>(null);

export const useLocateMeContext = (): LocateMeContextType => {
  const context = useContext(LocateMeContext);

  if (!context) {
    throw new Error('useLocateMeContext must be used within an LocateMeProvider');
  }

  return context;
};

const LocateMeProvider = ({ children }: { children: React.ReactNode }): React.JSX.Element => {
  const [pendingItem, setPendingItem] = useState<LocatedItem | null>(null);

  // The list of all channels goes to the user whenever it appears, unless it appears for somebody else.
  const locateMe = useCallback(() => {
    const { user, currentChannel } = store.getState();
    const me = { itemId: `user-${user.data.userId}`, channelIdsToOpen: [currentChannel.data.channelId, currentChannel.data.categoryId] };
    setPendingItem((pending) => pending ?? me);
  }, []);

  useEffect(() => {
    if (!pendingItem) return;

    const timer = setTimeout(() => {
      document.getElementById(pendingItem.itemId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPendingItem(null);
    }, 100);

    return () => clearTimeout(timer);
  }, [pendingItem]);

  const contextValue = useMemo(() => ({ pendingItem, locate: setPendingItem, locateMe }), [pendingItem, locateMe]);
  return <LocateMeContext.Provider value={contextValue}>{children}</LocateMeContext.Provider>;
};

LocateMeProvider.displayName = 'LocateMeProvider';

export default LocateMeProvider;
