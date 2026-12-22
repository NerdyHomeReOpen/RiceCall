// The dev channel falls back to the stable one, so a failed check only counts when no channel offers an update.
export async function findUpdate<T extends { isUpdateAvailable: boolean }>(channel: string, check: (channel: string) => Promise<T | null>): Promise<T | null> {
  const channels = channel === 'dev' ? ['dev', 'latest'] : ['latest'];
  let failure: { cause: unknown } | null = null;

  for (const current of channels) {
    try {
      const result = await check(current);
      if (result?.isUpdateAvailable) return result;
    } catch (e) {
      failure ??= { cause: e };
    }
  }

  if (failure) throw failure.cause;
  return null;
}
