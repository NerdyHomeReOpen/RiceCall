const DEFAULT_PREVIOUS_VOLUME = 50;

// The volume that unmuting goes back to; a saved 0 would leave it muted.
export function getPreviousVolume(key: 'previous-mic-volume' | 'previous-speaker-volume'): number {
  const volume = parseInt(window.localStorage.getItem(key) ?? '');
  return volume > 0 ? volume : DEFAULT_PREVIOUS_VOLUME;
}
