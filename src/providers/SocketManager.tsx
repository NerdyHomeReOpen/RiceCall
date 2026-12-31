import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { REFRESH_REGION_INFO_INTERVAL } from '@/constants';

import { useReturnToPlace } from '@/hooks/useReturnToPlace';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';

import { getRegion, getDefaultFriendActivity } from '@/utils';
import { getDirectMessageTargetId } from '@/utils/direct-message';
import { startMyUserSync } from '@/utils/my-user-sync';
import { CONNECT_SERVER_FAILURE } from '@/utils/server-entry';
import { showFailure } from '@/utils/show-failure';
import { createStoreSync } from '@/utils/store-sync';

import { useLoading } from './Loading';
import { useSoundPlayer } from './SoundPlayer';

const SocketManager: React.FC = React.memo(() => {
  const { playSound } = useSoundPlayer();
  const { stopLoading } = useLoading();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.user.data, shallowEqual);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const reconnectCount = useAppSelector((state) => state.socket.reconnectCount);
  const userRef = useRef(user);
  const friendsRef = useRef(friends);
  const onlineMembersRef = useRef(onlineMembers);
  const hasLostConnectionRef = useRef(false);
  const awaitedAfterReconnectRef = useRef(new Set<'myUser' | 'userUpdate'>());
  const disconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasReadConversationsRef = useRef(false);

  const syncs = useMemo(
    () => ({
      servers: createStoreSync(dispatch, Store.setServers),
      friends: createStoreSync(dispatch, Store.setFriends),
      friendActivities: createStoreSync(dispatch, Store.setFriendActivities),
      friendGroups: createStoreSync(dispatch, Store.setFriendGroups),
      friendApplications: createStoreSync(dispatch, Store.setFriendApplications),
      memberInvitations: createStoreSync(dispatch, Store.setMemberInvitations),
      directMessageConversations: createStoreSync(dispatch, Store.setDirectMessageConversations),
      currentServer: createStoreSync(dispatch, Store.setCurrentServer),
      memberApplications: createStoreSync(dispatch, Store.setMemberApplications),
      channels: createStoreSync(dispatch, Store.setChannels),
      onlineMembers: createStoreSync(dispatch, Store.setOnlineMembers),
      currentChannel: createStoreSync(dispatch, Store.setCurrentChannel),
    }),
    [dispatch],
  );

  // Main Service sends a userUpdate on every connection, right when it lets the socket into the rooms of the user's server and channel.
  // Lists read before that miss what changes in between, and lists read before the signed-in user may be those of a server that the user has left.
  const handleReconnectStep = useCallback(
    (step: 'myUser' | 'userUpdate') => {
      const awaited = awaitedAfterReconnectRef.current;
      if (awaited.delete(step) && awaited.size === 0) dispatch(Store.countReconnect());
    },
    [dispatch],
  );

  const loadDirectMessageConversations = useCallback(async () => {
    const result = await syncs.directMessageConversations.load(() => ipc.api.fetchDirectMessageConversations());
    if (!result) return;
    const isFirstRead = !hasReadConversationsRef.current;
    hasReadConversationsRef.current = true;

    // A reconnect says nothing, as with the other lists. An older Main Service does not know this one: the messages that arrive fill it then.
    if (isFirstRead && !result.ok && result.error.status !== 404) showFailure(result.error);
  }, [syncs]);

  // Moves the other side of a message to the top. Only a message from them brings their data along.
  const updateDirectMessageConversation = useCallback(
    async (message: Types.DirectMessage | Types.DirectMessageNotice) => {
      if (message.type !== 'dm') return;
      const targetId = getDirectMessageTargetId(message, userRef.current.userId);
      const known = [message.sender, ...friendsRef.current, ...Store.store.getState().directMessageConversations.data.map(({ target }) => target)];
      let target = known.find(({ userId }) => userId === targetId) ?? null;

      if (!target) {
        const result = await ipc.api.fetchUser({ userId: targetId });
        if (result.ok) target = result.data;
      }

      if (target) syncs.directMessageConversations.update(Store.addDirectMessageConversations([{ data: { lastMessageAt: message.sentAt, target } }]));
    },
    [syncs],
  );

  // The answer comes after every effect of this render, so also the listeners of the other components are there.
  useEffect(() => ipc.socket.startReceiving(), []);

  useEffect(() => {
    window.addEventListener('online', ipc.socket.retryNow);
    return () => window.removeEventListener('online', ipc.socket.retryNow);
  }, []);

  useReturnToPlace();

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  useEffect(() => {
    onlineMembersRef.current = onlineMembers;
  }, [onlineMembers]);

  useEffect(() => {
    return startMyUserSync({
      fetchMyUser: () => ipc.api.fetchMyUser(),
      onConnect: (callback) => ipc.socket.on('connect', callback),
      onUserUpdate: (callback) => ipc.socket.on('userUpdate', callback),
      onLoad: (user) => {
        localStorage.setItem('user-id', user.userId);
        dispatch(Store.setUser(user));
        handleReconnectStep('myUser');

        // A window that opened after the socket connected never heard it connect.
        dispatch(Store.setIsSocketConnected(true));
      },
      onFailure: (failure) => {
        // Without a user there is nothing to show but the loading screen, so the login screen shows the reason instead.
        if (userRef.current.userId) showFailure(failure);
        else void ipc.auth.logout(failure);
      },
    });
  }, [dispatch, handleReconnectStep]);

  useEffect(() => {
    if (!user.userId) return;
    const userId = user.userId;
    void syncs.servers.load(() => ipc.api.fetchServers({ userId }));
    void syncs.friends.load(() => ipc.api.fetchFriends({ userId }));
    void syncs.friendActivities.load(() => ipc.api.fetchFriendActivities({ userId }));
    void syncs.friendGroups.load(() => ipc.api.fetchFriendGroups({ userId }));
    void syncs.friendApplications.load(() => ipc.api.fetchFriendApplications({ receiverId: userId }));
    void syncs.memberInvitations.load(() => ipc.api.fetchMemberInvitations({ receiverId: userId }));
    void loadDirectMessageConversations();

    return () => {
      syncs.servers.cancel();
      syncs.friends.cancel();
      syncs.friendActivities.cancel();
      syncs.friendGroups.cancel();
      syncs.friendApplications.cancel();
      syncs.memberInvitations.cancel();
      syncs.directMessageConversations.cancel();
    };
  }, [user.userId, reconnectCount, syncs, loadDirectMessageConversations]);

  useEffect(() => {
    if (!user.userId) return;

    const refresh = async () => {
      const region = getRegion();

      ipc.api.fetchAnnouncements({ region }).then((result) => {
        if (result.ok) dispatch(Store.setAnnouncements(result.data));
      });

      ipc.api.fetchNotifications({ region }).then((result) => {
        if (result.ok) dispatch(Store.setNotifications(result.data));
      });

      ipc.api.fetchRecommendServers({ region }).then((result) => {
        if (result.ok) dispatch(Store.setRecommendServers(result.data));
      });
    };

    refresh();
    const interval = setInterval(() => refresh(), REFRESH_REGION_INFO_INTERVAL);
    return () => clearInterval(interval);
  }, [user.userId, dispatch]);

  useEffect(() => {
    if (!user.userId) return;

    if (!user.currentServerId) {
      dispatch(Store.clearCurrentServer());
      dispatch(Store.clearChannels());
      dispatch(Store.clearOnlineMembers());
      dispatch(Store.clearMemberApplications());
      dispatch(Store.clearActionMessages());
      dispatch(Store.clearChannelMessages());
      dispatch(Store.clearQueueMembers());
      dispatch(Store.clearChannelEvents());
      return;
    }

    const userId = user.userId;
    const serverId = user.currentServerId;

    const loadServer = async () => {
      const result = await syncs.currentServer.load(() => ipc.api.fetchServer({ userId, serverId }));

      // A reconnect reads the server again, and that answer ends the loading; a server that was left has no other answer.
      if (!result && userRef.current.currentServerId !== serverId) stopLoading(serverId);

      if (!result) return;
      if (!result.ok || !result.data) return stopLoading(serverId, result.ok ? CONNECT_SERVER_FAILURE : result.error);
      stopLoading(serverId);

      // Main Service shows a server's member applications to its admins only.
      if (Math.max(userRef.current.globalPermissionLevel, result.data.properties.serverPermissionLevel) < Permission.ServerAdmin) dispatch(Store.clearMemberApplications());
      else void syncs.memberApplications.load(() => ipc.api.fetchMemberApplications({ serverId }));
    };

    void loadServer();
    void syncs.channels.load(() => ipc.api.fetchChannels({ userId, serverId }));
    void syncs.onlineMembers.load(() => ipc.api.fetchServerOnlineMembers({ serverId }));

    return () => {
      syncs.currentServer.cancel();
      syncs.memberApplications.cancel();
      syncs.channels.cancel();
      syncs.onlineMembers.cancel();
    };
  }, [user.userId, user.currentServerId, reconnectCount, syncs, dispatch, stopLoading]);

  useEffect(() => {
    if (!user.userId) return;

    if (!user.currentServerId || !user.currentChannelId) {
      dispatch(Store.clearCurrentChannel());
      return;
    }

    const userId = user.userId;
    const serverId = user.currentServerId;
    const channelId = user.currentChannelId;
    void syncs.currentChannel.load(() => ipc.api.fetchChannel({ userId, serverId, channelId }));
    return () => syncs.currentChannel.cancel();
  }, [user.userId, user.currentServerId, user.currentChannelId, reconnectCount, syncs, dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('connect', () => {
      if (hasLostConnectionRef.current) awaitedAfterReconnectRef.current = new Set(['myUser', 'userUpdate']);
      hasLostConnectionRef.current = false;
      ipc.popup.close('errorDialog');
      if (disconnectTimerRef.current) clearTimeout(disconnectTimerRef.current);
      dispatch(Store.setIsSocketConnected(true));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('disconnect', () => {
      hasLostConnectionRef.current = true;
      awaitedAfterReconnectRef.current.clear();
      if (disconnectTimerRef.current) clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = setTimeout(() => dispatch(Store.setIsSocketConnected(false)), 30000);
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('heartbeat', (...args) => {
      dispatch(Store.setLatency(args[0].latency));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('userUpdate', (...args) => {
      const newActivities = args.reduce<Types.MyFriendActivity[]>((activities, item) => {
        if (item.update.signature && userRef.current.signature !== item.update.signature) {
          activities.push(getDefaultFriendActivity({ user: userRef.current, content: item.update.signature, occurredAt: Date.now() }));
        }

        return activities;
      }, []);

      syncs.friendActivities.update(Store.addFriendActivities(newActivities), Store.addMissingFriendActivities(newActivities));
      const hasServerChanged = args.some(({ update }) => update.currentServerId !== undefined && update.currentServerId !== userRef.current.currentServerId);

      if (hasServerChanged) {
        dispatch(Store.clearChannels());
        dispatch(Store.clearOnlineMembers());
        dispatch(Store.clearMemberApplications());
        dispatch(Store.clearActionMessages());
        dispatch(Store.clearChannelMessages());
        dispatch(Store.clearQueueMembers());
        dispatch(Store.clearChannelEvents());
      }

      args.forEach(({ update }) => dispatch(Store.updateUser(update)));
      handleReconnectStep('userUpdate');
    });

    return () => unsubscribe();
  }, [syncs, dispatch, handleReconnectStep]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendAdd', (...args) => {
      syncs.friends.update(Store.addFriends(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendUpdate', (...args) => {
      const newActivities = args.reduce<Types.MyFriendActivity[]>((activities, item) => {
        const targetFriend = friendsRef.current.find((friend) => friend.userId === item.targetId && friend.properties.relationStatus === RelationStatus.Friend);
        const hasSignatureUpdate = Boolean(item.update.signature && targetFriend?.signature !== item.update.signature);

        if (targetFriend && hasSignatureUpdate) {
          activities.push(getDefaultFriendActivity({ user: targetFriend, content: item.update.signature, occurredAt: Date.now() }));
        }

        return activities;
      }, []);

      // Main Service leaves out whom the user blocks, so somebody who no longer is has to be read.
      const isUnblocked = args.some(({ targetId, update }) => update.properties?.isBlocked === false && friendsRef.current.some((friend) => friend.userId === targetId && friend.properties.isBlocked));

      syncs.friendActivities.update(Store.addFriendActivities(newActivities), Store.addMissingFriendActivities(newActivities));
      syncs.friends.update(Store.updateFriends(args));
      if (isUnblocked) void loadDirectMessageConversations();
    });

    return () => unsubscribe();
  }, [syncs, loadDirectMessageConversations]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupAdd', (...args) => {
      syncs.friendGroups.update(Store.addFriendGroups(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupUpdate', (...args) => {
      syncs.friendGroups.update(Store.updateFriendGroups(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupRemove', (...args) => {
      syncs.friendGroups.update(Store.removeFriendGroups(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationAdd', (...args) => {
      syncs.friendApplications.update(Store.addFriendApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationUpdate', (...args) => {
      syncs.friendApplications.update(Store.updateFriendApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationRemove', (...args) => {
      syncs.friendApplications.update(Store.removeFriendApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverAdd', (...args) => {
      syncs.servers.update(Store.addServers(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverUpdate', (...args) => {
      syncs.currentServer.update(Store.updateCurrentServer(args));
      syncs.servers.update(Store.updateServers(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverOnlineMemberAdd', (...args) => {
      const newChannelEvents = args.reduce<Types.ChannelEvent[]>((events, item) => {
        const originMember = onlineMembersRef.current.find((onlineMember) => onlineMember.userId === item.data.userId && onlineMember.properties.serverId === item.data.properties.serverId);

        if (!originMember) {
          events.push({ ...item.data, type: 'join' as Types.ChannelEvent['type'], previousChannelId: null, nextChannelId: item.data.currentChannelId, timestamp: Date.now() });
        }

        return events;
      }, []);

      dispatch(Store.addChannelEvents(newChannelEvents));
      syncs.onlineMembers.update(Store.addOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [syncs, dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverOnlineMemberUpdate', (...args) => {
      const newChannelEvents = args.reduce<Types.ChannelEvent[]>((events, item) => {
        const originMember = onlineMembersRef.current.find((onlineMember) => onlineMember.userId === item.userId && onlineMember.properties.serverId === item.serverId);

        if (originMember && item.update.currentChannelId) {
          events.push({
            ...originMember,
            type: 'move' as Types.ChannelEvent['type'],
            previousChannelId: originMember.currentChannelId,
            nextChannelId: item.update.currentChannelId,
            timestamp: Date.now(),
          });
        }

        return events;
      }, []);

      dispatch(Store.addChannelEvents(newChannelEvents));
      syncs.onlineMembers.update(Store.updateOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [syncs, dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverOnlineMemberRemove', (...args) => {
      const newChannelEvents = args.reduce<Types.ChannelEvent[]>((events, item) => {
        const originMember = onlineMembersRef.current.find((onlineMember) => onlineMember.userId === item.userId && onlineMember.properties.serverId === item.serverId);

        if (originMember) {
          events.push({ ...originMember, type: 'leave' as Types.ChannelEvent['type'], previousChannelId: originMember.currentChannelId, nextChannelId: null, timestamp: Date.now() });
        }

        return events;
      }, []);

      dispatch(Store.addChannelEvents(newChannelEvents));
      syncs.onlineMembers.update(Store.removeOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [syncs, dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationAdd', (...args) => {
      syncs.memberApplications.update(Store.addMemberApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationUpdate', (...args) => {
      syncs.memberApplications.update(Store.updateMemberApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationRemove', (...args) => {
      syncs.memberApplications.update(Store.removeMemberApplications(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelAdd', (...args) => {
      syncs.channels.update(Store.addChannels(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelUpdate', (...args) => {
      syncs.currentChannel.update(Store.updateCurrentChannel(args));
      syncs.channels.update(Store.updateChannels(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelRemove', (...args) => {
      syncs.channels.update(Store.removeChannels(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationAdd', (...args) => {
      syncs.memberInvitations.update(Store.addMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationUpdate', (...args) => {
      syncs.memberInvitations.update(Store.updateMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationRemove', (...args) => {
      syncs.memberInvitations.update(Store.removeMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [syncs]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelMessage', (...args) => {
      dispatch(Store.addChannelMessages(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('actionMessage', (...args) => {
      dispatch(Store.addActionMessages(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('queueMembersSet', (...args) => {
      dispatch(Store.setQueueMembers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('playSound', (...args) => {
      args.forEach((sound) => playSound(sound));
    });

    return () => unsubscribe();
  }, [playSound]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('openPopup', (...args) => {
      args.forEach((popup) => {
        // Main Service offers the application form when it refuses a guest, who first has to hear why.
        if (popup.type === 'applyMember') ipc.popup.openRequest({ ...popup, id: 'membersOnlyServer', type: 'membersOnlyServer' });
        else if (popup.id === 'logout') ipc.popup.ask(popup, () => ipc.auth.logout());
        else ipc.popup.openRequest(popup);
      });
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('shakeWindow', (...args) => {
      args.forEach((item) => {
        if (!item) return;
        const targetId = getDirectMessageTargetId(item, userRef.current.userId);
        ipc.directMessages.receive(targetId, { event: 'shakeWindow', message: item }, { isOwn: item.type !== 'dm' || item.sender.userId === userRef.current.userId });
        void updateDirectMessageConversation(item);
      });
    });

    return () => unsubscribe();
  }, [updateDirectMessageConversation]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('directMessage', (...args) => {
      args.forEach((item) => {
        const targetId = getDirectMessageTargetId(item, userRef.current.userId);
        ipc.directMessages.receive(targetId, { event: 'directMessage', message: item }, { isOwn: item.type !== 'dm' || item.sender.userId === userRef.current.userId });
        void updateDirectMessageConversation(item);
      });
    });

    return () => unsubscribe();
  }, [updateDirectMessageConversation]);

  return null;
});

SocketManager.displayName = 'SocketManager';

export default SocketManager;
