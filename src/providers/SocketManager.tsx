import React, { useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';

import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { REFRESH_REGION_INFO_INTERVAL } from '@/constants';

import { useAppDispatch, useAppSelector } from '@/hooks/useStore';

import { getRegion, getDefaultFriendActivity } from '@/utils';
import { getDirectMessageTargetId } from '@/utils/direct-message';
import { startMyUserSync } from '@/utils/my-user-sync';
import { CONNECT_SERVER_FAILURE } from '@/utils/server-entry';
import { showFailure } from '@/utils/show-failure';

import { useLoading } from './Loading';
import { useSoundPlayer } from './SoundPlayer';

const SocketManager: React.FC = React.memo(() => {
  const { playSound } = useSoundPlayer();
  const { stopLoading } = useLoading();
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
    return startMyUserSync({
      fetchMyUser: () => ipc.api.fetchMyUser(),
      onConnect: (callback) => ipc.socket.on('connect', callback),
      onUserUpdate: (callback) => ipc.socket.on('userUpdate', callback),
      onLoad: (user) => {
        localStorage.setItem('user-id', user.userId);
        dispatch(Store.setUser(user));

        // A window that opened after the socket connected never heard it connect.
        dispatch(Store.setIsSocketConnected(true));
      },
      onFailure: (failure) => {
        // Without a user there is nothing to show but the loading screen, so the login screen shows the reason instead.
        if (userRef.current.userId) showFailure(failure);
        else void ipc.auth.logout(failure);
      },
    });
  }, [dispatch]);

  useEffect(() => {
    if (!user.userId) return;

    const refresh = async () => {
      ipc.api.fetchServers({ userId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setServers(result.data));
      });

      ipc.api.fetchFriends({ userId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setFriends(result.data));
      });

      ipc.api.fetchFriendActivities({ userId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setFriendActivities(result.data));
      });

      ipc.api.fetchFriendGroups({ userId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setFriendGroups(result.data));
      });

      ipc.api.fetchFriendApplications({ receiverId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setFriendApplications(result.data));
      });

      ipc.api.fetchMemberInvitations({ receiverId: user.userId }).then((result) => {
        if (result.ok) dispatch(Store.setMemberInvitations(result.data));
      });
    };

    refresh();
  }, [user.userId, dispatch]);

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

    const refresh = async () => {
      const userId = user.userId;
      const serverId = user.currentServerId;
      if (!serverId) return;

      ipc.api.fetchServer({ userId, serverId }).then((result) => {
        if (!result.ok || !result.data) return stopLoading(serverId, result.ok ? CONNECT_SERVER_FAILURE : result.error);
        const server = result.data;
        dispatch(Store.setCurrentServer(server));
        stopLoading(serverId);

        // Main Service shows a server's member applications to its admins only.
        if (server.properties.serverPermissionLevel < Permission.ServerAdmin) return;

        ipc.api.fetchMemberApplications({ serverId: server.serverId }).then((applicationsResult) => {
          if (applicationsResult.ok) dispatch(Store.setMemberApplications(applicationsResult.data));
        });
      });

      ipc.api.fetchChannels({ userId, serverId }).then((result) => {
        if (result.ok) dispatch(Store.setChannels(result.data));
      });

      ipc.api.fetchServerOnlineMembers({ serverId }).then((result) => {
        if (result.ok) dispatch(Store.setOnlineMembers(result.data));
      });
    };

    refresh();
  }, [user.userId, user.currentServerId, dispatch, stopLoading]);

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

      ipc.api.fetchChannel({ userId, serverId, channelId }).then((result) => {
        if (result.ok && result.data) dispatch(Store.setCurrentChannel(result.data));
      });
    };

    refresh();
  }, [user.userId, user.currentServerId, user.currentChannelId, dispatch]);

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
    const unsubscribe = ipc.socket.on('serverMemberApplicationUpdate', (...args) => {
      dispatch(Store.updateMemberApplications(args));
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
        // Main Service offers the application form when it refuses a guest, who first has to hear why.
        ipc.popup.openRequest(popup.type === 'applyMember' ? { ...popup, id: 'membersOnlyServer', type: 'membersOnlyServer' } : popup);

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
    const unsubscribe = ipc.socket.on('shakeWindow', (...args) => {
      args.forEach((item) => {
        if (!item) return;
        const targetId = getDirectMessageTargetId(item, userRef.current.userId);
        ipc.directMessages.receive(targetId, { event: 'shakeWindow', message: item });
      });
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('directMessage', (...args) => {
      args.forEach((item) => {
        const targetId = getDirectMessageTargetId(item, userRef.current.userId);
        ipc.directMessages.receive(targetId, { event: 'directMessage', message: item });
      });
    });

    return () => unsubscribe();
  }, []);

  return null;
});

SocketManager.displayName = 'SocketManager';

export default SocketManager;
