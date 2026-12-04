import { useCallback, useEffect, useMemo, useState, type MutableRefObject } from 'react';
import type {
  FighterPack,
  MainSection,
  MoveId,
  MoveVideoClipInfo,
  TrainingSettings,
} from '../types/boxing';
import {
  createFighterPack,
  deleteFighterPack,
  deleteMoveVideoClip,
  exportFighterPackBundle,
  importFighterPackBundle,
  listFighterPacks,
  loadPackVideoClips,
  revokePackClipUrls,
  saveMoveVideoClip,
  updateMoveClipTrim,
} from '../utils/fighterVideoDb';

interface UseVideoFighterPacksOptions {
  settings: Pick<TrainingSettings, 'lang' | 'activeVideoPackId'>;
  settingsRef: MutableRefObject<TrainingSettings>;
  updateSettings: (patch: Partial<TrainingSettings>) => void;
  showFlash: (text: string, tone: 'success' | 'danger' | 'neutral') => void;
  onActivateArenaSection: (section: MainSection) => void;
}

/**
 * Manages IndexedDB custom video fighter packs, per-move video clips,
 * trim metadata, multi-clip splitter saving, and .rpbox bundle import/export.
 */
export function useVideoFighterPacks({
  settings,
  settingsRef,
  updateSettings,
  showFlash,
  onActivateArenaSection,
}: UseVideoFighterPacksOptions) {
  const [fighterPacks, setFighterPacks] = useState<FighterPack[]>([]);
  const [packClips, setPackClips] = useState<Partial<Record<MoveId, MoveVideoClipInfo>>>({});
  const [packTransferStatus, setPackTransferStatus] = useState<string | null>(null);

  const activePack = useMemo(
    () => fighterPacks.find((p) => p.id === settings.activeVideoPackId) ?? fighterPacks[0] ?? null,
    [fighterPacks, settings.activeVideoPackId]
  );

  // Load IndexedDB fighter packs on mount
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let packs = await listFighterPacks();
        if (packs.length === 0) {
          const defPack = await createFighterPack('الملاكم الأساسي / Pro Boxer');
          packs = [defPack];
        }
        if (!alive) return;
        setFighterPacks(packs);
        if (
          !settingsRef.current.activeVideoPackId ||
          !packs.some((p) => p.id === settingsRef.current.activeVideoPackId)
        ) {
          updateSettings({ activeVideoPackId: packs[0].id });
        }
      } catch {
        // IndexedDB blocked in private mode
      }
    })();
    return () => {
      alive = false;
    };
  }, [settingsRef, updateSettings]);

  // Load video clip URLs whenever active pack changes
  const activePackId = activePack?.id ?? null;
  useEffect(() => {
    if (!activePackId) return;
    let alive = true;
    let loadedClips: Partial<Record<MoveId, MoveVideoClipInfo>> = {};
    loadPackVideoClips(activePackId)
      .then((clips) => {
        if (!alive) {
          revokePackClipUrls(clips);
          return;
        }
        loadedClips = clips;
        setPackClips((prev) => {
          revokePackClipUrls(prev);
          return clips;
        });
      })
      .catch(() => {});

    return () => {
      alive = false;
      revokePackClipUrls(loadedClips);
    };
  }, [activePackId]);

  const handleCreatePack = useCallback(
    async (name: string) => {
      const created = await createFighterPack(name);
      setFighterPacks((prev) => [...prev, created]);
      updateSettings({ activeVideoPackId: created.id, fighterSource: 'video' });
      showFlash(
        settings.lang === 'ar' ? `تم إنشاء الحزمة: ${name}` : `Created: ${name}`,
        'success'
      );
    },
    [settings.lang, showFlash, updateSettings]
  );

  const handleDeletePack = useCallback(
    async (packId: string) => {
      await deleteFighterPack(packId);
      setFighterPacks((prev) => {
        const next = prev.filter((p) => p.id !== packId);
        if (settings.activeVideoPackId === packId && next.length > 0) {
          updateSettings({ activeVideoPackId: next[0].id });
        }
        return next;
      });
    },
    [settings.activeVideoPackId, updateSettings]
  );

  const handleUploadMoveClip = useCallback(
    async (moveId: MoveId, file: File) => {
      if (!activePack) return;
      const saved = await saveMoveVideoClip(activePack.id, moveId, file);
      setPackClips((prev) => {
        const old = prev[moveId];
        if (old?.url) URL.revokeObjectURL(old.url);
        return { ...prev, [moveId]: saved };
      });
      updateSettings({ fighterSource: 'video' });
      showFlash(
        settings.lang === 'ar' ? 'تم حفظ فيديو الحركة بنجاح!' : 'Move video saved!',
        'success'
      );
    },
    [activePack, settings.lang, showFlash, updateSettings]
  );

  const handleDeleteMoveClip = useCallback(
    async (moveId: MoveId) => {
      if (!activePack) return;
      await deleteMoveVideoClip(activePack.id, moveId);
      setPackClips((prev) => {
        const copy = { ...prev };
        if (copy[moveId]?.url) URL.revokeObjectURL(copy[moveId]!.url);
        delete copy[moveId];
        return copy;
      });
    },
    [activePack]
  );

  const handleUpdateMoveClipTrim = useCallback(
    async (moveId: MoveId, trimStartSec: number, trimEndSec?: number) => {
      if (!activePack) return;
      await updateMoveClipTrim(activePack.id, moveId, trimStartSec, trimEndSec);
      setPackClips((prev) => {
        const existing = prev[moveId];
        if (!existing) return prev;
        return {
          ...prev,
          [moveId]: {
            ...existing,
            trimStartSec,
            trimEndSec,
            updatedAt: Date.now(),
          },
        };
      });
      showFlash(
        settingsRef.current.lang === 'ar' ? 'تم حفظ قصّ الفيديو!' : 'Clip trim saved!',
        'success'
      );
    },
    [activePack, settingsRef, showFlash]
  );

  const handleExportPack = useCallback(async () => {
    if (!activePack) return;
    setPackTransferStatus(
      settings.lang === 'ar' ? 'جارٍ تجهيز ملف الحزمة...' : 'Exporting fighter pack...'
    );
    try {
      const { blob, clipCount } = await exportFighterPackBundle(activePack);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activePack.name.replace(/[^\w\u0600-\u06FF-]+/g, '_')}.rpbox`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setPackTransferStatus(
        settings.lang === 'ar'
          ? `تم تصدير ${clipCount} فيديو بنجاح!`
          : `Exported ${clipCount} clips!`
      );
    } catch {
      setPackTransferStatus(
        settings.lang === 'ar' ? 'تعذر تصدير الحزمة' : 'Export failed'
      );
    }
  }, [activePack, settings.lang]);

  const handleImportPack = useCallback(
    async (file: File) => {
      setPackTransferStatus(
        settings.lang === 'ar' ? 'جارٍ استيراد الحزمة...' : 'Importing fighter pack...'
      );
      try {
        const { pack, clipCount } = await importFighterPackBundle(file);
        setFighterPacks((prev) => [...prev, pack]);
        updateSettings({ activeVideoPackId: pack.id, fighterSource: 'video' });
        setPackTransferStatus(
          settings.lang === 'ar'
            ? `تم استيراد "${pack.name}" (${clipCount} فيديو)!`
            : `Imported "${pack.name}" (${clipCount} clips)!`
        );
      } catch {
        setPackTransferStatus(
          settings.lang === 'ar'
            ? 'ملف حزمة غير صالح (.rpbox)'
            : 'Invalid fighter pack file (.rpbox)'
        );
      }
    },
    [settings.lang, updateSettings]
  );

  const handleSaveSplitSegments = useCallback(
    async (
      file: File,
      segments: { moveId: MoveId; startSec: number; endSec: number }[],
      activateVideoAfter: boolean
    ): Promise<number> => {
      let targetPackId = activePack?.id ?? null;
      if (!targetPackId) {
        const created = await createFighterPack(
          settingsRef.current.lang === 'ar' ? 'ملاكمي المقسّم' : 'My Split Fighter'
        );
        setFighterPacks((prev) => [...prev, created]);
        targetPackId = created.id;
        updateSettings({ activeVideoPackId: created.id });
      }
      const added: Partial<Record<MoveId, MoveVideoClipInfo>> = {};
      for (const seg of segments) {
        const info = await saveMoveVideoClip(
          targetPackId,
          seg.moveId,
          file,
          seg.startSec,
          seg.endSec
        );
        added[seg.moveId] = info;
      }
      setPackClips((prev) => ({ ...prev, ...added }));
      if (activateVideoAfter) {
        updateSettings({ fighterSource: 'video', activeVideoPackId: targetPackId });
        onActivateArenaSection('arena');
      }
      return segments.length;
    },
    [activePack, onActivateArenaSection, settingsRef, updateSettings]
  );

  return {
    fighterPacks,
    activePack,
    packClips,
    packTransferStatus,
    handleCreatePack,
    handleDeletePack,
    handleUploadMoveClip,
    handleDeleteMoveClip,
    handleUpdateMoveClipTrim,
    handleExportPack,
    handleImportPack,
    handleSaveSplitSegments,
  };
}
