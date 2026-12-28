import React, { useState, useEffect, useRef, useCallback } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { openServerApp, openChannelEvent, openServerAnnouncement } from '@/actions';

import { MESSAGE_VIEWER_DEVIATION } from '@/constants';

import { useWebRTC } from '@/providers/WebRTC';
import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector, useAppDispatch } from '@/hooks/useStore';
import { useAnnouncementAreaContextMenu } from '@/hooks/context-menus/useAnnouncementAreaContextMenu';
import { useMessageAreaContextMenu } from '@/hooks/context-menus/useMessageAreaContextMenu';
import { useVoiceModeContextMenu } from '@/hooks/context-menus/useVoiceModeContextMenu';

import MarkdownContent from '@/components/features/markdown-content';
import MessageContent from '@/components/features/message-content';
import UnreadMessageAlert from '@/components/features/unread-message-alert';

import { getFormatTimeFromSecond } from '@/utils/language';

import MicButton from './MicButton';
import MessageInputBox from './MessageInputBox';
import MicVolumeSlider from './MicVolumeSlider';
import SpeakerVolumeSlider from './SpeakerVolumeSlider';
import ShowFrame from './ShowFrame';

const VOICE_MODE_TEXT_KEYS: Record<Types.Channel['voiceMode'], string> = { free: 'free-speech', admin: 'admin-speech', queue: 'queue-speech' };

const ServerPageContent: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { changeBitrate, toggleMixMode, toggleRecording } = useWebRTC();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector(
    (state) => ({
      serverId: state.currentServer.data.serverId,
      properties: state.currentServer.data.properties,
      announcement: state.currentServer.data.announcement,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      properties: state.currentChannel.data.properties,
      announcement: state.currentChannel.data.announcement,
      voiceMode: state.currentChannel.data.voiceMode,
      bitrate: state.currentChannel.data.bitrate,
      forbidQueue: state.currentChannel.data.forbidQueue,
    }),
    shallowEqual,
  );

  const isQueueControlled = useAppSelector((state) => state.queueMembers.data.some((q) => q.isQueueControlled), shallowEqual);
  const channelMessages = useAppSelector((state) => state.channelMessages.data, shallowEqual);
  const actionMessages = useAppSelector((state) => state.actionMessages.data, shallowEqual);
  const isMixModeActive = useAppSelector((state) => state.webrtc.isMixModeActive, shallowEqual);
  const isRecording = useAppSelector((state) => state.webrtc.isRecording, shallowEqual);
  const recordTime = useAppSelector((state) => state.webrtc.recordTime, shallowEqual);
  const announcementAreaRef = useRef<HTMLDivElement>(null);
  const showAreaRef = useRef<HTMLIFrameElement>(null);
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const isResizingAnnouncementAreaRef = useRef<boolean>(false);
  const [isActionMessageVisible, setIsActionMessageVisible] = useState<boolean>(false);
  const [channelUIMode, setChannelUIMode] = useState<Types.ChannelUIMode>('three-line');
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);
  const [isWidgetExpanded, setIsWidgetExpanded] = useState(false);
  const [centralAreaMode, setCentralAreaMode] = useState<'none' | 'announcement' | 'show'>('announcement');

  const { buildContextMenu: buildAnnouncementAreaContextMenu } = useAnnouncementAreaContextMenu({
    onCloseAnnouncement: () => setCentralAreaMode('none'),
  });

  const { buildContextMenu: buildMessageAreaContextMenu } = useMessageAreaContextMenu({
    messageAreaRef,
    isAnnouncementVisible: centralAreaMode === 'announcement',
    onOpenAnnouncement: () => setCentralAreaMode('announcement'),
    onClearMessages: () => {
      dispatch(Store.clearChannelMessages());
      dispatch(Store.clearActionMessages());
    },
  });

  const { buildContextMenu: buildVoiceModeContextMenu } = useVoiceModeContextMenu({
    currentServer,
    currentChannel,
    permissionLevel: Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel),
    isQueueControlled,
  });

  const permissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const isChannelMod = permissionLevel >= Permission.ChannelMod;
  const isCentralAreaNoneMode = centralAreaMode === 'none';
  const isCentralAreaAnnouncementMode = centralAreaMode === 'announcement';
  const isCentralAreaShowMode = centralAreaMode === 'show';
  const isChannelUIClassicMode = channelUIMode === 'classic' || (channelUIMode === 'auto' && isCentralAreaAnnouncementMode);
  const isChannelUIThreeLineMode = channelUIMode === 'three-line' || (channelUIMode === 'auto' && isCentralAreaShowMode);

  // The button of the widget bar hangs over the first line there.
  const isMessageAreaAtTop = isChannelUIThreeLineMode || isCentralAreaNoneMode;

  const clearUnreadMessageNotification = () => {
    setIsAtBottom(true);
    setUnreadMessageCount(0);
  };

  const scrollToBottom = useCallback(() => {
    if (!messageAreaRef.current) return;
    messageAreaRef.current.scrollTo({ top: messageAreaRef.current.scrollHeight, behavior: 'smooth' });
    clearUnreadMessageNotification();
  }, []);

  const getResizableAreaRef = () => {
    if (isCentralAreaAnnouncementMode) return announcementAreaRef;
    if (isCentralAreaShowMode) return showAreaRef;
    return null;
  };

  const handleAnnouncementAreaHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetRef = getResizableAreaRef();
    if (!targetRef?.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingAnnouncementAreaRef.current = true;
  };

  const handleAnnouncementAreaHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetRef = getResizableAreaRef();
    if (!isResizingAnnouncementAreaRef.current || !targetRef?.current) return;

    if (isChannelUIClassicMode) {
      targetRef.current.style.height = `${e.clientY - targetRef.current.offsetTop}px`;
    } else if (isChannelUIThreeLineMode) {
      targetRef.current.style.width = `${e.clientX - targetRef.current.offsetLeft}px`;
    }
  };

  const handleScroll = () => {
    if (!messageAreaRef.current) return;
    const isBottom = messageAreaRef.current.scrollHeight - messageAreaRef.current.scrollTop - messageAreaRef.current.clientHeight <= MESSAGE_VIEWER_DEVIATION;
    setIsAtBottom(isBottom);
  };

  const handleWidgetAnnouncementClick = () => {
    if (isCentralAreaAnnouncementMode) setCentralAreaMode('none');
    else setCentralAreaMode('announcement');

    setIsWidgetExpanded(false);
  };

  const handleWidgetShowClick = () => {
    if (isCentralAreaShowMode) setCentralAreaMode('none');
    else setCentralAreaMode('show');

    setIsWidgetExpanded(false);
  };

  const handleWidgetMoreClick = () => {
    openServerApp(user.userId, currentServer.serverId, (action) => {
      if (action === 'openShowFrame') setCentralAreaMode('show');
      if (action === 'openChannelEvent') openChannelEvent();
    });

    setIsWidgetExpanded(false);
  };

  const handleMessageAreaContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildMessageAreaContextMenu());
  };

  const handleAnnouncementAreaContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildAnnouncementAreaContextMenu());
  };

  const handleVoiceModeDropdownClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-top', buildVoiceModeContextMenu());
  };

  const handleUnreadMessageAlertClick = () => {
    clearUnreadMessageNotification();
  };

  const handleWidgetMoreButtonClick = () => {
    setIsWidgetExpanded(true);
  };

  const handleCloseActionMessageButtonClick = () => {
    setIsActionMessageVisible(false);
  };

  const handleMixingButtonClick = () => {
    toggleMixMode();
  };

  const handleRecordModeButtonClick = () => {
    toggleRecording();
  };

  useEffect(() => {
    changeBitrate(currentChannel.bitrate);
  }, [currentChannel.bitrate, changeBitrate]);

  useEffect(() => {
    if (actionMessages.length === 0) setIsActionMessageVisible(false);
    else setIsActionMessageVisible(true);
  }, [actionMessages]);

  useEffect(() => {
    if (currentServer.serverId && currentServer.announcement) openServerAnnouncement(currentServer.announcement);
  }, [currentServer.serverId, currentServer.announcement]);

  useEffect(() => {
    if (isAtBottom) setUnreadMessageCount(0);
  }, [isAtBottom]);

  useEffect(() => {
    const onPointerup = () => {
      isResizingAnnouncementAreaRef.current = false;
    };

    document.addEventListener('pointerup', onPointerup);
    return () => document.removeEventListener('pointerup', onPointerup);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.widget-bar')) {
        setIsWidgetExpanded(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') scrollToBottom();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scrollToBottom]);

  useEffect(() => {
    if (!messageAreaRef.current || channelMessages.length === 0) return;
    const lastMessage = channelMessages[channelMessages.length - 1];
    const isBottom = messageAreaRef.current.scrollHeight - messageAreaRef.current.scrollTop - messageAreaRef.current.clientHeight <= MESSAGE_VIEWER_DEVIATION;
    const isSelfOrNonGeneralMessage = lastMessage.type !== 'general' || lastMessage.sender.userId === user.userId;

    if (isBottom || isSelfOrNonGeneralMessage) {
      setTimeout(() => scrollToBottom(), 50);
    } else {
      setUnreadMessageCount((prev) => prev + 1);
    }
  }, [channelMessages, user.userId, scrollToBottom]);

  useEffect(() => {
    const changeChannelUIMode = (channelUIMode: Types.ChannelUIMode) => {
      setChannelUIMode(channelUIMode);
    };

    changeChannelUIMode(ipc.systemSettings.channelUIMode.get());
    const unsubscribe = ipc.systemSettings.channelUIMode.onUpdate(changeChannelUIMode);
    return () => unsubscribe();
  }, []);

  return (
    <>
      <div className={`flex flex-1 w-0 min-w-full min-h-0 ${isChannelUIThreeLineMode ? 'flex-row' : 'flex-col'}`}>
        <div className="widget-bar absolute right-[15px] z-1 bg-card-background rounded-b-[5px]">
          <div className="group/item flex cursor-pointer" onClick={handleWidgetMoreButtonClick}>
            <div className="w-[20px] h-[16px] bg-[url('/channel/widgetBar_Stretch.png')] bg-position-[0_0] group-hover/item:bg-position-[-20px_0]" />
          </div>
        </div>
        <div
          className={`widget-bar absolute right-[10px] z-1 flex items-center bg-card-background rounded-b-[5px] transition-transform duration-500 ease-linear ${isWidgetExpanded ? 'translate-y-[0%]' : 'translate-y-[-130%]'}`}
        >
          <div className={`widget-bar-item group/item min-w-[100px] ${isCentralAreaAnnouncementMode ? 'selected' : ''}`} onClick={handleWidgetAnnouncementClick}>
            <div
              className={`w-[12px] h-[12px] bg-[url('/channel/widgetbar_bullet.png')] group-hover/item:bg-position-[-12px_0] group-[:active:not(:hover)]/item:bg-position-[-24px_0] ${isCentralAreaAnnouncementMode ? 'bg-position-[-24px_0]' : 'bg-position-[0_0]'}`}
            />
            {t('announcement')}
          </div>
          <div className="w-[2px] h-[16px] bg-[url('/channel/widgetbar_spliter.png')] bg-no-repeat" />
          <div className={`widget-bar-item group/item ${isCentralAreaShowMode ? 'selected' : ''}`} onClick={handleWidgetShowClick}>
            <div
              className={`w-[12px] h-[12px] bg-[url('/channel/widgetbar_rcshow.png')] group-hover/item:bg-position-[-12px_0] group-[:active:not(:hover)]/item:bg-position-[-24px_0] ${isCentralAreaShowMode ? 'bg-position-[-24px_0]' : 'bg-position-[0_0]'}`}
            />
            {t('send-flower')}
          </div>
          <div className="w-[2px] h-[16px] bg-[url('/channel/widgetbar_spliter.png')] bg-no-repeat" />
          <div className="widget-bar-item group/item" onClick={handleWidgetMoreClick}>
            <div className="w-[12px] h-[12px] bg-[url('/channel/widgetbar_more.png')] bg-position-[0_0] group-hover/item:bg-position-[-12px_0] group-[:active:not(:hover)]/item:bg-position-[-24px_0]" />
            {t('more')}
          </div>
        </div>
        {isCentralAreaAnnouncementMode && (
          <div
            ref={announcementAreaRef}
            className={`w-full min-w-[200px] min-h-[60px] p-[10px] overflow-y-auto bg-background ${isChannelUIClassicMode ? 'h-[165px]' : 'h-full'}`}
            style={isChannelUIClassicMode ? { minWidth: '100%', minHeight: '60px' } : { minWidth: '200px', minHeight: '100%' }}
            onContextMenu={handleAnnouncementAreaContextMenu}
          >
            <MarkdownContent markdownText={currentChannel.announcement} imageSize={'big'} />
          </div>
        )}
        {isCentralAreaShowMode && (
          <div
            ref={showAreaRef}
            className="w-full min-w-[200px] h-full min-h-[60px] p-0 overflow-hidden"
            style={isChannelUIClassicMode ? { minWidth: '100%', minHeight: '60px' } : { minWidth: '200px', minHeight: '100%' }}
          >
            <ShowFrame />
          </div>
        )}
        <div
          className="resize-handle-vertical min-h-[8px] bg-background border-t border-t-announcement-border hover:bg-background hover:border-t-border-secondary active:bg-background"
          style={isChannelUIClassicMode && !isCentralAreaNoneMode ? {} : { display: 'none' }}
          onPointerDown={handleAnnouncementAreaHandleDown}
          onPointerMove={handleAnnouncementAreaHandleMove}
        />
        <div
          className="resize-handle min-w-[2px] bg-channel-chat-border"
          style={isChannelUIThreeLineMode && !isCentralAreaNoneMode ? {} : { display: 'none' }}
          onPointerDown={handleAnnouncementAreaHandleDown}
          onPointerMove={handleAnnouncementAreaHandleMove}
        />
        <div
          className={`channel-messages flex flex-[5] flex-col min-w-[250px] min-h-[200px] overflow-y-hidden ${isChannelUIThreeLineMode ? 'bg-channel-chat [&_.message-box]:pr-[5px]' : 'bg-background'}`}
        >
          <div
            ref={messageAreaRef}
            className={`flex flex-col h-full overflow-x-hidden overflow-y-scroll ${isChannelUIThreeLineMode ? 'pr-[5px]' : 'pr-[8px]'} ${isMessageAreaAtTop ? 'pt-[18px]' : 'pt-px'}`}
            onScroll={handleScroll}
            onContextMenu={handleMessageAreaContextMenu}
          >
            <MessageContent messages={channelMessages} isChannelLog />
            <div className="min-h-[10px]" />
            <UnreadMessageAlert unreadMessageCount={unreadMessageCount} onAlertClick={handleUnreadMessageAlertClick} />
          </div>
          <div className={`relative flex max-h-[50%] px-[10px] pb-[9px] ${isChannelUIThreeLineMode ? 'min-h-[79px] pt-[10px]' : 'min-h-[75px] pt-[5px]'}`}>
            <div className="note-box absolute bottom-full left-0 flex w-full min-h-[32px] pt-[5px] pr-[2px] pl-[4px]" style={!isActionMessageVisible ? { display: 'none' } : {}}>
              <MessageContent messages={actionMessages.length !== 0 ? [actionMessages[actionMessages.length - 1]] : []} />
              <div
                className="w-[18px] min-w-[18px] h-[18px] min-h-[18px] cursor-pointer bg-[url('/loading_close.png')] bg-[position:0_0] bg-cover hover:bg-[position:-18px_0] active:bg-[position:-36px_0]"
                onClick={handleCloseActionMessageButtonClick}
              />
            </div>
            <MessageInputBox />
          </div>
        </div>
      </div>
      {/* The toolbar alone sets the least width of the page. In a narrow window its empty space on the left gives way first, then the mic button. */}
      <div className="flex shrink-0 items-center w-full min-w-[480px] h-[55px] pt-[5px] pr-[5px] pb-[2px] pl-[8px] [border-image:url('/channel/chn_toolbar_bg.png')_0_10_0_0_fill_/_0_10px_0_0]">
        <div className="flex flex-[1_1000_120px] min-w-min">
          <div
            className="flex gap-[10px] items-center min-h-[30px] px-[10px] leading-[15px] break-keep text-text-toolbar cursor-pointer hover:text-text-color-secondary after:shrink-0 after:w-[9px] after:h-[7px] after:content-[''] after:bg-[url('/channel/triangle.png')] hover:after:bg-position-[-9px_0] active:after:bg-position-[-18px_0]"
            style={isChannelMod ? {} : { display: 'none' }}
            onClick={handleVoiceModeDropdownClick}
          >
            {t(VOICE_MODE_TEXT_KEYS[currentChannel.voiceMode])}
          </div>
        </div>
        <MicButton />
        {/* The time of a recording needs the space between the buttons in a narrow window. */}
        <div className="flex flex-[1_0_195px] items-center justify-end min-w-max">
          <div
            className={`flex items-center h-[24px] px-[5px] text-text-color-quaternary whitespace-nowrap cursor-pointer before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/channel/music_bkg.png')] ${isMixModeActive ? 'before:bg-position-[-18px_0] before:animate-mixing' : 'before:bg-position-[0_0]'}`}
            onClick={handleMixingButtonClick}
            title={isMixModeActive ? t('mixing-on') : t('mixing-off')}
          >
            {t('mixing')}
          </div>
          <div className={`w-[2px] h-[20px] mr-[10px] ml-px bg-[url('/channel/icon_v_split.png')] bg-no-repeat ${isRecording ? 'max-[850px]:mr-[4px]' : ''}`} />
          <MicVolumeSlider />
          <div className={`ml-[12px] ${isRecording ? 'max-[850px]:ml-[4px]' : ''}`}>
            <SpeakerVolumeSlider />
          </div>
          <div className={`flex items-center mr-[10px] ml-[13px] ${isRecording ? 'max-[850px]:mr-[3px] max-[850px]:ml-[3px]' : ''}`}>
            <div
              className={`relative w-[30px] h-[28px] cursor-pointer before:absolute before:top-0 before:left-px before:w-[28px] before:h-[28px] before:content-[''] after:absolute after:top-[5px] after:left-[6px] after:w-[18px] after:h-[18px] after:content-[''] after:bg-[url('/channel/recorder.png')] ${isRecording ? "before:bg-[url('/channel/recorder_bg.png')] after:bg-position-[-18px_0]" : 'after:bg-position-[0_0]'}`}
              onClick={handleRecordModeButtonClick}
            />
            <div className={`text-text-color-quaternary ${isRecording ? '' : 'hidden'}`}>{getFormatTimeFromSecond(recordTime)}</div>
          </div>
        </div>
      </div>
    </>
  );
});

ServerPageContent.displayName = 'ServerPageContent';

export default ServerPageContent;
