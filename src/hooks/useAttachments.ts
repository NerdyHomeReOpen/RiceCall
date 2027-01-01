import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ApiResult } from '@/shared/http';
import { ATTACHMENT_MAX_COUNT, ATTACHMENT_MAX_SIZE_BYTES } from '@/shared/limits';

import * as ipc from '@/main/ipc';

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
  // In percent.
  progress: number;
};

export type Attachments = {
  items: PendingAttachment[];
  isPreparing: boolean;
  isSending: boolean;
  add: (files: File[]) => Promise<void>;
  remove: (id: number) => void;
  send: (deliver: (attachmentIds: string[]) => Promise<ApiResult<null>>) => Promise<boolean>;
  cancel: () => void;
  handlePaste: (e: React.ClipboardEvent) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
};

// The page sends a file itself: the browser reads it from the disk bit by bit, tells how far it is and can stop. Resolves with the status, 0 without an answer.
function uploadFile(url: string, file: Blob, signal: AbortSignal, onProgress: (percent: number) => void): Promise<number> {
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

  const update = useCallback((next: PendingAttachment[]) => {
    for (const { id, previewUrl } of itemsRef.current) if (previewUrl && !next.some((kept) => kept.id === id)) URL.revokeObjectURL(previewUrl);
    itemsRef.current = next;
    setItems(next);
  }, []);

  const edit = useCallback((id: number, change: Partial<PendingAttachment>) => update(itemsRef.current.map((item) => (item.id === id ? { ...item, ...change } : item))), [update]);

  const add = useCallback(
    async (files: File[]) => {
      if (abortRef.current) return;
      const refusals = new Set<string>();
      setPreparingCount((count) => count + 1);

      // One after another, since a large picture takes much memory.
      for (const file of files) {
        const prepared = await prepareAttachment(file);

        if ('refusal' in prepared) {
          refusals.add(prepared.refusal);
          continue;
        }

        if (itemsRef.current.length >= ATTACHMENT_MAX_COUNT) {
          refusals.add('attachment-limit-exceeded');
          break;
        }

        const { isPicture, ...kept } = prepared;
        update([...itemsRef.current, { ...kept, id: ++lastIdRef.current, previewUrl: isPicture ? URL.createObjectURL(kept.file) : null, registration: null, status: 'waiting', progress: 0 }]);
      }

      setPreparingCount((count) => count - 1);
      if (refusals.size === 0) return;
      const limits: Record<string, string | number> = { 'attachment-too-large': getFormatFileSize(ATTACHMENT_MAX_SIZE_BYTES), 'attachment-limit-exceeded': ATTACHMENT_MAX_COUNT };
      ipc.popup.open('dialogAlert', 'dialogAlert', { text: [...refusals].map((refusal) => t(refusal, { 0: limits[refusal] })).join('\n\n') });
    },
    [update, t],
  );

  const remove = useCallback(
    (id: number) => {
      if (!abortRef.current) update(itemsRef.current.filter((item) => item.id !== id));
    },
    [update],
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

        unregistered.forEach(({ id }, index) => edit(id, { registration: result.data[index] }));
      }

      // Several at once would take the bandwidth of the voice.
      for (const { id, file, registration, status } of itemsRef.current) {
        if (status === 'uploaded' || !registration) continue;
        if (signal.aborted) return false;
        edit(id, { status: 'uploading', progress: 0 });
        const answer = await uploadFile(registration.uploadUrl, file, signal, (progress) => edit(id, { progress }));

        if (answer === 200) {
          edit(id, { status: 'uploaded', progress: 100 });
          continue;
        }

        // An address that refuses the file will not take it later either, and without an answer it still can.
        edit(id, { status: signal.aborted ? 'waiting' : 'failed', progress: 0, registration: answer === 0 ? registration : null });

        if (!signal.aborted) ipc.popup.open('dialogError', 'dialogError', { message: 'attachment-upload-failed' });
        return false;
      }

      return !signal.aborted;
    },
    [edit],
  );

  // Resolves with whether the message was sent. Until then everything stays as it is.
  const send = useCallback(
    async (deliver: (attachmentIds: string[]) => Promise<ApiResult<null>>): Promise<boolean> => {
      if (abortRef.current) return false;
      const abort = new AbortController();
      abortRef.current = abort;
      setIsSending(true);

      try {
        if (!(await upload(abort.signal))) return false;
        const result = await deliver(itemsRef.current.flatMap(({ registration }) => registration?.attachmentId ?? []));

        if (result.ok) {
          update([]);
          return true;
        }

        // Without an answer the message may have arrived, and the same files cannot be sent with a second one.
        if (result.error.status === 0) showFailure(result.error);
        else update(itemsRef.current.map((item) => ({ ...item, registration: null, status: 'waiting', progress: 0 })));

        return false;
      } finally {
        abortRef.current = null;
        setIsSending(false);
      }
    },
    [upload, update],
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
