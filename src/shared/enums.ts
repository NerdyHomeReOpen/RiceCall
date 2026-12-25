// Copied from RiceCallBlueprint/shared/enums.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
export enum Permission {
  Guest = 1,
  Member = 2,
  ChannelMod = 3,
  ChannelAdmin = 4,
  ServerAdmin = 5,
  ServerOwner = 6,
  Staff = 7,
  SuperAdmin = 8,
}

export enum RelationStatus {
  Stranger = 0,
  Pending = 1,
  Friend = 2,
}

// A queue entry at Direct or below holds the mic without a time limit and survives clearQueue.
export enum QueuePosition {
  Direct = -1,
  Default = 0,
}
