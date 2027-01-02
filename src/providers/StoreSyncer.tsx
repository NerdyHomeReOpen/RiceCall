import React, { useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import type { UnknownAction } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import * as Store from '@/store';

import * as ipc from '@/main/ipc';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';

import { objectDiff } from '@/utils';

const StoreSyncerMaster: React.FC = () => {
  const syncedRef = useRef<Partial<Types.StoreStateSnapshot>>({});
  const user = useAppSelector((state) => state.user.data, shallowEqual);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const friendActivities = useAppSelector((state) => state.friendActivities.data, shallowEqual);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const friendApplications = useAppSelector((state) => state.friendApplications.data, shallowEqual);
  const memberInvitations = useAppSelector((state) => state.memberInvitations.data, shallowEqual);
  const servers = useAppSelector((state) => state.servers.data, shallowEqual);
  const currentServer = useAppSelector((state) => state.currentServer.data, shallowEqual);
  const channels = useAppSelector((state) => state.channels.data, shallowEqual);
  const channelEvents = useAppSelector((state) => state.channelEvents.data, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const memberApplications = useAppSelector((state) => state.memberApplications.data, shallowEqual);
  const currentChannel = useAppSelector((state) => state.currentChannel.data, shallowEqual);
  const announcements = useAppSelector((state) => state.announcements.data, shallowEqual);
  const notifications = useAppSelector((state) => state.notifications.data, shallowEqual);
  const recommendServers = useAppSelector((state) => state.recommendServers.data, shallowEqual);

  useEffect(() => {
    const state: Types.StoreStateSnapshot = {
      user,
      friends,
      friendActivities,
      friendGroups,
      friendApplications,
      memberInvitations,
      servers,
      currentServer,
      channels,
      channelEvents,
      onlineMembers,
      memberApplications,
      currentChannel,
      announcements,
      notifications,
      recommendServers,
    };

    ipc.storeState.sync(objectDiff(state, syncedRef.current));
    syncedRef.current = state;
  }, [
    user,
    friends,
    friendActivities,
    friendGroups,
    friendApplications,
    memberInvitations,
    servers,
    currentServer,
    channels,
    channelEvents,
    onlineMembers,
    memberApplications,
    currentChannel,
    announcements,
    notifications,
    recommendServers,
  ]);

  return null;
};

StoreSyncerMaster.displayName = 'StoreSyncerMaster';

// Dispatched in this order: the windows need the user first.
const SETTERS: { [Name in keyof Types.StoreStateSnapshot]: (data: Types.StoreStateSnapshot[Name]) => UnknownAction } = {
  user: Store.setUser,
  friends: Store.setFriends,
  friendActivities: Store.setFriendActivities,
  friendGroups: Store.setFriendGroups,
  friendApplications: Store.setFriendApplications,
  memberInvitations: Store.setMemberInvitations,
  servers: Store.setServers,
  currentServer: Store.setCurrentServer,
  channels: Store.setChannels,
  channelEvents: Store.setChannelEvents,
  onlineMembers: Store.setOnlineMembers,
  memberApplications: Store.setMemberApplications,
  currentChannel: Store.setCurrentChannel,
  announcements: Store.setAnnouncements,
  notifications: Store.setNotifications,
  recommendServers: Store.setRecommendServers,
};

function toActions(changes: Partial<Types.StoreStateSnapshot>): UnknownAction[] {
  return Object.entries(SETTERS)
    .filter(([name]) => name in changes)
    .map(([name, set]) => (set as (data: unknown) => UnknownAction)(changes[name as keyof Types.StoreStateSnapshot]));
}

const StoreSyncerSlave: React.FC = React.memo(() => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const applyChanges = (changes: Partial<Types.StoreStateSnapshot>) => {
      for (const action of toActions(changes)) dispatch(action);
      dispatch(Store.setIsSocketConnected(true));
    };

    const snapshot = ipc.storeState.get();
    if (snapshot) applyChanges(snapshot);
    const unsubscribe = ipc.storeState.onUpdate(applyChanges);
    return () => unsubscribe();
  }, [dispatch]);

  return null;
});

StoreSyncerSlave.displayName = 'StoreSyncerSlave';

const StoreSyncer = {
  Master: StoreSyncerMaster,
  Slave: StoreSyncerSlave,
};

export default StoreSyncer;
