export type LoadGuard<Update> = {
  // Resolves to null when cancel() or a later load made the answer outdated.
  load: <Result>(read: () => Promise<Result>) => Promise<{ result: Result; updates: Update[] } | null>;
  record: (...updates: Update[]) => void;
  cancel: () => void;
};

// An answer may be older than the updates that arrived while it was on its way, so they come with it and are applied to it once more.
export function createLoadGuard<Update>(): LoadGuard<Update> {
  let updatesDuringLoad: Update[] | null = null;

  return {
    load: async (read) => {
      const updates: Update[] = [];
      updatesDuringLoad = updates;
      const result = await read();
      if (updatesDuringLoad !== updates) return null;
      updatesDuringLoad = null;
      return { result, updates };
    },
    record: (...updates) => {
      updatesDuringLoad?.push(...updates);
    },
    cancel: () => {
      updatesDuringLoad = null;
    },
  };
}
