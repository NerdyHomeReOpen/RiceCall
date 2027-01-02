import React, { useCallback, useEffect, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Color from '@tiptap/extension-color';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle, FontSize, FontFamily } from '@tiptap/extension-text-style';

import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { sendChannelMessage } from '@/actions';

import * as Store from '@/store';

import { MEMBER_TEXT_MAX_LENGTH } from '@/shared/limits';

import { useContextMenu } from '@/providers/ContextMenu';

import type { Attachments } from '@/hooks/useAttachments';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';

import PendingAttachmentList from '@/components/features/pending-attachment-list';
import SendButton from '@/components/ui/send-button';

import { EmojiNode } from '@/extensions/emoji-node';
import { YouTubeNode, TwitchNode, KickNode } from '@/extensions/embed-node';
import { LineBreak } from '@/extensions/line-break';

import { getEditorHtml, getTextLength } from '@/utils/editor-html';
import { putBackDraft } from '@/utils/editor-draft';
import { applyChosenStyles } from '@/utils/editor-styles';
import type { ChosenStyles } from '@/utils/editor-styles';

interface MessageInputBoxProps {
  attachments: Attachments;
}

const MessageInputBox: React.FC<MessageInputBoxProps> = React.memo(({ attachments }) => {
  const { items, isPreparing, isSending, remove, send, cancel, handlePaste } = attachments;
  const { showEmojiPicker } = useContextMenu();
  const dispatch = useAppDispatch();

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: ({ editor }) => (editor.storage as unknown as { placeholder: string }).placeholder }),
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
    onUpdate: ({ editor }) => {
      setMessageInput(getEditorHtml(editor));
      setTextLength(getTextLength(editor));
    },
    immediatelyRender: true,
  });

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
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      properties: state.currentChannel.data.properties,
      guestTextMaxLength: state.currentChannel.data.guestTextMaxLength,
      guestTextGapSeconds: state.currentChannel.data.guestTextGapSeconds,
      guestTextWaitSeconds: state.currentChannel.data.guestTextWaitSeconds,
      forbidText: state.currentChannel.data.forbidText,
      forbidGuestText: state.currentChannel.data.forbidGuestText,
    }),
    shallowEqual,
  );

  const lastMessageTime = useAppSelector((state) => state.ui.lastMessageTimes[state.currentChannel.data.channelId] ?? 0);
  const isComposingRef = useRef<boolean>(false);
  const toldWaitEndTimeRef = useRef<number>(0);
  const chosenStylesRef = useRef<ChosenStyles>({ fontSize: null, textColor: null });
  const [lastJoinChannelTime, setLastJoinChannelTime] = useState<number>(0);
  const [messageInput, setMessageInput] = useState<string>('');
  const [textLength, setTextLength] = useState<number>(0);
  const [isWaiting, setIsWaiting] = useState<boolean>(false);
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const maxLength = effectivePermissionLevel < Permission.Member ? currentChannel.guestTextMaxLength : MEMBER_TEXT_MAX_LENGTH;
  const isCloseToMaxLength = textLength >= maxLength - 100;
  const isWarning = textLength > maxLength;
  const isBlockedByTextMuted = currentChannel.properties.isTextMuted;
  const isBlockedByForbidText = effectivePermissionLevel < Permission.ChannelMod && currentChannel.forbidText;
  const isBlockedByForbidGuestText = effectivePermissionLevel < Permission.Member && currentChannel.forbidGuestText;
  const isDisabled = isBlockedByTextMuted || isBlockedByForbidText || isBlockedByForbidGuestText;
  const hasAttachments = items.length > 0;
  const canSend = !isDisabled && !isWarning && !isPreparing && !isSending && (messageInput.trim().length > 0 || hasAttachments);

  // A guest waits after entering the channel and after each message.
  const waitAfterJoinEndTime = lastJoinChannelTime + currentChannel.guestTextWaitSeconds * 1000;

  const waitAfterMessageEndTime = lastMessageTime + currentChannel.guestTextGapSeconds * 1000;
  const waitEndTime = effectivePermissionLevel < Permission.Member ? Math.max(waitAfterJoinEndTime, waitAfterMessageEndTime) : 0;

  const setStyles = useCallback(() => {
    if (editor) applyChosenStyles(editor.chain(), chosenStylesRef.current).focus().run();
  }, [editor]);

  const handleEmojiSelect = (code: string) => {
    editor?.chain().insertEmoji({ code }).focus().run();
    setStyles();
  };

  const handleFontSizeChange = (size: string) => {
    chosenStylesRef.current.fontSize = size;
    editor?.chain().setFontSize(size).focus().run();
  };

  const handleTextColorChange = (color: string) => {
    chosenStylesRef.current.textColor = color;
    editor?.chain().setColor(color).focus().run();
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSending) return;
    const { left: x, top: y } = e.currentTarget.getBoundingClientRect();
    const { fontSize, textColor } = chosenStylesRef.current;
    const shownFontSize = fontSize ?? `${ipc.systemSettings.fontSize.get()}px`;
    showEmojiPicker(x, y, 'right-top', e.currentTarget as HTMLElement, true, shownFontSize, textColor ?? undefined, handleEmojiSelect, handleFontSizeChange, handleTextColorChange);
  };

  // Once for each wait, however often the guest tries.
  const tellWait = (seconds: number) => {
    if (toldWaitEndTimeRef.current === waitEndTime) return;
    toldWaitEndTimeRef.current = waitEndTime;
    const content = waitEndTime === waitAfterJoinEndTime ? 'message:guest-text-wait-left' : 'message:guest-text-gap-left';
    dispatch(Store.addChannelMessages([{ type: 'warn', content, parameter: { 0: String(seconds) }, contentMetadata: {}, sentAt: Date.now() }]));
  };

  const sendInput = async () => {
    // Measured again, since the timer only decides how the button looks.
    const now = Date.now();

    if (!editor || !canSend || isComposingRef.current) return;

    if (now < waitEndTime) {
      tellWait(Math.ceil((waitEndTime - now) / 1000));
      return;
    }

    const { channelId } = currentChannel;
    const draft = editor.getJSON();

    // The user can go on to another channel during the upload, where the message must not go. Main Service refuses it then.
    const deliver = (attachmentIds: string[]) => sendChannelMessage(currentServer.serverId, channelId, { type: 'general', content: messageInput, attachmentIds });

    const handleRefusal = () => {
      dispatch(Store.setLastMessageTime({ channelId, time: lastMessageTime }));
      putBackDraft(editor, draft);
    };

    if (!(await send(deliver, handleRefusal))) return;
    dispatch(Store.setLastMessageTime({ channelId, time: Date.now() }));
    editor.chain().setContent('').focus().run();
    setStyles();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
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

  useEffect(() => {
    editor?.on('selectionUpdate', setStyles);
  }, [editor, setStyles]);

  useEffect(() => {
    editor?.setEditable(!isSending, false);
  }, [editor, isSending]);

  // Enter sends what was dropped.
  useEffect(() => {
    if (items.length > 0) editor?.commands.focus();
  }, [editor, items.length]);

  useEffect(() => {
    if (currentChannel.channelId) {
      setLastJoinChannelTime(Date.now());
      toldWaitEndTimeRef.current = 0;
    }
  }, [currentChannel.channelId]);

  useEffect(() => {
    const remainingTime = waitEndTime - Date.now();
    setIsWaiting(remainingTime > 0);
    if (remainingTime <= 0) return;
    const timer = setTimeout(() => setIsWaiting(false), remainingTime);
    return () => clearTimeout(timer);
  }, [waitEndTime]);

  return (
    <div className="message-box group/box flex-col" aria-invalid={isWarning}>
      <PendingAttachmentList items={items} isSending={isSending} onRemove={remove} />
      <div className="flex flex-auto items-start w-full min-h-[40px]">
        <div
          className="shrink-0 w-[26px] h-[26px] pt-[4px] pl-[5px] cursor-pointer before:block before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/channel/FaceButton.png')] hover:before:bg-position-[-18px_0] active:before:bg-position-[-36px_0]"
          onMouseDown={handleEmojiPickerClick}
        />
        <EditorContent
          editor={editor}
          className="flex-1 h-full py-[5px] overflow-auto resize-none [&_div]:h-full markdown-content break-all border-none"
          onPasteCapture={handlePaste}
          onKeyDown={handleInputKeyDown}
          onCompositionStart={handleInputCompositionStart}
          onCompositionEnd={handleInputCompositionEnd}
          maxLength={maxLength}
        />
        {/* Its place stays free while it is hidden, so that the lines of a text do not change with the focus. */}
        <SendButton
          className={`mt-[3px] ${hasAttachments ? '' : 'invisible group-focus-within/box:visible'}`}
          isDisabled={!canSend || isWaiting}
          onClick={handleSendButtonClick}
          onCancel={isSending ? cancel : undefined}
        />
      </div>
      {isCloseToMaxLength && (
        <div className="absolute right-[5px] bottom-[3px] text-[12px] text-text-color-senary">
          {textLength}/{maxLength}
        </div>
      )}
    </div>
  );
});

MessageInputBox.displayName = 'MessageInputBox';

export default MessageInputBox;
