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
  trimStartSec?: number;
  trimEndSec?: number;
  updatedAt: number;
}

export function inferClipMimeType(fileName: string, mimeType?: string): string {
  if (mimeType) return mimeType;
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  return 'video/mp4';
}

export function isAnimatedImageClip(mimeType?: string, fileName?: string): boolean {
  const m = (mimeType || '').toLowerCase();
  const n = (fileName || '').toLowerCase();
  return (
    m === 'image/gif' ||
    m === 'image/webp' ||
    m.startsWith('image/') ||
    n.endsWith('.gif') ||
    n.endsWith('.webp')
  );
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
  file: File,
  trimStartSec?: number,
  trimEndSec?: number
): Promise<MoveVideoClipInfo> {
  const db = await openDb();
  const resolvedMime = inferClipMimeType(file.name, file.type);
  const cleanStart =
    trimStartSec !== undefined && Number.isFinite(trimStartSec)
      ? Math.max(0, Number(trimStartSec.toFixed(2)))
      : undefined;
  const cleanEnd =
    trimEndSec !== undefined && Number.isFinite(trimEndSec) && trimEndSec > 0
      ? Math.max((cleanStart ?? 0) + 0.08, Number(trimEndSec.toFixed(2)))
      : undefined;
  const record: StoredClipRecord = {
    key: `${packId}::${moveId}`,
    packId,
    moveId,
    blob: file,
    fileName: file.name,
    mimeType: resolvedMime,
    trimStartSec: cleanStart,
    trimEndSec: cleanEnd,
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
    mimeType: resolvedMime,
    isAnimatedImage: isAnimatedImageClip(resolvedMime, file.name),
    trimStartSec: cleanStart,
    trimEndSec: cleanEnd,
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

export async function updateMoveClipTrim(
  packId: string,
  moveId: MoveId,
  trimStartSec: number,
  trimEndSec?: number
): Promise<void> {
  const db = await openDb();
  const key = `${packId}::${moveId}`;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readwrite');
    const store = tx.objectStore(STORE_CLIPS);
    const getReq = store.get(key);
    getReq.onsuccess = () => {
      const existing = getReq.result as StoredClipRecord | undefined;
      if (existing) {
        existing.trimStartSec = Math.max(0, Number(trimStartSec.toFixed(2)));
        existing.trimEndSec =
          trimEndSec !== undefined && Number.isFinite(trimEndSec) && trimEndSec > 0
            ? Math.max(existing.trimStartSec + 0.08, Number(trimEndSec.toFixed(2)))
            : undefined;
        existing.updatedAt = Date.now();
        store.put(existing);
      }
    };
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
      const resolvedMime = inferClipMimeType(rec.fileName, rec.mimeType);
      result[rec.moveId] = {
        moveId: rec.moveId,
        url: URL.createObjectURL(rec.blob),
        fileName: rec.fileName,
        mimeType: resolvedMime,
        isAnimatedImage: isAnimatedImageClip(resolvedMime, rec.fileName),
        trimStartSec: rec.trimStartSec,
        trimEndSec: rec.trimEndSec,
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

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'video/mp4' });
}

interface ExportedPackPayload {
  format: 'ringpulse-video-pack-v1';
  packName: string;
  exportedAt: number;
  clips: {
    moveId: MoveId;
    fileName: string;
    mimeType: string;
    trimStartSec?: number;
    trimEndSec?: number;
    dataBase64: string;
  }[];
}

export async function exportFighterPackBundle(pack: FighterPack): Promise<{
  blob: Blob;
  clipCount: number;
}> {
  const db = await openDb();
  const records: StoredClipRecord[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLIPS, 'readonly');
    const idx = tx.objectStore(STORE_CLIPS).index('byPack');
    const req = idx.getAll(IDBKeyRange.only(pack.id));
    req.onsuccess = () => resolve((req.result as StoredClipRecord[]) || []);
    req.onerror = () => reject(req.error);
  });

  const clips: ExportedPackPayload['clips'] = [];
  for (const rec of records) {
    const dataBase64 = await blobToBase64(rec.blob);
    clips.push({
      moveId: rec.moveId,
      fileName: rec.fileName,
      mimeType: rec.mimeType || 'video/mp4',
      trimStartSec: rec.trimStartSec,
      trimEndSec: rec.trimEndSec,
      dataBase64,
    });
  }

  const payload: ExportedPackPayload = {
    format: 'ringpulse-video-pack-v1',
    packName: pack.name,
    exportedAt: Date.now(),
    clips,
  };

  return {
    blob: new Blob([JSON.stringify(payload)], { type: 'application/json' }),
    clipCount: clips.length,
  };
}

export async function importFighterPackBundle(
  file: File
): Promise<{ pack: FighterPack; clipCount: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<ExportedPackPayload>;
  if (parsed.format !== 'ringpulse-video-pack-v1' || !Array.isArray(parsed.clips)) {
    throw new Error('Invalid RingPulse fighter pack file');
  }

  const pack = await createFighterPack(parsed.packName || 'Imported Fighter Pack');
  const db = await openDb();

  let imported = 0;
  for (const clip of parsed.clips) {
    if (!clip.moveId || !clip.dataBase64) continue;
    const blob = base64ToBlob(clip.dataBase64, clip.mimeType || 'video/mp4');
    const record: StoredClipRecord = {
      key: `${pack.id}::${clip.moveId}`,
      packId: pack.id,
      moveId: clip.moveId,
      blob,
      fileName: clip.fileName || `${clip.moveId}.mp4`,
      mimeType: clip.mimeType || 'video/mp4',
      trimStartSec: clip.trimStartSec,
      trimEndSec: clip.trimEndSec,
      updatedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CLIPS, 'readwrite');
      tx.objectStore(STORE_CLIPS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    imported++;
  }

  return { pack, clipCount: imported };
}
