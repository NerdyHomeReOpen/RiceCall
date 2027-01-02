import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import { app, ipcMain, dialog } from 'electron';
import { t } from 'i18next';

import Logger from '@/utils/logger';

import { store } from '@/main/electron';

const UNPACKED_FFMPEG_PATH = ffmpegPath && app.isPackaged ? ffmpegPath.replace('app.asar', 'app.asar.unpacked') : ffmpegPath;
const BINARY_PATH = UNPACKED_FFMPEG_PATH ?? '';

ffmpeg.setFfmpegPath(BINARY_PATH);

function convertWavToMp3(wav: Buffer, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(Readable.from(wav))
      .audioCodec('libmp3lame')
      .audioBitrate('320k')
      .on('end', () => resolve())
      .on('error', (e: Error, _stdout: string | null, stderr: string | null) => reject(new Error(`${e.message}\n${stderr ?? ''}`)))
      .save(outputPath);
  });
}

export function registerRecordHandlers(): void {
  ipcMain.handle('save-record', async (_, record: ArrayBuffer): Promise<boolean> => {
    const outputDirectory = store.get('recordSavePath');
    const format = store.get('recordFormat') === 'mp3' ? 'mp3' : 'wav';
    const outputPath = path.join(outputDirectory, `recording-${new Date().toISOString().replace(/[:.]/g, '-')}.${format}`);

    try {
      await fs.promises.mkdir(outputDirectory, { recursive: true });
      const wav = Buffer.from(record);

      if (format === 'mp3') await convertWavToMp3(wav, outputPath);
      else await fs.promises.writeFile(outputPath, wav);

      return true;
    } catch (e) {
      new Logger('RECORD').error(`Saving the recording failed: ${e instanceof Error ? e.message : String(e)}`);

      // Half a file is of no use, and the recording is saved again as another one.
      await fs.promises.rm(outputPath, { force: true }).catch(() => {});

      return false;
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
