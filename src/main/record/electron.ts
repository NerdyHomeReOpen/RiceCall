import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import { app, ipcMain, dialog } from 'electron';

import Logger from '@/utils/logger';

import { t } from '@/i18n';

import { createPopup, store } from '@/main/electron';

const UNPACKED_FFMPEG_PATH = ffmpegPath && app.isPackaged ? ffmpegPath.replace('app.asar', 'app.asar.unpacked') : ffmpegPath;
const BINARY_PATH = UNPACKED_FFMPEG_PATH ?? '';

ffmpeg.setFfmpegPath(BINARY_PATH);

function convertWavToMp3AndSave(inputWav: ArrayBuffer, outputMp3: string) {
  const buffer = Buffer.from(inputWav);
  const inputStream = Readable.from(buffer);

  ffmpeg(inputStream)
    .audioCodec('libmp3lame')
    .audioBitrate('320k')
    .save(outputMp3)
    .on('error', () => {
      createPopup('dialogError', 'dialogError', { error: new Error('system:convert-wav-to-mp3-failed') }, true);
    });
}

export function registerRecordHandlers(): void {
  ipcMain.on('save-record', (_, record: ArrayBuffer) => {
    try {
      const outputDirectory = store.get('recordSavePath');

      if (!fs.existsSync(outputDirectory)) {
        fs.mkdirSync(outputDirectory, { recursive: true });
      }

      const format = store.get('recordFormat') === 'mp3' ? 'mp3' : 'wav';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `recording-${timestamp}.${format}`;
      const outputPath = path.join(outputDirectory, fileName);

      if (format === 'mp3') {
        convertWavToMp3AndSave(record, outputPath);
      } else {
        const buffer = Buffer.from(record);
        fs.writeFileSync(outputPath, buffer);
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      new Logger('SYSTEM').error(`Save audio error: ${errorMessage}`);
    }
  });

  ipcMain.handle('select-record-save-path', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: t('select-record-save-path'),
      defaultPath: store.get('recordSavePath'),
      properties: ['openDirectory'],
    });

    if (canceled) return null;
    return filePaths[0] ?? null;
  });
}
