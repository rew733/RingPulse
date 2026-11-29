import type { FighterPack, MoveId, MoveVideoClipInfo } from '../types/boxing';

const DB_NAME = 'RingPulseVideoFighters_v1';
const DB_VERSION = 1;
const STORE_PACKS = 'packs';
const STORE_CLIPS = 'clips';

interface StoredClipRecord {
  key: string; // `${packId}::${moveId}`
  packId: string;
  moveId: MoveId;
  blob: Blob;
  fileName: string;
  mimeType: string;
  updatedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PACKS)) {
        db.createObjectStore(STORE_PACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CLIPS)) {
        const store = db.createObjectStore(STORE_CLIPS, { keyPath: 'key' });
        store.createIndex('byPack', 'packId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listFighterPacks(): Promise<FighterPack[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, 'readonly');
      const req = tx.objectStore(STORE_PACKS).getAll();
      req.onsuccess = () => {
        const rows = (req.result as FighterPack[]) || [];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function createFighterPack(name: string): Promise<FighterPack> {
  const db = await openDb();
  const pack: FighterPack = {
    id: `pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'ملاكمي المخصص',
    createdAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PACKS, 'readwrite');
    tx.objectStore(STORE_PACKS).put(pack);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return pack;
}

export async function renameFighterPack(packId: string, name: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PACKS, 'readwrite');
    const store = tx.objectStore(STORE_PACKS);
    const getReq = store.get(packId);
    getReq.onsuccess = () => {
      const existing = getReq.result as FighterPack | undefined;
      if (existing) {
        existing.name = name.trim() || existing.name;
        store.put(existing);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteFighterPack(packId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PACKS, STORE_CLIPS], 'readwrite');
    tx.objectStore(STORE_PACKS).delete(packId);
    const clipStore = tx.objectStore(STORE_CLIPS);
    const idx = clipStore.index('byPack');
    const cursorReq = idx.openCursor(IDBKeyRange.only(packId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveMoveVideoClip(
  packId: string,
  moveId: MoveId,
  file: File
): Promise<MoveVideoClipInfo> {
  const db = await openDb();
  const record: StoredClipRecord = {
    key: `${packId}::${moveId}`,
    packId,
    moveId,
    blob: file,
    fileName: file.name,
    mimeType: file.type || 'video/mp4',
    updatedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readwrite');
    tx.objectStore(STORE_CLIPS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return {
    moveId,
    url: URL.createObjectURL(file),
    fileName: file.name,
    updatedAt: record.updatedAt,
  };
}

export async function deleteMoveVideoClip(packId: string, moveId: MoveId): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readwrite');
    tx.objectStore(STORE_CLIPS).delete(`${packId}::${moveId}`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadPackVideoClips(
  packId: string
): Promise<Partial<Record<MoveId, MoveVideoClipInfo>>> {
  try {
    const db = await openDb();
    const records: StoredClipRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CLIPS, 'readonly');
      const idx = tx.objectStore(STORE_CLIPS).index('byPack');
      const req = idx.getAll(IDBKeyRange.only(packId));
      req.onsuccess = () => resolve((req.result as StoredClipRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    const result: Partial<Record<MoveId, MoveVideoClipInfo>> = {};
    for (const rec of records) {
      result[rec.moveId] = {
        moveId: rec.moveId,
        url: URL.createObjectURL(rec.blob),
        fileName: rec.fileName,
        updatedAt: rec.updatedAt,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function revokePackClipUrls(clips: Partial<Record<MoveId, MoveVideoClipInfo>>) {
  Object.values(clips).forEach((clip) => {
    if (clip?.url) {
      try {
        URL.revokeObjectURL(clip.url);
      } catch {
        // ignore
      }
    }
  });
}
