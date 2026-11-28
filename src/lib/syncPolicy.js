export function getSyncAction({ hasBaseline, localDirty, localTime, remoteTime }) {
  if (!hasBaseline) return 'conflict';
  if (remoteTime > localTime && localDirty) return 'conflict';
  if (remoteTime > localTime) return 'download';
  if (localTime > remoteTime || localDirty) return 'upload';
  return 'synced';
}
