import Logger from '@/utils/logger';

export async function saveRecord(record: ArrayBuffer): Promise<boolean> {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([record]));
    a.download = `recording-${timestamp}.wav`;
    a.click();
    URL.revokeObjectURL(a.href);
    return true;
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    new Logger('SYSTEM').error(`Save audio error: ${errorMessage}`);
    return false;
  }
}

export async function selectRecordSavePath(): Promise<null> {
  new Logger('SYSTEM').info(`Select record save path only available in desktop version`);
  return null;
}
