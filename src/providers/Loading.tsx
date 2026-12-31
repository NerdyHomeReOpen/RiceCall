import type { ReactNode } from 'react';
import React, { useContext, createContext, useEffect, useRef, useState, useMemo, useCallback } from 'react';

import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { CONNECT_SERVER_FAILURE } from '@/constants';

import { store } from '@/store';

import LoadingOverlay from '@/components/features/loading-overlay';

import { showFailure } from '@/utils/show-failure';

// Longer than reading the group with every retry, which reports its own failure before this.
const SERVER_DATA_TIMEOUT_MS = 70_000;

type ServerEntry = { serverId: string; timer?: NodeJS.Timeout };

interface LoadingContextType {
  getIsLoading: () => boolean;
  loadServer: (serverId: Types.Server['serverId'], displayId: string) => Promise<void>;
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

  // The group that the user waits for. An answer about any other one, or after the user has closed the overlay, ends nothing.
  const entryRef = useRef<ServerEntry | null>(null);

  const getIsLoading = useCallback(() => {
    return isLoading;
  }, [isLoading]);

  const endEntry = useCallback((failure?: ApiFailure) => {
    clearTimeout(entryRef.current?.timer);
    entryRef.current = null;
    setIsLoading(false);
    if (failure) showFailure(failure);
  }, []);

  const loadServer = useCallback(
    async (serverId: string, displayId: string) => {
      clearTimeout(entryRef.current?.timer);
      const entry: ServerEntry = { serverId };
      entryRef.current = entry;
      setIsLoading(true);
      setLoadingServerId(displayId);
      const result = await ipc.socket.send('connectServer', { serverId });
      if (entryRef.current !== entry) return;
      const isInside = result.ok && result.data.hasEntered;
      const isLoaded = store.getState().currentServer.data.serverId === serverId;

      // Who is let in still waits for the group itself, which SocketManager reads.
      if (isInside && !isLoaded) entry.timer = setTimeout(() => endEntry(CONNECT_SERVER_FAILURE), SERVER_DATA_TIMEOUT_MS);
      else endEntry();
    },
    [endEntry],
  );

  const stopLoading = useCallback(
    (serverId: string, failure?: ApiFailure) => {
      if (entryRef.current?.serverId === serverId) endEntry(failure);
    },
    [endEntry],
  );

  const handleCloseLoading = () => {
    endEntry();
  };

  useEffect(() => () => clearTimeout(entryRef.current?.timer), []);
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
