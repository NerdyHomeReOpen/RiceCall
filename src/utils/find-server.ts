import type * as Types from '@/types';

// A search also finds groups whose names contain the ID, so a link or a quick entry looks for the group that has it. Most groups have an empty special ID, which is no match for an empty text.
export function findServerByDisplayId<T extends Pick<Types.Server, 'displayId' | 'specialId'>>(servers: T[], displayId: string): T | null {
  if (!displayId) return null;
  return servers.find((server) => server.specialId === displayId || server.displayId === displayId) ?? null;
}
