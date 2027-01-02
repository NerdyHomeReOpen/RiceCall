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

import { sendMessage, openUserInfo, openChatHistory } from '@/actions';

import { MEMBER_TEXT_MAX_LENGTH } from '@/shared/limits';

import { SHAKE_COOLDOWN, TEXT_SIZES } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAttachments } from '@/hooks/useAttachments';
import { useLoaded } from '@/hooks/useLoaded';
import { useMessageArea } from '@/hooks/useMessageArea';
import { useAppSelector } from '@/hooks/useStore';
import { useWindowName } from '@/hooks/useWindowName';
import { useDirectMessageAreaContextMenu } from '@/hooks/context-menus/useDirectMessageAreaContextMenu';

import { EmojiNode } from '@/extensions/emoji-node';
import { YouTubeNode, TwitchNode, KickNode } from '@/extensions/embed-node';
import { LineBreak } from '@/extensions/line-break';

import PendingAttachmentList from '@/components/features/pending-attachment-list';
import MessageContent from '@/components/features/message-content';
import BadgeList from '@/components/features/badge-list';
import LevelIcon from '@/components/features/level-icon';
import UnreadMessageAlert from '@/components/features/unread-message-alert';
import SendButton from '@/components/ui/send-button';

import { getDirectMessagePopupId } from '@/utils/direct-message';
import { getEditorHtml, getTextLength } from '@/utils/editor-html';
import { applyChosenStyles } from '@/utils/editor-styles';
import type { ChosenStyles } from '@/utils/editor-styles';

import PersonAvatar from './PersonAvatar';
import PersonHeader from './PersonHeader';

type DirectMessagePopupProps = Types.PopupProps<'directMessage'>;

// The rows above the messages with an icon.
const INFO_ROW_CLASS = "flex shrink-0 items-start h-[25px] pt-[2px] pr-[5px] pl-[10px] [border-image:url('/im/serverin_bkg.png')_7_100_10_fill/7px_100px_10px]";

// Only what the menu offers goes into a message.
function loadChosenStyles(): ChosenStyles {
  const fontSize = localStorage.getItem('dm-font-size');
  const textColor = localStorage.getItem('dm-text-color');
  const isOfferedSize = TEXT_SIZES.some((size) => `${size}px` === fontSize);
  const isOfferedColor = /^#[0-9a-f]{6}$/.test(textColor ?? '');
  return { fontSize: isOfferedSize ? fontSize : null, textColor: isOfferedColor ? textColor : null };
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

const DirectMessagePopup: React.FC<DirectMessagePopupProps> = React.memo(({ id, targetId }) => {
  const { t } = useTranslation();
  const { showContextMenu, showEmojiPicker } = useContextMenu();
  const { items, isPreparing, isSending, add, remove, send, cancel, handlePaste, handleDragOver, handleDrop } = useAttachments();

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
      LineBreak.configure({ isEnterSend: true }),
    ],
    content: '',
    onUpdate: ({ editor }) => setMessageInput(getEditorHtml(editor)),
    immediatelyRender: false,
  });

  const isComposingRef = useRef<boolean>(false);
  const chosenStylesRef = useRef<ChosenStyles>({ fontSize: null, textColor: null });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shakeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      avatarUrl: state.user.data.avatarUrl,
    }),
    shallowEqual,
  );

  const [messageInput, setMessageInput] = useState<string>('');
  const [directMessages, setDirectMessages] = useState<(Types.DirectMessage | Types.PromptMessage)[]>([]);
  const [canShakeWindow, setCanShakeWindow] = useState<boolean>(true);
  const [isNoticeClosed, setIsNoticeClosed] = useState<boolean>(false);
  const textLength = editor ? getTextLength(editor) : 0;
  const isWarning = textLength > MEMBER_TEXT_MAX_LENGTH;
  const friend = friends.find((f) => f.userId === targetId);
  const isFriend = friend?.properties.relationStatus === RelationStatus.Friend;
  const isBlocked = friend?.properties.isBlocked === true;

  // Main Service sends every change of a friend who is not blocked. Of anybody else, what was read for this window is the newest.
  const heldTarget = isFriend && !isBlocked ? friend : null;

  const openedTarget = useLoaded(ipc.api.fetchUser, { userId: targetId }, heldTarget);
  const target = heldTarget ?? openedTarget;

  // Main Service leaves it null unless the friend shares it, so the App does not filter it again.
  const targetCurrentServer = useLoaded(ipc.api.fetchServer, friend?.currentServerId ? { serverId: friend.currentServerId } : null);

  const isOnlineFriend = !!heldTarget && heldTarget.status !== 'offline';
  const badges = target?.badges ?? [];
  const hasAttachments = items.length > 0;
  const canSend = !isWarning && !isPreparing && !isSending && (messageInput.trim().length > 0 || hasAttachments);
  const hasBadges = badges.length > 0;
  useWindowName(target?.name);
  const { messageAreaRef, unreadMessageCount, handleScroll, scrollToEnd } = useMessageArea(directMessages, user.userId);
  const { buildContextMenu: buildMessageAreaContextMenu } = useDirectMessageAreaContextMenu({ messageAreaRef });

  const syncStyles = useCallback(() => {
    const { fontSize = null, color: textColor = null } = editor?.getAttributes('textStyle') ?? {};
    chosenStylesRef.current = { fontSize, textColor };
  }, [editor]);

  const handleMessageAreaContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    const items = buildMessageAreaContextMenu();
    if (!items.some((item) => item.isShown)) return;
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', items);
  };

  const sendInput = async () => {
    if (!canSend || isComposingRef.current) return;
    const deliver = (attachmentIds: string[]) => sendMessage(targetId, { type: 'dm', content: messageInput, attachmentIds });
    if (!(await send(deliver))) return;
    if (editor) applyChosenStyles(editor.chain().setContent(''), chosenStylesRef.current).focus().run();
    syncStyles();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isWarning) return;
    if (isComposingRef.current) return;
    if (e.shiftKey || e.ctrlKey) return;

    if (e.key === 'Enter') {
      e.preventDefault();
      void sendInput();
    }
  };

  const handleSendButtonClick = () => {
    void sendInput();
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
      ipc.socket.send('shakeWindow', { targetId });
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

  const handleCloseNoticeButtonClick = () => {
    setIsNoticeClosed(true);
  };

  const handleTargetAvatarClick = () => {
    openUserInfo(targetId);
  };

  const handleUserAvatarClick = () => {
    openUserInfo(user.userId);
  };

  const handleServerNameClick = () => {
    if (targetCurrentServer) handleServerSelect(targetCurrentServer);
  };

  const handleMessageHistoryButtonClick = () => {
    openChatHistory(targetId);
  };

  const chooseFiles = (accept: string) => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = accept;
    fileInputRef.current.click();
  };

  const handleFileButtonClick = () => {
    chooseFiles('');
  };

  const handlePictureButtonClick = () => {
    chooseFiles('image/*');
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    void add([...(e.target.files ?? [])]);
    e.target.value = '';
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const { left: x, top: y } = e.currentTarget.getBoundingClientRect();
    const { fontSize, textColor } = chosenStylesRef.current;
    const shownFontSize = fontSize ?? `${ipc.systemSettings.fontSize.get()}px`;
    showEmojiPicker(x, y, 'right-top', e.currentTarget, true, shownFontSize, textColor ?? undefined, handleEmojiSelect, handleFontSizeChange, handleTextColorChange);
  };

  useEffect(() => {
    if (!editor) return;
    applyChosenStyles(editor.chain(), loadChosenStyles()).run();
    syncStyles();
    editor.on('selectionUpdate', syncStyles);
  }, [editor, syncStyles]);

  useEffect(() => {
    editor?.setEditable(!isSending, false);
  }, [editor, isSending]);

  // Enter sends what was dropped.
  useEffect(() => {
    if (items.length > 0) editor?.commands.focus();
  }, [editor, items.length]);

  useEffect(() => {
    const unsubscribe = ipc.directMessages.onReceive(getDirectMessagePopupId(targetId), (events) => {
      setDirectMessages((prev) => [...prev, ...events.map((item) => item.message)]);
      if (events.some((item) => item.event === 'shakeWindow')) shakeBody();
    });

    return () => unsubscribe();
  }, [targetId]);

  return (
    <div className="popup-wrapper direct-message" onDragOver={handleDragOver} onDropCapture={handleDrop}>
      <input ref={fileInputRef} name="attachments" type="file" className="hidden" multiple onChange={handleFileInputChange} />
      <PersonHeader id={id} userId={user.userId} targetId={targetId} target={target} isFriend={isFriend} isBlocked={isBlocked} isSending={isSending} onFileButtonClick={handleFileButtonClick} />
      <div className="relative flex flex-1 flex-col min-h-0">
        <div className="absolute inset-x-0 -top-px h-[50px] bg-card-background [border-image:url('/im/jianbian_bkg.png')_18_10_2_fill/18px_10px_2px]" />
        <div className="relative flex flex-1 min-h-0 [border-image:url('/im/normal_bkg.png')_23_10_10_fill/23px_10px_10px]">
          <div className="flex shrink-0 flex-col justify-between w-[140px] pt-[10px] px-[10px] pb-[11px]">
            <div className="flex flex-col gap-[5px]">
              <PersonAvatar avatarUrl={target?.avatarUrl} alt="target_avatar" isGray={!isOnlineFriend} onClick={handleTargetAvatarClick} />
              {target && target.vip > 0 && <div className={`vip-icon-big vip-${target.vip} h-[16px] ml-[8px]`} />}
              <div className="flex w-[120px] min-h-[65px] pl-[8px]">
                {target && <LevelIcon level={target.level} xp={target.xp} requiredXp={target.requiredXp} />}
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
            {user.userId && !isOnlineFriend && !isNoticeClosed && (
              <div className="flex shrink-0 gap-[5px] items-start min-h-[28px] pt-[10px] px-[5px] pb-[2px] text-text-color-secondary">
                <div className="flex-1 min-w-0 leading-[16px]">{t(isFriend && !isBlocked ? 'non-online-message' : 'non-friend-message')}</div>
                <button
                  type="button"
                  className="shrink-0 w-[11px] h-[10px] mt-[2px] cursor-pointer bg-transparent bg-[url('/im/FileClose.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-11px_0]"
                  aria-label={t('close')}
                  data-tooltip={t('close')}
                  onClick={handleCloseNoticeButtonClick}
                />
              </div>
            )}
            {target?.isVerified && (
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
              <UnreadMessageAlert unreadMessageCount={unreadMessageCount} onAlertClick={scrollToEnd} />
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
                disabled={isSending}
              />
              <button
                type="button"
                className="message-tool-button before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/ScreenShot.png')]"
                onClick={handlePictureButtonClick}
                disabled={isSending}
              />
              <button
                type="button"
                className="message-tool-button before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/im/Nudge.png')]"
                onClick={handleShakeWindowButtonClick}
                disabled={!isFriend || isBlocked || !canShakeWindow}
              />
              <button
                type="button"
                className="message-tool-button gap-[5px] w-auto h-[24px] px-[4px] ml-auto text-text-toolbar hover:text-text-color-secondary before:shrink-0 before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/im/history.png')]"
                onClick={handleMessageHistoryButtonClick}
              >
                {t('message-history')}
              </button>
            </div>
            <PendingAttachmentList items={items} isSending={isSending} onRemove={remove} />
            <div className="flex shrink-0 gap-[5px] h-[91px] py-[3px] pr-[10px] [border-image:url('/im/input_bkg.png')_10_fill/10px]">
              <EditorContent
                editor={editor}
                placeholder={t('input-message')}
                className={`block flex-1 min-w-0 px-[8px] py-[5px] overflow-auto resize-none [&_div]:h-full markdown-content break-all ${isWarning ? 'border! border-text-warning!' : 'border-none!'}`}
                onPasteCapture={handlePaste}
                onKeyDown={handleInputKeyDown}
                onCompositionStart={handleInputCompositionStart}
                onCompositionEnd={handleInputCompositionEnd}
                maxLength={MEMBER_TEXT_MAX_LENGTH}
              />
              <SendButton className="self-center mr-[-2px]" isDisabled={!canSend} onClick={handleSendButtonClick} onCancel={isSending ? cancel : undefined} />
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
