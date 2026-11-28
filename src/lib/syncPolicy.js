export function getSyncAction({ hasBaseline, localDirty, localTime, remoteTime }) {
  if (!hasBaseline) return 'conflict';
  if (remoteTime > localTime && localDirty) return 'conflict';
  if (remoteTime > localTime) return 'download';
  if (localTime > remoteTime || localDirty) return 'upload';
  return 'synced';
}

export function countItemStates(db) {
  const counts = { packed: 0, unpacked: 0, out: 0 };
  for (const item of db.items || []) {
    if (Object.hasOwn(counts, item.state)) counts[item.state] += 1;
  }
  return counts;
}

export function compareItemCopies(local, remote) {
  const localItems = new Map((local.items || []).map((item) => [item.id, item]));
  const remoteItems = new Map((remote.items || []).map((item) => [item.id, item]));
  const localContainers = new Map((local.containers || []).map((container) => [container.id, container]));
  const remoteContainers = new Map((remote.containers || []).map((container) => [container.id, container]));
  const missingFromLocal = [];
  const missingFromRemote = [];
  const changedState = [];
  const movedContainers = [];

  const containerName = (db, containers, containerId) =>
    containerId
      ? containers.get(containerId)?.name || 'Unknown container'
      : 'Unassigned';

  for (const [id, remoteItem] of remoteItems) {
    if (!localItems.has(id)) {
      missingFromLocal.push({
        id,
        name: remoteItem.name || 'Unnamed item',
      });
    }
  }

  for (const [id, localItem] of localItems) {
    if (!remoteItems.has(id)) {
      missingFromRemote.push({
        id,
        name: localItem.name || 'Unnamed item',
      });
      continue;
    }

    const remoteItem = remoteItems.get(id);
    if (localItem.state !== remoteItem.state) {
      changedState.push({
        id,
        name: localItem.name || remoteItem.name || 'Unnamed item',
        localState: localItem.state,
        remoteState: remoteItem.state,
      });
    }

    if ((localItem.containerId || null) !== (remoteItem.containerId || null)) {
      movedContainers.push({
        id,
        name: localItem.name || remoteItem.name || 'Unnamed item',
        localContainer: containerName(local, localContainers, localItem.containerId),
        remoteContainer: containerName(remote, remoteContainers, remoteItem.containerId),
      });
    }
  }

  return { missingFromLocal, missingFromRemote, changedState, movedContainers };
}
