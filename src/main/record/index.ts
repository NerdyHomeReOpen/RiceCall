import { modules } from '@/main/modules';

export const record = {
  // Resolves to false when the file could not be written; the log has the reason.
  save: async (record: ArrayBuffer): Promise<boolean> => {
    return await modules.default.saveRecord(record);
  },
  savePath: {
    select: async (): Promise<string | null> => {
      return await modules.default.selectRecordSavePath();
    },
  },
};
