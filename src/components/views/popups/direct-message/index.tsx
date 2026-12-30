import React, { useCallback, useEffect, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { Trans, useTranslation } from 'react-i18next';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Color from '@tiptap/extension-color';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle, FontSize, FontFamily } from '@tiptap/extension-text-style';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { sendMessage, openUserInfo, openChatHistory, openAlertDialog } from '@/actions';

import { MAX_FILE_SIZE, MAX_INPUT_LENGTH, SHAKE_COOLDOWN } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector } from '@/hooks/useStore';
import { useDirectMessageAreaContextMenu } from '@/hooks/context-menus/useDirectMessageAreaContextMenu';

import { EmojiNode } from '@/extensions/emoji-node';
import { YouTubeNode, TwitchNode, KickNode } from '@/extensions/embed-node';
import { ImageNode } from '@/extensions/image-node';
import { LineBreak } from '@/extensions/line-break';

import MessageContent from '@/components/features/message-content';
import BadgeList from '@/components/features/badge-list';
import LevelIcon from '@/components/features/level-icon';
import UnreadMessageAlert from '@/components/features/unread-message-alert';
import SendButton from '@/components/ui/send-button';

import { getDirectMessagePopupId } from '@/utils/direct-message';
import { getEditorHtml } from '@/utils/editor-html';
import { applyChosenStyles } from '@/utils/editor-styles';
import type { ChosenStyles } from '@/utils/editor-styles';
import { showFailure } from '@/utils/show-failure';

import PersonAvatar from './PersonAvatar';
import PersonHeader from './PersonHeader';

type DirectMessagePopupProps = Types.PopupProps<'directMessage'>;

// The rows above the messages with an icon.
const INFO_ROW_CLASS = "flex shrink-0 items-start h-[25px] pt-[2px] pr-[5px] pl-[10px] [border-image:url('/im/serverin_bkg.png')_7_100_10_fill/7px_100px_10px]";

function getIsNearBottom(messageArea: HTMLDivElement | null): boolean {
  return !messageArea || messageArea.scrollHeight - messageArea.scrollTop - messageArea.clientHeight <= 100;
}

function shakeBody(): void {
  const start = performance.now();

  const shake = (time: number) => {
    const elapsed = time - start;

    if (elapsed > 500) {
      document.body.style.transform = 'translate(0, 0)';
      return;
    }

    const x = Math.round((Math.random() - 0.5) * 10);
    const y = Math.round((Math.random() - 0.5) * 10);
    document.body.style.transform = `translate(${x}px, ${y}px)`;
    requestAnimationFrame(shake);
  };

  requestAnimationFrame(shake);
}

const DirectMessagePopup: React.FC<DirectMessagePopupProps> = React.memo(({ id, target }) => {
  const { t } = useTranslation();
  const { showContextMenu, showEmojiPicker } = useContextMenu();

  const editor = useEditor({
    extensions: [
      StarterKit,
      Color,
      TextAlign.configure({ types: ['paragraph', 'heading'] }),
      TextStyle,
      FontFamily,
      FontSize,
      EmojiNode,
      YouTubeNode,
      TwitchNode,
      KickNode,
      ImageNode,
      LineBreak.configure({ isEnterSend: true }),
    ],
    content: '',
    onUpdate: ({ editor }) => setMessageInput(getEditorHtml(editor)),
    immediatelyRender: false,
  });

  const isUploadingRef = useRef<boolean>(false);
  const isComposingRef = useRef<boolean>(false);
  const chosenStylesRef = useRef<ChosenStyles>({ fontSize: null, textColor: null });
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shakeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messageCountRef = useRef<number>(0);
  const wasAtBottomRef = useRef<boolean>(true);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      avatarUrl: state.user.data.avatarUrl,
    }),
    shallowEqual,
  );

  const [messageInput, setMessageInput] = useState<string>('');
  const [targetCurrentServer, setTargetCurrentServer] = useState<Types.Server | null>(null);
  const [directMessages, setDirectMessages] = useState<(Types.DirectMessage | Types.PromptMessage)[]>([]);
  const [canShakeWindow, setCanShakeWindow] = useState<boolean>(true);
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);
  const [isNoticeClosed, setIsNoticeClosed] = useState<boolean>(false);
  const textLength = editor?.getText().length || 0;
  const isWarning = textLength > MAX_INPUT_LENGTH;
  const canSend = !isWarning && messageInput.trim().length > 0;
  const friend = friends.find((f) => f.userId === target.userId);
  const hasRelation = !!friend;
  const isFriend = friend?.properties.relationStatus === RelationStatus.Friend;
  const isBlocked = friend?.properties.isBlocked === true;

  // Main Service leaves it null unless the friend shares it, so the App does not filter it again.
  const targetCurrentServerId = friend?.currentServerId ?? null;

  const isOffline = target.status === 'offline';
  const isOnlineFriend = isFriend && !isOffline;
  const hasVip = target.vip > 0;
  const badges = target.badges;
  const hasBadges = badges.length > 0;
  const { buildContextMenu: buildMessageAreaContextMenu } = useDirectMessageAreaContextMenu({ messageAreaRef });

  const syncStyles = useCallback(() => {
    const { fontSize = null, color: textColor = null } = editor?.getAttributes('textStyle') ?? {};
    chosenStylesRef.current = { fontSize, textColor };
  }, [editor]);

  const scrollToBottom = useCallback(() => {
    if (!messageAreaRef.current) return;
    messageAreaRef.current.scrollTo({ top: messageAreaRef.current.scrollHeight, behavior: 'smooth' });
    setIsAtBottom(true);
  }, []);

  const handleMessageAreaContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    const items = buildMessageAreaContextMenu();
    if (!items.some((item) => item.isShown)) return;
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', items);
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData.items;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const image = item.getAsFile();
        if (!image || isUploadingRef.current) return;

        image.arrayBuffer().then((arrayBuffer) => {
          const imageUint8Array = new Uint8Array(arrayBuffer);
          isUploadingRef.current = true;

          if (imageUint8Array.length > MAX_FILE_SIZE) {
            openAlertDialog('image-too-large', { '0': '5MB' }, () => {});
            isUploadingRef.current = false;
            return;
          }

          ipc.api.uploadImage({ folder: 'message', imageName: `${Date.now()}`, imageUint8Array }).then((result) => {
            if (!result.ok) {
              showFailure(result.error);
            } else if (result.data) {
              editor?.chain().insertImage({ src: result.data.imageUrl, alt: image.name }).focus().run();
              syncStyles();
            }

            isUploadingRef.current = false;
          });
        });
      }
    }
  };

  const sendInput = () => {
    if (!canSend || isComposingRef.current) return;
    sendMessage(target.userId, { type: 'dm', content: messageInput });
    if (editor) applyChosenStyles(editor.chain().setContent(''), chosenStylesRef.current).focus().run();
    syncStyles();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isWarning) return;
    if (isComposingRef.current) return;
    if (e.shiftKey || e.ctrlKey) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      sendInput();
    }
  };

  const handleSendButtonClick = () => {
    sendInput();
  };

  const handleInputCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleInputCompositionEnd = () => {
    isComposingRef.current = false;
  };

  const handleEmojiSelect = (code: string) => {
    if (editor) applyChosenStyles(editor.chain().insertEmoji({ code }), chosenStylesRef.current).focus().run();
    syncStyles();
  };

  const handleFontSizeChange = (size: string) => {
    chosenStylesRef.current.fontSize = size;
    editor?.chain().setFontSize(size).focus().run();
    syncStyles();
    localStorage.setItem('dm-font-size', size);
  };

  const handleTextColorChange = (color: string) => {
    chosenStylesRef.current.textColor = color;
    editor?.chain().setColor(color).focus().run();
    syncStyles();
    localStorage.setItem('dm-text-color', color);
  };

  const handleShakeWindowButtonClick = () => {
    if (shakeTimeoutRef.current) return;

    if (isFriend) {
      ipc.socket.send('shakeWindow', { targetId: target.userId });
    } else {
      setDirectMessages((prev) => [...prev, { type: 'warn', content: t('non-friend-warning-message'), sentAt: Date.now(), parameter: {}, contentMetadata: {} }]);
    }

    setCanShakeWindow(false);

    shakeTimeoutRef.current = setTimeout(() => {
      setCanShakeWindow(true);
      shakeTimeoutRef.current = null;
    }, SHAKE_COOLDOWN);
  };

  const handleServerSelect = (server: Types.Server) => {
    ipc.server.select({ serverDisplayId: server.specialId || server.displayId, serverId: server.serverId, sentAt: Date.now() });
  };

  const handleScroll = () => {
    if (!messageAreaRef.current) return;
    setIsAtBottom(getIsNearBottom(messageAreaRef.current));
  };

  const handleUnreadMessageAlertClick = () => {
    scrollToBottom();
  };

  const handleCloseNoticeButtonClick = () => {
    setIsNoticeClosed(true);
  };

  const handleTargetAvatarClick = () => {
    openUserInfo(target.userId);
  };

  const handleUserAvatarClick = () => {
    openUserInfo(user.userId);
  };

  const handleServerNameClick = () => {
    if (targetCurrentServer) handleServerSelect(targetCurrentServer);
  };

  const handleMessageHistoryButtonClick = () => {
    openChatHistory(target.userId);
  };

  const handleScreenShotButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isUploadingRef.current) return;
    e.target.value = '';

    file.arrayBuffer().then((arrayBuffer) => {
      const imageUint8Array = new Uint8Array(arrayBuffer);
      isUploadingRef.current = true;

      if (imageUint8Array.length > MAX_FILE_SIZE) {
        openAlertDialog('image-too-large', { '0': '5MB' }, () => {});
        isUploadingRef.current = false;
        return;
      }

      ipc.api.uploadImage({ folder: 'message', imageName: `${Date.now()}`, imageUint8Array }).then((result) => {
        if (!result.ok) {
          showFailure(result.error);
        } else if (result.data) {
          editor?.chain().insertImage({ src: result.data.imageUrl, alt: file.name }).focus().run();
          syncStyles();
        }

        isUploadingRef.current = false;
      });
    });
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const { left: x, top: y } = e.currentTarget.getBoundingClientRect();
    const { fontSize, textColor } = chosenStylesRef.current;
    const shownFontSize = fontSize ?? `${ipc.systemSettings.fontSize.get()}px`;
    showEmojiPicker(x, y, 'right-top', e.currentTarget, true, shownFontSize, textColor ?? undefined, handleEmojiSelect, handleFontSizeChange, handleTextColorChange);
  };

  useEffect(() => {
    editor?.on('selectionUpdate', syncStyles);
  }, [editor, syncStyles]);

  useEffect(() => {
    if (!targetCurrentServerId) {
      setTargetCurrentServer(null);
      return;
    }

    ipc.api.fetchServer({ serverId: targetCurrentServerId }).then((result) => {
      if (result.ok && result.data) setTargetCurrentServer(result.data);
    });
  }, [targetCurrentServerId]);

  // A person who is not in the list may only not have been read yet, and markStranger replaces whatever relation there is. So Main Service is asked first.
  useEffect(() => {
    if (hasRelation || !user.userId) return;
    let isCurrent = true;

    ipc.api.fetchFriend({ userId: user.userId, targetId: target.userId }).then((result) => {
      if (isCurrent && result.ok && !result.data) ipc.socket.send('markStranger', { targetId: target.userId });
    });

    return () => {
      isCurrent = false;
    };
  }, [hasRelation, user.userId, target.userId]);

  useEffect(() => {
    const newCount = directMessages.length - messageCountRef.current;
    messageCountRef.current = directMessages.length;
    if (!messageAreaRef.current || newCount === 0) return;
    const lastMessage = directMessages[directMessages.length - 1];

    // Several messages at once can be higher than the distance that counts as near, so for them the position before they came decides.
    const isBottom = getIsNearBottom(messageAreaRef.current) || (newCount > 1 && wasAtBottomRef.current);

    if (lastMessage.type !== 'dm' || lastMessage.sender.userId === user.userId) {
      setTimeout(() => scrollToBottom(), 50);
    } else if (isBottom) {
      setTimeout(() => scrollToBottom(), 50);
    } else {
      setUnreadMessageCount((prev) => prev + newCount);
    }
  }, [directMessages, user.userId, scrollToBottom]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') scrollToBottom();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scrollToBottom]);

  useEffect(() => {
    if (isAtBottom) setUnreadMessageCount(0);
  }, [isAtBottom]);

  useEffect(() => {
    const unsubscribe = ipc.directMessages.onReceive(getDirectMessagePopupId(target.userId), (events) => {
      wasAtBottomRef.current = getIsNearBottom(messageAreaRef.current);
      setDirectMessages((prev) => [...prev, ...events.map((item) => item.message)]);
      if (events.some((item) => item.event === 'shakeWindow')) shakeBody();
    });

    return () => unsubscribe();
  }, [target.userId]);

  return (
    <div className="popup-wrapper direct-message">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileInputChange} />
      <PersonHeader id={id} userId={user.userId} target={target} isFriend={isFriend} isBlocked={isBlocked} />
      <div className="relative flex flex-1 flex-col min-h-0">
        <div className="absolute inset-x-0 -top-px h-[50px] bg-card-background [border-image:url('/im/jianbian_bkg.png')_18_10_2_fill/18px_10px_2px]" />
        <div className="relative flex flex-1 min-h-0 [border-image:url('/im/normal_bkg.png')_23_10_10_fill/23px_10px_10px]">
          <div className="flex shrink-0 flex-col justify-between w-[140px] pt-[10px] px-[10px] pb-[11px]">
            <div className="flex flex-col gap-[5px]">
              <PersonAvatar avatarUrl={target.avatarUrl} alt="target_avatar" isGray={!isOnlineFriend} onClick={handleTargetAvatarClick} />
              {hasVip && <div className={`vip-icon-big vip-${target.vip} h-[16px] ml-[8px]`} />}
              <div className="flex w-[120px] min-h-[65px] pl-[8px]">
                <LevelIcon level={target.level} xp={target.xp} requiredXp={target.requiredXp} />
                {hasBadges && (
                  <>
                    <div className="shrink-0 w-px h-[14px] mr-[5px] ml-[7px] bg-[url('/im/vsplitter.png')]" />
                    <BadgeList badges={badges} position="left-bottom" direction="right-bottom" maxDisplay={13} isGridLayout={true} />
                  </>
                )}
              </div>
            </div>
            <PersonAvatar avatarUrl={user.avatarUrl} alt="user_avatar" onClick={handleUserAvatarClick} />
          </div>
          <div className="shrink-0 w-px mt-[2px] bg-message-window-line" />
          <div className="flex flex-1 flex-col min-w-0">
            {isOnlineFriend && targetCurrentServer && (
              <div className={`${INFO_ROW_CLASS} gap-[7px]`}>
                <div className="shrink-0 w-[12px] h-[12px] mt-[3px] bg-[url('/im/server_in.png')] bg-no-repeat" />
                <div className="mr-[60px] truncate leading-[20px] cursor-pointer hover:underline" onClick={handleServerNameClick}>
                  {targetCurrentServer.name}
                </div>
              </div>
            )}
            {!isOnlineFriend && !isNoticeClosed && (
              <div className="flex shrink-0 gap-[5px] items-start min-h-[28px] pt-[10px] px-[5px] pb-[2px] text-text-color-secondary">
                <div className="flex-1 min-w-0 leading-[16px]">{t(isFriend ? 'non-online-message' : 'non-friend-message')}</div>
                <button
                  type="button"
                  className="shrink-0 w-[11px] h-[10px] mt-[2px] cursor-pointer bg-transparent bg-[url('/im/FileClose.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-11px_0]"
                  aria-label={t('close')}
                  data-tooltip={t('close')}
                  onClick={handleCloseNoticeButtonClick}
                />
              </div>
            )}
            {target.isVerified && (
              <div className={`${INFO_ROW_CLASS} gap-[5px]`}>
                <div className="shrink-0 w-[17px] h-[16px] mt-px [image-rendering:auto] bg-[url('/official.svg')] bg-no-repeat bg-center bg-cover" />
                <div dir="auto" className="truncate leading-[20px] text-text-color-quaternary">
                  <Trans t={t} i18nKey="official-user" components={[<span key="staff" className="ms-[6.7px] text-text-official" />]} />
                </div>
              </div>
            )}
            <div
              ref={messageAreaRef}
              className="flex flex-1 flex-col min-h-0 mt-[10px] ml-[5px] px-[5px] overflow-x-hidden overflow-y-scroll"
              onScroll={handleScroll}
              onContextMenu={handleMessageAreaContextMenu}
            >
              <MessageContent messages={directMessages} />
              <div className="min-h-[10px]" />
              <UnreadMessageAlert unreadMessageCount={unreadMessageCount} onAlertClick={handleUnreadMessageAlertClick} />
            </div>
            <div className="flex shrink-0 gap-[5px] h-[26px] pt-[2px] pr-[10px] pl-[8px] [border-image:url('/im/font-bar.png')_1_2_1_300_fill/1px_2px_1px_300px]">
              <button
                type="button"
                className="message-tool-button before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/FontButton.png')]"
                aria-label={t('font')}
                data-tooltip={t('font')}
                disabled
              />
              <button
                type="button"
                className="message-tool-button before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/FaceButton.png')]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleEmojiPickerClick}
              />
              <button type="button" className="message-tool-button before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/ScreenShot.png')]" onClick={handleScreenShotButtonClick} />
              <button
                type="button"
                className="message-tool-button before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/im/Nudge.png')]"
                onClick={handleShakeWindowButtonClick}
                disabled={!isFriend || !canShakeWindow}
              />
              <button
                type="button"
                className="message-tool-button gap-[5px] w-auto h-[24px] px-[4px] ml-auto text-text-toolbar hover:text-text-color-secondary before:shrink-0 before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/im/history.png')]"
                onClick={handleMessageHistoryButtonClick}
              >
                {t('message-history')}
              </button>
            </div>
            <div className="flex shrink-0 gap-[5px] h-[91px] py-[3px] pr-[10px] [border-image:url('/im/input_bkg.png')_10_fill/10px]">
              <EditorContent
                editor={editor}
                placeholder={t('input-message')}
                className={`block flex-1 min-w-0 px-[8px] py-[5px] overflow-auto resize-none [&_div]:h-full markdown-content break-all ${isWarning ? 'border! border-text-warning!' : 'border-none!'}`}
                onPaste={handleInputPaste}
                onKeyDown={handleInputKeyDown}
                onCompositionStart={handleInputCompositionStart}
                onCompositionEnd={handleInputCompositionEnd}
                maxLength={MAX_INPUT_LENGTH}
              />
              <SendButton className="self-center mr-[-2px]" isDisabled={!canSend} onClick={handleSendButtonClick} />
            </div>
            <div className="shrink-0 h-[26px] bg-[url('/im/textad_bkg.png')] bg-size-[100%_100%]" />
          </div>
        </div>
      </div>
    </div>
  );
});

DirectMessagePopup.displayName = 'DirectMessagePopup';

export default DirectMessagePopup;
