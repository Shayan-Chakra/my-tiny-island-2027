import type { IslandState } from '../types/island';

const DB_NAME = 'tiny-island-2027-db';
const DB_VERSION = 1;
const STORE_SNAPSHOTS = 'snapshots';

export interface IndexedDbSnapshot {
  key: string;
  updatedAt: number;
  state: IslandState;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveSnapshotToIndexedDb(
  key: string,
  state: IslandState
): Promise<boolean> {
  if (!hasIndexedDb()) return false;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const record: IndexedDbSnapshot = {
        key,
        updatedAt: Date.now(),
        state,
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write error'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadSnapshotFromIndexedDb(
  key: string
): Promise<IndexedDbSnapshot | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openDatabase();
    const result = await new Promise<IndexedDbSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as IndexedDbSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read error'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearIndexedDbSnapshots(): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Best-effort clear
  }
}
