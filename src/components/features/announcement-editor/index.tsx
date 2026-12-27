import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Color from '@tiptap/extension-color';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle, FontSize, FontFamily } from '@tiptap/extension-text-style';

import * as ipc from '@/main/ipc';

import { openAlertDialog } from '@/actions';

import { DEFAULT_FONT_SIZE, FONT_LIST, MAX_FILE_SIZE } from '@/constants';

import { useContextMenu } from '@/providers/ContextMenu';

import MarkdownContent from '@/components/features/markdown-content';

import { EmojiNode } from '@/extensions/emoji-node';
import { YouTubeNode, TwitchNode, KickNode } from '@/extensions/embed-node';
import { ImageNode } from '@/extensions/image-node';
import { LineBreak } from '@/extensions/line-break';

import { getEditorHtml } from '@/utils/editor-html';
import { fromTags } from '@/utils/tag-converter';
import { showFailure } from '@/utils/show-failure';

interface AnnouncementEditorProps {
  announcement: string;
  showPreview?: boolean;
  onChange: (value: string) => void;
  targetServerId?: string;
  targetChannelId?: string;
}

const AnnouncementEditor: React.FC<AnnouncementEditorProps> = React.memo(({ announcement, showPreview = false, onChange, targetServerId, targetChannelId }) => {
  const { t } = useTranslation();
  const { showColorPicker, showEmojiPicker, showEmbedLinkInput } = useContextMenu();

  const editor = useEditor({
    extensions: [StarterKit, Color, TextAlign.configure({ types: ['paragraph', 'heading'] }), TextStyle, FontFamily, FontSize, EmojiNode, YouTubeNode, TwitchNode, KickNode, ImageNode, LineBreak],
    content: fromTags(announcement),
    onUpdate: ({ editor }) => onChange(getEditorHtml(editor)),
    immediatelyRender: false,
  });

  const isUploadingRef = useRef(false);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isTextAlignLeft, setIsTextAlignLeft] = useState(false);
  const [isTextAlignCenter, setIsTextAlignCenter] = useState(false);
  const [isTextAlignRight, setIsTextAlignRight] = useState(false);
  const [fontSize, setFontSize] = useState(`${DEFAULT_FONT_SIZE}px`);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [textColor, setTextColor] = useState('#000000');

  const syncStyles = useCallback(() => {
    setIsBold(editor?.isActive('bold') || false);
    setIsItalic(editor?.isActive('italic') || false);
    setIsUnderline(editor?.isActive('underline') || false);
    setIsTextAlignLeft(editor?.isActive({ textAlign: 'left' }) || false);
    setIsTextAlignCenter(editor?.isActive({ textAlign: 'center' }) || false);
    setIsTextAlignRight(editor?.isActive({ textAlign: 'right' }) || false);
    setFontSize(editor?.getAttributes('textStyle').fontSize || `${DEFAULT_FONT_SIZE}px`);
    setFontFamily(editor?.getAttributes('textStyle').fontFamily || 'Arial');
    setTextColor(editor?.getAttributes('textStyle').color || '#000000');
  }, [editor]);

  const handleFontFamilyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const fontFamily = e.target.value;
    editor?.chain().setFontFamily(fontFamily).focus().run();
    setFontFamily(fontFamily);
    syncStyles();
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const fontSize = e.target.value;
    editor?.chain().setFontSize(fontSize).focus().run();
    setFontSize(fontSize);
    syncStyles();
  };

  const handleTextAlignLeftClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().setTextAlign('left').focus().run();
    setIsTextAlignLeft(editor?.isActive({ textAlign: 'left' }) || false);
    syncStyles();
  };

  const handleTextAlignCenterClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().setTextAlign('center').focus().run();
    setIsTextAlignCenter(editor?.isActive({ textAlign: 'center' }) || false);
    syncStyles();
  };

  const handleTextAlignRightClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().setTextAlign('right').focus().run();
    setIsTextAlignRight(editor?.isActive({ textAlign: 'right' }) || false);
    syncStyles();
  };

  const handleBoldClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().toggleBold().focus().run();
    setIsBold(editor?.isActive('bold') || false);
    syncStyles();
  };

  const handleItalicClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().toggleItalic().focus().run();
    setIsItalic(editor?.isActive('italic') || false);
    syncStyles();
  };

  const handleUnderlineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    editor?.chain().toggleUnderline().focus().run();
    setIsUnderline(editor?.isActive('underline') || false);
    syncStyles();
  };

  const handleTextColorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();

    showColorPicker(x, y, 'right-bottom', (color) => {
      editor?.chain().setColor(color).focus().run();
      setTextColor(color);
      syncStyles();
    });
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();

    showEmojiPicker(x, y, 'right-bottom', e.currentTarget as HTMLElement, false, undefined, undefined, (code) => {
      editor?.chain().insertEmoji({ code }).focus().run();
      syncStyles();
    });
  };

  const handleEmbedLinkInputClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();

    showEmbedLinkInput(x, y, 'right-bottom', (linkUrl) => {
      const isYouTube = linkUrl.trim().includes('youtube.com/');
      const isTwitch = linkUrl.trim().includes('twitch.tv/');
      const isKick = linkUrl.trim().includes('kick.com/');

      if (isYouTube) {
        const videoId = linkUrl.trim().split('/watch?v=')[1].split('&')[0];

        if (videoId && videoId.match(/^[\w-]+$/)) {
          editor?.chain().insertYouTube(videoId).focus().run();
          syncStyles();
        }
      } else if (isTwitch) {
        const username = linkUrl.trim().split('twitch.tv/')[1].split('&')[0];

        if (username && username.match(/^[\w-]+$/)) {
          editor?.chain().insertTwitch(username).focus().run();
          syncStyles();
        }
      } else if (isKick) {
        const username = linkUrl.trim().split('kick.com/')[1].split('&')[0];

        if (username && username.match(/^[\w-]+$/)) {
          editor?.chain().insertKick(username).focus().run();
          syncStyles();
        }
      }
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData.items;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const image = item.getAsFile();
        if (!image || isUploadingRef.current) return;

        image.arrayBuffer().then((arrayBuffer) => {
          const imageUint8Array = new Uint8Array(arrayBuffer);
          isUploadingRef.current = true;

          if (imageUint8Array.length > MAX_FILE_SIZE) {
            openAlertDialog(t('image-too-large', { '0': '5MB' }), () => {});
            isUploadingRef.current = false;
            return;
          }

          ipc.api.uploadImage({ folder: 'announcement', imageName: `${Date.now()}`, imageUint8Array, targetServerId, targetChannelId }).then((result) => {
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

  useEffect(() => {
    editor?.on('selectionUpdate', syncStyles);
  }, [editor, syncStyles]);

  return (
    <div className="input-box flex-1 min-h-0">
      {!showPreview ? (
        <div className="flex flex-col w-full border border-border">
          <div className="relative flex flex-wrap items-center gap-[8px] p-[4px]">
            <div className="select-box">
              <select value={fontFamily} onChange={handleFontFamilyChange}>
                {FONT_LIST.map((font) => (
                  <option key={font.value} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="select-box">
              <select value={fontSize} onChange={handleFontSizeChange}>
                {Array.from({ length: 17 }, (_, i) => (
                  <option key={i} value={`${i + 8}px`}>
                    {i + 8}px
                  </option>
                ))}
              </select>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isTextAlignLeft ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleTextAlignLeftClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path
                  fillRule="evenodd"
                  d="M2 12.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m0-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m0-3a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m0-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5"
                />
              </svg>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isTextAlignCenter ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleTextAlignCenterClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path
                  fillRule="evenodd"
                  d="M4 12.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m-2-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m2-3a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m-2-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5"
                />
              </svg>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isTextAlignRight ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleTextAlignRightClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path
                  fillRule="evenodd"
                  d="M6 12.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m-4-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m4-3a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m-4-3a.5.5 0 0 1 .5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5"
                />
              </svg>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isBold ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleBoldClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M8.21 13c2.106 0 3.412-1.087 3.412-2.823 0-1.306-.984-2.283-2.324-2.386v-.055a2.176 2.176 0 0 0 1.852-2.14c0-1.51-1.162-2.46-3.014-2.46H3.843V13zM5.908 4.674h1.696c.963 0 1.517.451 1.517 1.244 0 .834-.629 1.32-1.73 1.32H5.908V4.673zm0 6.788V8.598h1.73c1.217 0 1.88.492 1.88 1.415 0 .943-.643 1.449-1.832 1.449H5.907z" />
              </svg>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isItalic ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleItalicClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M7.991 11.674 9.53 4.455c.123-.595.246-.71 1.347-.807l.11-.52H7.211l-.11.52c1.06.096 1.128.212 1.005.807L6.57 11.674c-.123.595-.246.71-1.346.806l-.11.52h3.774l.11-.52c-1.06-.095-1.129-.211-1.006-.806z" />
              </svg>
            </div>
            <div
              className={`flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus ${isUnderline ? 'text-text-inverse bg-popup-tab-active border-button-primary-border' : 'hover:bg-hover active:bg-selected'}`}
              onClick={handleUnderlineClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M5.313 3.136h-1.23V9.54c0 2.105 1.47 3.623 3.917 3.623s3.917-1.518 3.917-3.623V3.136h-1.23v6.323c0 1.49-.978 2.57-2.687 2.57s-2.687-1.08-2.687-2.57zM12.5 15h-9v-1h9z" />
              </svg>
            </div>
            <div
              className="flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus hover:bg-hover active:bg-selected"
              onClick={handleTextColorClick}
            >
              <div className="w-[16px] h-[16px] rounded-[2px]" style={{ backgroundColor: textColor || '#FFFFFF' }} />
            </div>
            <div
              className="flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus hover:bg-hover active:bg-selected"
              onClick={handleEmojiPickerClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16" />
                <path d="M4.285 9.567a.5.5 0 0 1 .683.183A3.5 3.5 0 0 0 8 11.5a3.5 3.5 0 0 0 3.032-1.75.5.5 0 1 1 .866.5A4.5 4.5 0 0 1 8 12.5a4.5 4.5 0 0 1-3.898-2.25.5.5 0 0 1 .183-.683M7 6.5C7 7.328 6.552 8 6 8s-1-.672-1-1.5S5.448 5 6 5s1 .672 1 1.5m4 0c0 .828-.448 1.5-1 1.5s-1-.672-1-1.5S9.448 5 10 5s1 .672 1 1.5" />
              </svg>
            </div>
            <div
              className="flex items-center justify-center h-[26px] px-[4px] text-text-color cursor-pointer bg-background border border-border rounded-[3px] focus:shadow-focus hover:bg-hover active:bg-selected"
              onClick={handleEmbedLinkInputClick}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                <path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z" />
              </svg>
            </div>
          </div>
          <EditorContent editor={editor} className="editable-markdown-container markdown-content break-all border-0 border-t border-t-border" onPaste={handlePaste} maxLength={1000} />
        </div>
      ) : (
        <div className="editable-markdown-container">
          <MarkdownContent markdownText={announcement} />
        </div>
      )}
    </div>
  );
});

AnnouncementEditor.displayName = 'AnnouncementEditor';

export default AnnouncementEditor;
