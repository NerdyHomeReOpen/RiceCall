import Logger from '@/utils/logger';

const DOWNLOAD_START_LIMIT_MS = 60_000;

export async function saveRecord(record: ArrayBuffer): Promise<boolean> {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([record]));
    a.download = `recording-${timestamp}.wav`;
    a.click();

    // Some browsers read the file only after the click has ended.
    setTimeout(() => URL.revokeObjectURL(a.href), DOWNLOAD_START_LIMIT_MS);

    return true;
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('RECORD').error(`Saving the recording failed: ${errorMessage}`);
    return false;
  }
}

export async function selectRecordSavePath(): Promise<null> {
  new Logger('RECORD').info(`Select record save path only available in desktop version`);
  return null;
}
