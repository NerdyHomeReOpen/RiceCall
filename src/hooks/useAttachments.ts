import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ApiResult } from '@/shared/http';
import { ATTACHMENT_MAX_COUNT, ATTACHMENT_MAX_SIZE_BYTES } from '@/shared/limits';

import * as ipc from '@/main/ipc';

import type { AttachmentRefusal } from '@/utils/attachment';
import { getTransferredFiles, prepareAttachment } from '@/utils/attachment';
import { getFormatFileSize } from '@/utils/language';
import { showFailure } from '@/utils/show-failure';

export type PendingAttachment = {
  id: number;
  file: Blob;
  fileName: string;
  // Only for a picture.
  previewUrl: string | null;
  // Where Main Service takes the file, once it is registered there.
  registration: { attachmentId: string; uploadUrl: string } | null;
  status: 'waiting' | 'uploading' | 'uploaded' | 'failed';
  progressPercent: number;
};

// A message in a channel is answered with null.
type DeliveryResult = ApiResult<{ isDelivered: boolean } | null>;

export type Attachments = {
  items: PendingAttachment[];
  isPreparing: boolean;
  isSending: boolean;
  add: (files: File[]) => Promise<void>;
  remove: (id: number) => void;
  send: (deliver: (attachmentIds: string[]) => Promise<DeliveryResult>, onReturned: () => void) => Promise<boolean>;
  cancel: () => void;
  handlePaste: (e: React.ClipboardEvent) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
};

// Whether the message goes back to its writer. Without an answer it does not, since it may have arrived.
function isReturned(result: DeliveryResult): boolean {
  return result.ok ? result.data?.isDelivered === false : result.error.status !== 0;
}

// The page sends a file itself: the browser reads it from the disk bit by bit, tells how far it is and can stop. Resolves with the status, 0 without an answer.
function uploadFile(url: string, file: Blob, signal: AbortSignal, onProgress: (progressPercent: number) => void): Promise<number> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.floor((loaded / total) * 100));
    request.onloadend = () => resolve(request.status);
    signal.addEventListener('abort', () => request.abort());
    request.open('PUT', url);
    request.send(file);
  });
}

export function useAttachments(): Attachments {
  const { t } = useTranslation();
  const [items, setItems] = useState<PendingAttachment[]>([]);
  const [preparingCount, setPreparingCount] = useState<number>(0);
  const [isSending, setIsSending] = useState<boolean>(false);
  const lastIdRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  // What is added and uploaded follows one another without a render in between, so the list itself has to be current at once.
  const itemsRef = useRef<PendingAttachment[]>([]);

  const replaceItems = useCallback((next: PendingAttachment[]) => {
    for (const { id, previewUrl } of itemsRef.current) if (previewUrl && !next.some((kept) => kept.id === id)) URL.revokeObjectURL(previewUrl);
    itemsRef.current = next;
    setItems(next);
  }, []);

  const editItem = useCallback((id: number, change: Partial<PendingAttachment>) => replaceItems(itemsRef.current.map((item) => (item.id === id ? { ...item, ...change } : item))), [replaceItems]);

  const add = useCallback(
    async (files: File[]) => {
      if (abortRef.current) return;
      const refusalKeys = new Set<AttachmentRefusal>();
      setPreparingCount((count) => count + 1);

      // One after another, since a large picture takes much memory.
      for (const file of files) {
        const prepared = await prepareAttachment(file);

        if ('refusalKey' in prepared) {
          refusalKeys.add(prepared.refusalKey);
          continue;
        }

        if (itemsRef.current.length >= ATTACHMENT_MAX_COUNT) {
          refusalKeys.add('attachment-limit-exceeded');
          break;
        }

        const { isPicture, ...kept } = prepared;

        replaceItems([
          ...itemsRef.current,
          { ...kept, id: ++lastIdRef.current, previewUrl: isPicture ? URL.createObjectURL(kept.file) : null, registration: null, status: 'waiting', progressPercent: 0 },
        ]);
      }

      setPreparingCount((count) => count - 1);
      if (refusalKeys.size === 0) return;
      const limits: Partial<Record<AttachmentRefusal, string | number>> = { 'attachment-too-large': getFormatFileSize(ATTACHMENT_MAX_SIZE_BYTES), 'attachment-limit-exceeded': ATTACHMENT_MAX_COUNT };
      ipc.popup.open('dialogAlert', 'dialogAlert', { text: [...refusalKeys].map((key) => t(key, { 0: limits[key] })).join('\n\n') });
    },
    [replaceItems, t],
  );

  const remove = useCallback(
    (id: number) => {
      if (!abortRef.current) replaceItems(itemsRef.current.filter((item) => item.id !== id));
    },
    [replaceItems],
  );

  const upload = useCallback(
    async (signal: AbortSignal): Promise<boolean> => {
      const unregistered = itemsRef.current.filter((item) => !item.registration);

      if (unregistered.length > 0) {
        const result = await ipc.api.createAttachments({ files: unregistered.map(({ fileName, file }) => ({ fileName, sizeBytes: file.size })) });

        if (!result.ok) {
          if (!signal.aborted) showFailure(result.error);
          return false;
        }

        unregistered.forEach(({ id }, index) => editItem(id, { registration: result.data[index] }));
      }

      // Several at once would take the bandwidth of the voice.
      for (const { id, file, registration, status } of itemsRef.current) {
        if (status === 'uploaded' || !registration) continue;
        if (signal.aborted) return false;
        editItem(id, { status: 'uploading', progressPercent: 0 });
        const answer = await uploadFile(registration.uploadUrl, file, signal, (progressPercent) => editItem(id, { progressPercent }));

        if (answer === 200) {
          editItem(id, { status: 'uploaded', progressPercent: 100 });
          continue;
        }

        // An address that refuses the file will not take it later either, and without an answer it still can.
        editItem(id, { status: signal.aborted ? 'waiting' : 'failed', progressPercent: 0, registration: answer === 0 ? registration : null });

        if (!signal.aborted) ipc.popup.open('dialogError', 'dialogError', { message: 'attachment-upload-failed' });
        return false;
      }

      return !signal.aborted;
    },
    [editItem],
  );

  // Resolves with whether the message was sent. Until then everything stays as it is. A text alone does not wait for the answer, so `onReturned` takes it back.
  const send = useCallback(
    async (deliver: (attachmentIds: string[]) => Promise<DeliveryResult>, onReturned: () => void): Promise<boolean> => {
      if (abortRef.current) return false;

      if (itemsRef.current.length === 0) {
        void deliver([]).then((result) => {
          if (isReturned(result)) onReturned();
        });

        return true;
      }

      const abort = new AbortController();
      abortRef.current = abort;
      setIsSending(true);

      try {
        if (!(await upload(abort.signal))) return false;
        const result = await deliver(itemsRef.current.flatMap(({ registration }) => registration?.attachmentId ?? []));

        if (isReturned(result)) {
          replaceItems(itemsRef.current.map((item) => ({ ...item, registration: null, status: 'waiting', progressPercent: 0 })));
          return false;
        }

        if (result.ok) {
          replaceItems([]);
          return true;
        }

        // The message may have arrived, and the same files cannot be sent with a second one.
        showFailure(result.error);

        return false;
      } finally {
        abortRef.current = null;
        setIsSending(false);
      }
    },
    [upload, replaceItems],
  );

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const files = getTransferredFiles(e.clipboardData);
      if (files.length === 0) return;
      e.preventDefault();
      void add(files);
    },
    [add],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      void add(getTransferredFiles(e.dataTransfer));
    },
    [add],
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      for (const { previewUrl } of itemsRef.current) if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const isPreparing = preparingCount > 0;

  return useMemo(
    () => ({ items, isPreparing, isSending, add, remove, send, cancel, handlePaste, handleDragOver, handleDrop }),
    [items, isPreparing, isSending, add, remove, send, cancel, handlePaste, handleDragOver, handleDrop],
  );
}
