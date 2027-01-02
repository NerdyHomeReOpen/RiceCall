'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import WebRTCProvider from '@/providers/WebRTC';
import ActionScannerProvider from '@/providers/ActionScanner';
import ExpandedProvider from '@/providers/LocateMe';
import { useLoading } from '@/providers/Loading';
import SocketManager from '@/providers/SocketManager';
import StoreSyncer from '@/providers/StoreSyncer';

import { useDeepLink } from '@/hooks/useDeepLink';
import { useAppSelector } from '@/hooks/useStore';

import { isElectron } from '@/utils/platform';

import Header from '@/components/layout/header';
import WindowFrame from '@/components/layout/window-frame';
import LoadingSpinner from '@/components/ui/loading-spinner';
import FavoriteTip from '@/components/features/favorite-tip';
import NotificationToaster from '@/components/features/notification-toaster';
import FriendPage from '@/components/views/pages/friend';
import HomePage from '@/components/views/pages/home';
import ServerPage from '@/components/views/pages/server';

const RootPageComponent: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { getIsLoading, loadServer } = useLoading();
  const [selectedTab, setSelectedTab] = useState<'home' | 'friends' | 'server'>('home');
  useDeepLink();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      name: state.user.data.name,
      currentServerId: state.currentServer.data.serverId,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector(
    (state) => ({
      name: state.currentServer.data.name,
    }),
    shallowEqual,
  );

  const onlineMembersLength = useAppSelector((state) => state.onlineMembers.data.length, shallowEqual);
  const isSocketConnected = useAppSelector((state) => state.socket.isSocketConnected, shallowEqual);
  const isSelectedHomePage = selectedTab === 'home';
  const isSelectedFriendsPage = selectedTab === 'friends';
  const isSelectedServerPage = selectedTab === 'server';

  const handleTabSelect = (tabId: 'home' | 'friends' | 'server') => {
    setSelectedTab(tabId);
  };

  useEffect(() => {
    ipc.tray.title.set(user.name);
  }, [user.name]);

  useEffect(() => {
    if (user.currentServerId) setSelectedTab('server');
    else if (!user.currentServerId) setSelectedTab('home');
  }, [user.currentServerId]);

  useEffect(() => {
    const onServerSelect = (data: { serverDisplayId: Types.Server['displayId']; serverId: Types.Server['serverId']; sentAt: number }) => {
      if (getIsLoading() || user.currentServerId === data.serverId) return;
      loadServer(data.serverId, data.serverDisplayId);
    };

    const unsubscribe = ipc.server.onSelect(onServerSelect);
    return () => unsubscribe();
  }, [user.currentServerId, getIsLoading, loadServer]);

  useEffect(() => {
    switch (selectedTab) {
      case 'home':
        ipc.discord.updatePresence({
          details: t('rpc:viewing-home-page'),
          state: `${t('rpc:user', { '0': user.name })}`,
          largeImageKey: 'app_icon',
          largeImageText: 'RiceCall',
          smallImageKey: 'home_icon',
          smallImageText: t('rpc:home-page'),
          timestamp: Date.now(),
          buttons: [{ label: t('rpc:join-discord-server'), url: 'https://discord.gg/adCWzv6wwS' }],
        });

        break;
      case 'friends':
        ipc.discord.updatePresence({
          details: t('rpc:viewing-friend-page'),
          state: `${t('rpc:user', { '0': user.name })}`,
          largeImageKey: 'app_icon',
          largeImageText: 'RiceCall',
          smallImageKey: 'home_icon',
          smallImageText: t('rpc:viewing-friend-page'),
          timestamp: Date.now(),
          buttons: [{ label: t('rpc:join-discord-server'), url: 'https://discord.gg/adCWzv6wwS' }],
        });

        break;
      case 'server':
        ipc.discord.updatePresence({
          details: t('in-server', { '0': currentServer.name }),
          state: `${t('rpc:chat-with-members', { '0': onlineMembersLength.toString() })}`,
          largeImageKey: 'app_icon',
          largeImageText: 'RiceCall',
          smallImageKey: 'home_icon',
          smallImageText: t('rpc:server-page'),
          timestamp: Date.now(),
          buttons: [{ label: t('rpc:join-discord-server'), url: 'https://discord.gg/adCWzv6wwS' }],
        });

        break;
    }
  }, [selectedTab, user.name, currentServer.name, onlineMembersLength, t]);

  return (
    <WebRTCProvider>
      <ActionScannerProvider>
        <ExpandedProvider>
          <SocketManager />
          <StoreSyncer.Master />
          <Header selectedTab={selectedTab} onTabSelect={handleTabSelect} />
          {isElectron() && <WindowFrame />}
          {!user.userId || !isSocketConnected ? (
            <LoadingSpinner />
          ) : (
            <>
              <HomePage isVisible={isSelectedHomePage} />
              <FriendPage isVisible={isSelectedFriendsPage} />
              <ServerPage isVisible={isSelectedServerPage} />
              <NotificationToaster />
              <FavoriteTip />
            </>
          )}
        </ExpandedProvider>
      </ActionScannerProvider>
    </WebRTCProvider>
  );
});

RootPageComponent.displayName = 'RootPageComponent';

const RootPage = dynamic(() => Promise.resolve(RootPageComponent), { ssr: false });

export default RootPage;
