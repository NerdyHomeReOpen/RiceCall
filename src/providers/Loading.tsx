import type { ReactNode } from 'react';
import React, { useContext, createContext, useEffect, useRef, useState, useMemo, useCallback } from 'react';

import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { store } from '@/store';

import LoadingOverlay from '@/components/features/loading-overlay';

import { type ServerEntryTracker, startServerEntryTracker } from '@/utils/server-entry';
import { showFailure } from '@/utils/show-failure';

interface LoadingContextType {
  getIsLoading: () => boolean;
  loadServer: (serverId: Types.Server['serverId'], displayId: string) => void;
  stopLoading: (serverId: Types.Server['serverId'], failure?: ApiFailure) => void;
}

const LoadingContext = createContext<LoadingContextType | null>(null);

export const useLoading = (): LoadingContextType => {
  const context = useContext(LoadingContext);

  if (!context) {
    throw new Error('useLoading must be used within a LoadingProvider');
  }

  return context;
};

interface LoadingProviderProps {
  children: ReactNode;
}

const LoadingProvider = ({ children }: LoadingProviderProps): React.JSX.Element => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingServerId, setLoadingServerId] = useState<string>('');
  const trackerRef = useRef<ServerEntryTracker | null>(null);

  const getIsLoading = useCallback(() => {
    return isLoading;
  }, [isLoading]);

  const loadServer = useCallback((serverId: string, displayId: string) => {
    setIsLoading(true);
    setLoadingServerId(displayId);
    trackerRef.current?.enter(serverId);
  }, []);

  const stopLoading = useCallback((serverId: string, failure?: ApiFailure) => {
    trackerRef.current?.end(serverId, failure);
  }, []);

  const handleCloseLoading = () => {
    setIsLoading(false);
    trackerRef.current?.close();
  };

  useEffect(() => {
    const tracker = startServerEntryTracker({
      connect: (serverId) => ipc.socket.send('connectServer', { serverId }),
      getCurrentServerId: () => store.getState().currentServer.data.serverId,
      onUserUpdate: (callback) => ipc.socket.on('userUpdate', callback),
      onOpenPopup: (callback) => ipc.socket.on('openPopup', callback),
      onFailure: ipc.socket.onFailure,
      onEnd: (failure) => {
        setIsLoading(false);
        if (failure) showFailure(failure);
      },
    });

    trackerRef.current = tracker;
    return () => tracker.stop();
  }, []);

  const contextValue = useMemo(() => ({ getIsLoading, loadServer, stopLoading }), [getIsLoading, loadServer, stopLoading]);

  return (
    <LoadingContext.Provider value={contextValue}>
      {isLoading && <LoadingOverlay loadingServerId={loadingServerId} onClose={handleCloseLoading} />}
      {children}
    </LoadingContext.Provider>
  );
};

LoadingProvider.displayName = 'LoadingProvider';

export default LoadingProvider;
