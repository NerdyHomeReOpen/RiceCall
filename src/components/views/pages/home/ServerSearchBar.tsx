import React, { useEffect, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { useLoading } from '@/providers/Loading';

import { useAppSelector } from '@/hooks/useStore';

import { findServerByDisplayId } from '@/utils/find-server';
import { showFailure } from '@/utils/show-failure';

import { SEARCH_QUERY_MAX_LENGTH } from '@/shared/limits';

import SearchResultItem from './SearchResultItem';

const ServerSearchBar: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { getIsLoading, loadServer } = useLoading();
  const searchRef = useRef<HTMLDivElement>(null);
  const canSearchRef = useRef<boolean>(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryRef = useRef<string>('');

  // What Enter was pressed for before its results were there.
  const enteredQueryRef = useRef<string | null>(null);

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentServerId = useAppSelector((state) => state.user.data.currentServerId);
  const servers = useAppSelector((state) => state.servers.data, shallowEqual);
  const [hasInput, setHasInput] = useState<boolean>(false);
  const [exactMatch, setExactMatch] = useState<Types.Server | null>(null);
  const [personalResults, setPersonalResults] = useState<Types.Server[]>([]);
  const [relatedResults, setRelatedResults] = useState<Types.Server[]>([]);
  const hasResults = !!exactMatch || !!personalResults.length || !!relatedResults.length;

  const searchServers = (text: string, isSilent: boolean = false) => {
    const query = text.trim();

    if (!query) {
      clearSearchState();
      return;
    }

    ipc.api.searchServer({ query }).then((result) => {
      // The user has since typed something else, cleared the box or clicked away, which clears it.
      if (inputRef.current?.value.trim() !== query) return;

      const isEntered = enteredQueryRef.current === query;
      enteredQueryRef.current = null;
      clearSearchState();

      if (!result.ok) {
        if (!isSilent) showFailure(result.error);
        return;
      }

      if (!result.data.length) return;

      const sorted = [...result.data].sort((a, b) => {
        const aHasId = a.displayId.toString().includes(query);
        const bHasId = b.displayId.toString().includes(query);
        return Number(bHasId) - Number(aHasId);
      });

      const exact = findServerByDisplayId(sorted, query);

      const { personal, related } = sorted.reduce<{ personal: Types.Server[]; related: Types.Server[] }>(
        (grouped, server) => {
          if (server === exact) return grouped;

          if (servers.some((personalServer) => personalServer.serverId === server.serverId)) grouped.personal.push(server);
          else grouped.related.push(server);

          return grouped;
        },
        { personal: [], related: [] },
      );

      setExactMatch(exact);
      setPersonalResults(personal);
      setRelatedResults(related);
      if (exact && isEntered) handleServerSelect(exact);
    });

    queryRef.current = query;
    canSearchRef.current = false;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    searchTimerRef.current = setTimeout(() => {
      canSearchRef.current = true;

      if (queryRef.current !== inputRef.current?.value.trim()) {
        searchServers(inputRef.current?.value || '');
      }
    }, 500);
  };

  const clearSearchState = (clearQuery: boolean = false) => {
    if (clearQuery) {
      if (inputRef.current) inputRef.current.value = '';
      setHasInput(false);
    }

    setExactMatch((prev) => (prev ? null : prev));
    setPersonalResults((prev) => (prev.length ? [] : prev));
    setRelatedResults((prev) => (prev.length ? [] : prev));
  };

  const handleServerSelect = (server: Types.Server) => {
    if (getIsLoading() || currentServerId === server.serverId) return;
    loadServer(server.serverId, server.specialId || server.displayId);
    clearSearchState();
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    enteredQueryRef.current = null;
    setHasInput(!!e.target.value.trim());
    if (canSearchRef.current) searchServers(e.target.value);
  };

  const handleSearchInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    // Silent, because closing the error dialog can focus the input again and would reopen the dialog.
    if (canSearchRef.current) searchServers(e.target.value, true);
  };

  const handleSearchInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    const query = e.currentTarget.value.trim();

    // The results of an earlier search stay until the next ones are there.
    if (exactMatch && findServerByDisplayId([exactMatch], query)) handleServerSelect(exactMatch);
    else enteredQueryRef.current = query;
  };

  const handleClearSearchInputButtonClick = () => {
    clearSearchState(true);
  };

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        clearSearchState(true);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <div className="server-search-box" ref={searchRef}>
      <div className="flex-1 min-w-0">
        {/* A long placeholder makes the box wider. */}
        <div className="h-0 px-[3px] overflow-hidden whitespace-nowrap invisible">{t('search-server-placeholder')}</div>
        <input
          ref={inputRef}
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          placeholder={t('search-server-placeholder')}
          className="block w-0 min-w-full h-[20px] px-[3px] text-text-server-search placeholder:text-text-server-search"
          onFocus={handleSearchInputFocus}
          onChange={handleSearchInputChange}
          onKeyDown={handleSearchInputKeyDown}
        />
      </div>
      <div
        className="w-[13px] h-[13px] cursor-pointer bg-[url('/channel/searchCancel.png')] bg-position-[0_0] hover:bg-position-[-13px_0]"
        onClick={handleClearSearchInputButtonClick}
        style={hasInput ? {} : { display: 'none' }}
      />
      <div className="w-[16px] h-[16px] bg-[url('/icon_search.png')] bg-position-[0_0]" style={hasInput ? { display: 'none' } : {}} />
      <div
        className="search-results floating absolute top-full right-0 left-0 z-10000 w-[220px] max-h-[400px] mt-[4px] p-px overflow-y-auto bg-card-background outline outline-floating-border -outline-offset-1 rounded-[3px] [&::-webkit-scrollbar]:w-0"
        style={hasResults ? {} : { display: 'none' }}
      >
        {exactMatch && (
          <div>
            <div className="mb-[4px] px-[9px] py-[8px] leading-[16px] break-words text-text-color-secondary bg-floating-selected">{t('quick-enter-server', { '0': queryRef.current })}</div>
            <SearchResultItem server={exactMatch} onServerSelect={handleServerSelect} />
          </div>
        )}
        {personalResults.length > 0 && (
          <div>
            <div className="h-[32px] mt-px mb-[4px] px-[9px] leading-[32px] truncate text-text-color-secondary">{t('personal-exclusive')}</div>
            {personalResults.map((server) => (
              <SearchResultItem key={server.serverId} server={server} onServerSelect={handleServerSelect} />
            ))}
          </div>
        )}
        {relatedResults.length > 0 && (
          <div>
            <div className="h-[32px] mt-px mb-[4px] px-[9px] leading-[32px] truncate text-text-color-secondary">{t('related-search')}</div>
            {relatedResults.map((server) => (
              <SearchResultItem key={server.serverId} server={server} onServerSelect={handleServerSelect} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

ServerSearchBar.displayName = 'ServerSearchBar';

export default ServerSearchBar;
