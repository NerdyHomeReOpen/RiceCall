import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { store } from '@/store';

// A row of the list of channels, and the channels that have to be open to see it.
type LocatedItem = { itemId: string; channelIds: (string | null)[] };

interface LocateMeContextType {
  // Only until the list has scrolled to it.
  located: LocatedItem | null;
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
  const [located, setLocated] = useState<LocatedItem | null>(null);

  // The list of all channels goes to the user whenever it appears, unless it appears for somebody else.
  const locateMe = useCallback(() => {
    const { user, currentChannel } = store.getState();
    const me = { itemId: `user-${user.data.userId}`, channelIds: [currentChannel.data.channelId, currentChannel.data.categoryId] };
    setLocated((pending) => pending ?? me);
  }, []);

  useEffect(() => {
    if (!located) return;

    const timer = setTimeout(() => {
      document.getElementById(located.itemId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setLocated(null);
    }, 100);

    return () => clearTimeout(timer);
  }, [located]);

  const contextValue = useMemo(() => ({ located, locate: setLocated, locateMe }), [located, locateMe]);
  return <LocateMeContext.Provider value={contextValue}>{children}</LocateMeContext.Provider>;
};

LocateMeProvider.displayName = 'LocateMeProvider';

export default LocateMeProvider;
