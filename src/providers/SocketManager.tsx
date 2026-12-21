import React, { useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { REFRESH_REGION_INFO_INTERVAL } from '@/constants';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useApiRequest } from '@/hooks/useApiRequest';

import { getRegion, getDefaultFriendActivity } from '@/utils';
import { getDirectMessageTargetId } from '@/utils/direct-message';
import { listenSocketFailures } from '@/utils/api-failure';

import { useSoundPlayer } from './SoundPlayer';

const SocketManager: React.FC = React.memo(() => {
  const { request } = useApiRequest();
  const { playSound } = useSoundPlayer();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.user.data, shallowEqual);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const server = useAppSelector((state) => state.currentServer.data, shallowEqual);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data, shallowEqual);
  const channel = useAppSelector((state) => state.currentChannel.data, shallowEqual);
  const userRef = useRef(user);
  const friendsRef = useRef(friends);
  const serverRef = useRef(server);
  const onlineMembersRef = useRef(onlineMembers);
  const channelRef = useRef(channel);
  const disconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const popupOffSubmitRef = useRef<() => void>(() => {});

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  useEffect(() => {
    serverRef.current = server;
  }, [server]);

  useEffect(() => {
    onlineMembersRef.current = onlineMembers;
  }, [onlineMembers]);

  useEffect(() => {
    channelRef.current = channel;
  }, [channel]);

  useEffect(() => {
    if (user.userId) return;
    const userId = localStorage.getItem('user-id');
    if (!userId) return;

    request(() => ipc.api.fetchUserHotReload({ userId })).then((user) => {
      if (user) {
        dispatch(Store.setUser(user));
        dispatch(Store.setIsSocketConnected(true));
      }
    });
  }, [user.userId, dispatch, request]);

  useEffect(() => {
    if (!user.userId) return;

    const refresh = async () => {
      request(() => ipc.api.fetchServers({ userId: user.userId })).then((servers) => {
        if (servers) dispatch(Store.setServers(servers));
      });

      request(() => ipc.api.fetchFriends({ userId: user.userId })).then((friends) => {
        if (friends) dispatch(Store.setFriends(friends));
      });

      request(() => ipc.api.fetchFriendActivities({ userId: user.userId })).then((friendActivities) => {
        if (friendActivities) dispatch(Store.setFriendActivities(friendActivities));
      });

      request(() => ipc.api.fetchFriendGroups({ userId: user.userId })).then((friendGroups) => {
        if (friendGroups) dispatch(Store.setFriendGroups(friendGroups));
      });

      request(() => ipc.api.fetchFriendApplications({ receiverId: user.userId })).then((friendApplications) => {
        if (friendApplications) dispatch(Store.setFriendApplications(friendApplications));
      });

      request(() => ipc.api.fetchMemberInvitations({ receiverId: user.userId })).then((memberInvitations) => {
        if (memberInvitations) dispatch(Store.setMemberInvitations(memberInvitations));
      });
    };

    refresh();
  }, [user.userId, dispatch, request]);

  useEffect(() => {
    if (!user.userId) return;

    const refresh = async () => {
      const region = getRegion();

      request(() => ipc.api.fetchAnnouncements({ region })).then((announcements) => {
        if (announcements) dispatch(Store.setAnnouncements(announcements));
      });

      request(() => ipc.api.fetchNotifications({ region })).then((notifications) => {
        if (notifications) dispatch(Store.setNotifications(notifications));
      });

      request(() => ipc.api.fetchRecommendServers({ region })).then((recommendServerList) => {
        if (recommendServerList) dispatch(Store.setRecommendServers(recommendServerList));
      });
    };

    refresh();
    const interval = setInterval(() => refresh(), REFRESH_REGION_INFO_INTERVAL);
    return () => clearInterval(interval);
  }, [user.userId, dispatch, request]);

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

    const refresh = async () => {
      const userId = user.userId;
      const serverId = user.currentServerId;
      if (!serverId) return;

      request(() => ipc.api.fetchServer({ userId, serverId })).then((server) => {
        if (!server) return;
        dispatch(Store.setCurrentServer(server));

        // Main Service shows a server's member applications to its admins only.
        if (server.properties.serverPermissionLevel < Permission.ServerAdmin) return;

        request(() => ipc.api.fetchMemberApplications({ serverId: server.serverId })).then((serverMemberApplications) => {
          if (serverMemberApplications) dispatch(Store.setMemberApplications(serverMemberApplications));
        });
      });

      request(() => ipc.api.fetchChannels({ userId, serverId })).then((channels) => {
        if (channels) dispatch(Store.setChannels(channels));
      });

      request(() => ipc.api.fetchServerOnlineMembers({ serverId })).then((serverOnlineMembers) => {
        if (serverOnlineMembers) dispatch(Store.setOnlineMembers(serverOnlineMembers));
      });
    };

    refresh();
  }, [user.userId, user.currentServerId, dispatch, request]);

  useEffect(() => {
    if (!user.userId) return;

    if (!user.currentServerId || !user.currentChannelId) {
      dispatch(Store.clearCurrentChannel());
      return;
    }

    const refresh = async () => {
      const userId = user.userId;
      const serverId = user.currentServerId;
      const channelId = user.currentChannelId;
      if (!serverId || !channelId) return;

      request(() => ipc.api.fetchChannel({ userId, serverId, channelId })).then((channel) => {
        if (channel) dispatch(Store.setCurrentChannel(channel));
      });
    };

    refresh();
  }, [user.userId, user.currentServerId, user.currentChannelId, dispatch, request]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('connect', () => {
      ipc.popup.close('errorDialog');
      if (disconnectTimerRef.current) clearTimeout(disconnectTimerRef.current);
      dispatch(Store.setIsSocketConnected(true));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('disconnect', () => {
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

      dispatch(Store.addFriendActivities(newActivities));
      const newCurrentServerId = args[0].update.currentServerId;

      if (newCurrentServerId !== undefined && newCurrentServerId !== userRef.current.currentServerId) {
        dispatch(Store.clearChannels());
        dispatch(Store.clearOnlineMembers());
        dispatch(Store.clearMemberApplications());
        dispatch(Store.clearActionMessages());
        dispatch(Store.clearChannelMessages());
        dispatch(Store.clearQueueMembers());
        dispatch(Store.clearChannelEvents());
      }

      dispatch(Store.updateUser(args[0].update));
      if (args[0].update.userId) localStorage.setItem('user-id', args[0].update.userId);
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendAdd', (...args) => {
      dispatch(Store.addFriends(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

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

      dispatch(Store.addFriendActivities(newActivities));
      dispatch(Store.updateFriends(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupAdd', (...args) => {
      dispatch(Store.addFriendGroups(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupUpdate', (...args) => {
      dispatch(Store.updateFriendGroups(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendGroupRemove', (...args) => {
      dispatch(Store.removeFriendGroups(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationAdd', (...args) => {
      dispatch(Store.addFriendApplications(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationUpdate', (...args) => {
      dispatch(Store.updateFriendApplications(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('friendApplicationRemove', (...args) => {
      dispatch(Store.removeFriendApplications(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverAdd', (...args) => {
      dispatch(Store.addServers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverUpdate', (...args) => {
      args.filter((item) => item.serverId === serverRef.current.serverId).forEach((item) => dispatch(Store.updateCurrentServer(item.update)));
      dispatch(Store.updateServers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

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
      dispatch(Store.addOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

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
      dispatch(Store.updateOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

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
      dispatch(Store.removeOnlineMembers(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationAdd', (...args) => {
      dispatch(Store.addMemberApplications(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationRemove', (...args) => {
      dispatch(Store.removeMemberApplications(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelAdd', (...args) => {
      dispatch(Store.addChannels(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelUpdate', (...args) => {
      args.filter((item) => item.channelId === channelRef.current.channelId).forEach((item) => dispatch(Store.updateCurrentChannel(item.update)));
      dispatch(Store.updateChannels(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelRemove', (...args) => {
      dispatch(Store.removeChannels(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationAdd', (...args) => {
      dispatch(Store.addMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationUpdate', (...args) => {
      dispatch(Store.updateMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('memberInvitationRemove', (...args) => {
      dispatch(Store.removeMemberInvitations(args));
    });

    return () => unsubscribe();
  }, [dispatch]);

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
        ipc.popup.openRequest(popup);
        popupOffSubmitRef.current?.();

        popupOffSubmitRef.current = ipc.popup.onSubmit(popup.id, () => {
          if (popup.id === 'logout') {
            ipc.auth.logout();
          }
        });
      });
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    return listenSocketFailures(ipc.socket);
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('shakeWindow', (...args) => {
      args.forEach((item) => {
        if (!item) return;
        const targetId = getDirectMessageTargetId(item, userRef.current.userId);
        ipc.popup.open('directMessage', `directMessage-${targetId}`, { targetId, event: 'shakeWindow', message: item }, false);
      });
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('directMessage', (...args) => {
      const targetId = getDirectMessageTargetId(args[0], userRef.current.userId);
      ipc.popup.open('directMessage', `directMessage-${targetId}`, { targetId, event: 'directMessage', message: args[0] }, false);
    });

    return () => unsubscribe();
  }, []);

  return null;
});

SocketManager.displayName = 'SocketManager';

export default SocketManager;
