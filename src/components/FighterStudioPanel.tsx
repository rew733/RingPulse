import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Box,
  Check,
  Download,
  Film,
  FolderPlus,
  Play,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  FighterPack,
  FighterSource,
  Lang,
  MoveId,
  MoveVideoClipInfo,
} from '../types/boxing';
import { ALL_FIGHTER_SLOTS } from '../data/boxingData';

interface FighterStudioPanelProps {
  lang: Lang;
  fighterSource: FighterSource;
  onSelectFighterSource: (src: FighterSource) => void;
  packs: FighterPack[];
  activePackId: string | null;
  onSelectPack: (packId: string) => void;
  onCreatePack: (name: string) => void;
  onDeletePack: (packId: string) => void;
  packClips: Partial<Record<MoveId, MoveVideoClipInfo>>;
  onUploadMoveClip: (moveId: MoveId, file: File) => void;
  onDeleteMoveClip: (moveId: MoveId) => void;
  onUpdateClipTrim: (moveId: MoveId, trimStartSec: number, trimEndSec?: number) => void;
  videoSyncOffsetMs: number;
  onChangeVideoSyncOffset: (ms: number) => void;
  onExportPack: () => void;
  onImportPack: (file: File) => void;
  packTransferStatus: string | null;
  customModelName: string | null;
  onUploadModel: (file: File) => void;
  onResetModel: () => void;
  modelStatus: string | null;
}

export function FighterStudioPanel({
  lang,
  fighterSource,
  onSelectFighterSource,
  packs,
  activePackId,
  onSelectPack,
  onCreatePack,
  onDeletePack,
  packClips,
  onUploadMoveClip,
  onDeleteMoveClip,
  onUpdateClipTrim,
  videoSyncOffsetMs,
  onChangeVideoSyncOffset,
  onExportPack,
  onImportPack,
  packTransferStatus,
  customModelName,
  onUploadModel,
  onResetModel,
  modelStatus,
}: FighterStudioPanelProps) {
  const [newPackName, setNewPackName] = useState('');
  const [previewMove, setPreviewMove] = useState<MoveId | null>(null);
  const [filterGroup, setFilterGroup] = useState<
    'all' | 'stance' | 'punch' | 'body' | 'defense' | 'footwork'
  >('all');

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [previewDurationSec, setPreviewDurationSec] = useState<number>(0);
  const [trimStartDraft, setTrimStartDraft] = useState<number>(0);
  const [trimEndDraft, setTrimEndDraft] = useState<number>(0);
  const [trimSavedFlash, setTrimSavedFlash] = useState(false);

  const uploadedCount = ALL_FIGHTER_SLOTS.filter((s) => Boolean(packClips[s.id])).length;
  const activePack = packs.find((p) => p.id === activePackId) ?? packs[0] ?? null;

  const filteredSlots =
    filterGroup === 'all'
      ? ALL_FIGHTER_SLOTS
      : ALL_FIGHTER_SLOTS.filter((s) => s.group === filterGroup);

  const previewClip = previewMove ? packClips[previewMove] : undefined;

  // Sync trim draft sliders whenever user opens a new clip preview
  useEffect(() => {
    setPreviewDurationSec(0);
    setTrimSavedFlash(false);
    if (previewClip) {
      setTrimStartDraft(previewClip.trimStartSec ?? 0);
      setTrimEndDraft(previewClip.trimEndSec ?? 0);
    } else {
      setTrimStartDraft(0);
      setTrimEndDraft(0);
    }
  }, [previewMove, previewClip?.url]);

  // Loop preview video strictly inside [trimStartDraft, trimEndDraft] so user sees the exact trimmed punch!
  useEffect(() => {
    if (!previewMove || !previewClip || previewClip.isAnimatedImage) return;
    let rafId = 0;
    const enforceLoop = () => {
      const v = previewVideoRef.current;
      if (v && !v.paused && Number.isFinite(v.duration) && v.duration > 0.05) {
        const endBound =
          trimEndDraft > trimStartDraft + 0.08 ? Math.min(v.duration, trimEndDraft) : v.duration;
        if (v.currentTime < trimStartDraft - 0.02 || v.currentTime >= endBound - 0.02) {
          try {
            v.currentTime = trimStartDraft;
          } catch {
            // ignore
          }
        }
      }
      rafId = window.requestAnimationFrame(enforceLoop);
    };
    rafId = window.requestAnimationFrame(enforceLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [previewMove, previewClip, trimStartDraft, trimEndDraft]);

  const handleAddPack = () => {
    const trimmed = newPackName.trim();
    if (!trimmed) return;
    onCreatePack(trimmed);
    setNewPackName('');
  };

  const handleClipInput = (moveId: MoveId) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadMoveClip(moveId, file);
    }
    e.target.value = '';
  };

  const handleModelFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadModel(file);
    }
    e.target.value = '';
  };

  const handleSaveTrim = () => {
    if (!previewMove) return;
    const effectiveEnd =
      previewDurationSec > 0 && trimEndDraft > trimStartDraft + 0.08 && trimEndDraft < previewDurationSec - 0.03
        ? trimEndDraft
        : undefined;
    onUpdateClipTrim(previewMove, trimStartDraft, effectiveEnd);
    setTrimSavedFlash(true);
    window.setTimeout(() => setTrimSavedFlash(false), 1400);
  };

  const handleResetTrim = () => {
    if (!previewMove) return;
    setTrimStartDraft(0);
    setTrimEndDraft(previewDurationSec);
    onUpdateClipTrim(previewMove, 0, undefined);
    setTrimSavedFlash(true);
    window.setTimeout(() => setTrimSavedFlash(false), 1200);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Step 1: Choose Active Fighter Source */}
      <section className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            {lang === 'ar'
              ? '01. اختر مصدر الملاكم في الحلبة والاسبارنج'
              : '01. Active Fighter Visual Source'}
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            {lang === 'ar'
              ? 'بدّل بضغطة واحدة بين حزمة فيديوهاتك الحقيقية، المجسم 3D المدمج، أو ملف FBX/GLB خارجي. تتكيف سرعة الفيديوهات وقصّها تلقائياً مع سرعة النطق.'
              : 'Switch instantly between your custom video fighter pack, built-in 3D boxer, or imported FBX/GLB model. Video speed & trim adapt automatically to speech.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onSelectFighterSource('video')}
            className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
              fighterSource === 'video'
                ? 'bg-[#DC2626]/15 border-[#DC2626] text-white'
                : 'bg-[#161B26] border-white/[0.08] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            <div className="flex items-center justify-between">
              <Film className="w-5 h-5 text-[#F59E0B]" />
              {fighterSource === 'video' && <Check className="w-4 h-4 text-[#10B981]" />}
            </div>
            <div className="text-sm font-bold mt-2">
              {lang === 'ar' ? 'ملاكم الفيديوهات المخصص' : 'Custom Video Fighter'}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5">
              {lang === 'ar'
                ? `${uploadedCount} / ${ALL_FIGHTER_SLOTS.length} حركة جاهزة`
                : `${uploadedCount} / ${ALL_FIGHTER_SLOTS.length} clips ready`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectFighterSource('3d')}
            className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer ${
              fighterSource === '3d'
                ? 'bg-[#DC2626]/15 border-[#DC2626] text-white'
                : 'bg-[#161B26] border-white/[0.08] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            <div className="flex items-center justify-between">
              <Box className="w-5 h-5 text-[#38BDF8]" />
              {fighterSource === '3d' && <Check className="w-4 h-4 text-[#10B981]" />}
            </div>
            <div className="text-sm font-bold mt-2">
              {lang === 'ar' ? 'مجسم RingPulse 3D' : 'Built-In 3D Boxer'}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5">
              {lang === 'ar' ? 'واقعي أو هولوجرام 360°' : 'Athletic or Holo 360°'}
            </div>
          </button>

          <div
            className={`p-3.5 rounded-xl border text-start ${
              fighterSource === 'custom3d'
                ? 'bg-[#DC2626]/15 border-[#DC2626] text-white'
                : 'bg-[#161B26] border-white/[0.08] text-[#CBD5E1]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Upload className="w-5 h-5 text-[#10B981]" />
              {fighterSource === 'custom3d' && <Check className="w-4 h-4 text-[#10B981]" />}
            </div>
            <div className="text-sm font-bold mt-2">
              {lang === 'ar' ? 'مجسم 3D خارجي (FBX / GLB)' : 'Custom FBX / GLB 3D'}
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer">
                <span>
                  {customModelName
                    ? lang === 'ar'
                      ? 'تغيير'
                      : 'Replace'
                    : lang === 'ar'
                    ? 'رفع ملف'
                    : 'Upload'}
                </span>
                <input type="file" accept=".fbx,.glb,.gltf" onChange={handleModelFile} className="hidden" />
              </label>
              {customModelName && (
                <button
                  type="button"
                  onClick={onResetModel}
                  className="text-[11px] text-[#FCA5A5] hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'حذف' : 'Remove'}
                </button>
              )}
            </div>
            {modelStatus && <div className="text-[11px] text-[#F59E0B] mt-1 truncate">{modelStatus}</div>}
          </div>
        </div>
      </section>

      {/* Step 2: Manage Multi-Fighter Video Packs + Precision Sync */}
      <section className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {lang === 'ar'
                ? '02. حزم الملاكمين والتزامن الدقيق (محفوظة أوفلاين)'
                : '02. Video Fighter Packs & Precision Sync'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {lang === 'ar'
                ? 'اضغط زر القصّ (المقص) على أي فيديو لإزالة الثانية الفارغة في البداية والنهاية، واضبط إزاحة الصوت ليطابق ذروة اللكمة بدقة.'
                : 'Click Trim on any uploaded clip to remove idle lead-in/out frames, and fine-tune the speech sync offset to hit exact punch peak.'}
            </p>
          </div>
          <div className="text-xs font-mono-tabular font-bold text-[#10B981]">
            {uploadedCount} / {ALL_FIGHTER_SLOTS.length}{' '}
            {lang === 'ar' ? 'حركة مرفوعة' : 'clips uploaded'}
          </div>
        </div>

        {/* Speech-to-Video Sync Offset Slider */}
        <div className="bg-[#0D1118] border border-white/[0.08] rounded-xl px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">
                {lang === 'ar' ? 'مُعايرة تزامن الصوت مع الفيديو' : 'Speech-to-Video Sync Offset'}
              </div>
              <div className="text-[11px] text-[#94A3B8]">
                {lang === 'ar'
                  ? 'قيمة سالبة تبدأ النطق قبل الفيديو بقليل · قيمة موجبة تؤخر النطق ليوافق ذروة اللكمة'
                  : 'Negative fires voice slightly ahead · Positive delays voice to match punch peak'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <input
              type="range"
              min={-300}
              max={300}
              step={20}
              value={videoSyncOffsetMs}
              onChange={(e) => onChangeVideoSyncOffset(Number(e.target.value))}
              className="w-32 sm:w-36 accent-[#38BDF8] cursor-pointer"
            />
            <span className="text-xs font-mono-tabular font-bold text-[#38BDF8] w-14 text-center">
              {videoSyncOffsetMs > 0 ? `+${videoSyncOffsetMs}` : videoSyncOffsetMs}ms
            </span>
            {videoSyncOffsetMs !== 0 && (
              <button
                type="button"
                onClick={() => onChangeVideoSyncOffset(0)}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white cursor-pointer"
              >
                0ms
              </button>
            )}
          </div>
        </div>

        {/* Pack selector & create row */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePack?.id ?? ''}
            onChange={(e) => onSelectPack(e.target.value)}
            className="flex-1 min-w-[180px] bg-[#161B26] border border-white/12 rounded-lg px-3 py-2 text-xs font-bold text-white"
          >
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {packs.length > 1 && activePack && (
            <button
              type="button"
              onClick={() => onDeletePack(activePack.id)}
              title={lang === 'ar' ? 'حذف الحزمة' : 'Delete Pack'}
              className="p-2 rounded-lg bg-[#7F1D1D]/40 hover:bg-[#7F1D1D]/70 border border-[#EF4444]/30 text-[#FCA5A5] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
            <input
              type="text"
              value={newPackName}
              onChange={(e) => setNewPackName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم حزمة ملاكم جديدة...' : 'New fighter pack name...'}
              className="flex-1 bg-[#161B26] border border-white/12 rounded-lg px-3 py-2 text-xs text-white placeholder-[#64748B]"
            />
            <button
              type="button"
              onClick={handleAddPack}
              disabled={!newPackName.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إضافة حزمة' : 'New Pack'}</span>
            </button>
          </div>
        </div>

        {/* Export / Import Pack Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0D1118] border border-white/[0.06] rounded-xl px-3 py-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onExportPack}
              disabled={uploadedCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] disabled:opacity-40 border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{lang === 'ar' ? 'تصدير الحزمة (.rpbox)' : 'Export Pack (.rpbox)'}</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#10B981]" />
              <span>{lang === 'ar' ? 'استيراد حزمة ملاكم' : 'Import Pack'}</span>
              <input
                type="file"
                accept=".rpbox,.json,application/json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportPack(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
          {packTransferStatus && (
            <span className="text-[11px] font-semibold text-[#F59E0B]">{packTransferStatus}</span>
          )}
        </div>

        {/* Completion Progress Bar */}
        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-[#10B981] transition-all duration-300"
            style={{ width: `${Math.round((uploadedCount / ALL_FIGHTER_SLOTS.length) * 100)}%` }}
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', ar: 'الكل (18)', en: 'All (18)' },
              { id: 'stance', ar: 'الوقفة IDLE', en: 'Stance' },
              { id: 'punch', ar: 'اللكمات 1-6', en: 'Punches' },
              { id: 'body', ar: 'الجسم', en: 'Body' },
              { id: 'defense', ar: 'حركة الرأس', en: 'Defense' },
              { id: 'footwork', ar: 'القدمين', en: 'Footwork' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterGroup(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterGroup === f.id
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#161B26] text-[#94A3B8] hover:text-white'
              }`}
            >
              {lang === 'ar' ? f.ar : f.en}
            </button>
          ))}
        </div>

        {/* Live Video / GIF Preview & Non-Destructive Trim Drawer */}
        {previewMove && previewClip && (
          <div className="bg-[#090B0E] border border-[#38BDF8]/40 rounded-xl p-3.5 flex flex-col md:flex-row items-stretch gap-4">
            {previewClip.isAnimatedImage ? (
              <img
                src={previewClip.url}
                alt={previewClip.fileName}
                className="w-full md:w-60 aspect-video rounded-lg bg-black object-contain shrink-0"
              />
            ) : (
              <video
                ref={previewVideoRef}
                src={previewClip.url}
                controls
                autoPlay
                loop
                muted
                playsInline
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0.05) {
                    setPreviewDurationSec(dur);
                    setTrimEndDraft((prev) =>
                      prev > 0.08 && prev <= dur ? prev : Number(dur.toFixed(2))
                    );
                  }
                }}
                className="w-full md:w-60 aspect-video rounded-lg bg-black object-contain shrink-0"
              />
            )}

            <div className="flex-1 text-start space-y-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {lang === 'ar'
                      ? ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameAr
                      : ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameEn}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">{previewClip.fileName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewMove(null)}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white shrink-0 cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>

              {!previewClip.isAnimatedImage && previewDurationSec > 0.15 && (
                <div className="bg-[#11151E] border border-white/[0.08] rounded-lg p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#38BDF8] inline-flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'قصّ اللحظات الفارغة (غير مُتلِف)' : 'Non-Destructive Clip Trim'}
                    </span>
                    <span className="font-mono-tabular text-[#CBD5E1]">
                      {lang === 'ar' ? 'المدة الفعّالة:' : 'Effective:'}{' '}
                      <strong className="text-[#10B981]">
                        {Math.max(0.08, trimEndDraft - trimStartDraft).toFixed(2)}s
                      </strong>{' '}
                      / {previewDurationSec.toFixed(2)}s
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                        <span>{lang === 'ar' ? 'بداية اللكمة (Start)' : 'Trim Start'}</span>
                        <span className="font-mono-tabular text-white font-semibold">
                          {trimStartDraft.toFixed(2)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, Number((trimEndDraft - 0.1).toFixed(2)))}
                        step={0.05}
                        value={trimStartDraft}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setTrimStartDraft(val);
                          if (previewVideoRef.current) {
                            previewVideoRef.current.currentTime = val;
                          }
                        }}
                        className="w-full accent-[#10B981] cursor-pointer"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                        <span>{lang === 'ar' ? 'نهاية اللكمة (End)' : 'Trim End'}</span>
                        <span className="font-mono-tabular text-white font-semibold">
                          {trimEndDraft.toFixed(2)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={Math.min(previewDurationSec, Number((trimStartDraft + 0.1).toFixed(2)))}
                        max={Number(previewDurationSec.toFixed(2))}
                        step={0.05}
                        value={trimEndDraft}
                        onChange={(e) => setTrimEndDraft(Number(e.target.value))}
                        className="w-full accent-[#F59E0B] cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSaveTrim}
                      className="px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#051B11] text-xs font-bold cursor-pointer"
                    >
                      {lang === 'ar' ? 'حفظ القصّ للحركة' : 'Save Trim'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetTrim}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'إرجاع كامل الفيديو' : 'Reset Full Clip'}
                    </button>
                    {trimSavedFlash && (
                      <span className="text-xs font-bold text-[#10B981]">
                        {lang === 'ar' ? 'تم الحفظ!' : 'Saved!'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Per-Move Video Slot Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredSlots.map((slot) => {
            const clip = packClips[slot.id];
            const isTrimmed =
              clip &&
              ((clip.trimStartSec ?? 0) > 0.02 ||
                (clip.trimEndSec !== undefined && clip.trimEndSec > 0));
            return (
              <div
                key={slot.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-3 ${
                  clip
                    ? 'bg-[#121A1F] border-[#10B981]/35'
                    : 'bg-[#151A24] border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#F59E0B]">
                        {slot.code}
                      </span>
                      <span className="text-xs font-bold text-white">
                        {lang === 'ar' ? slot.nameAr : slot.nameEn}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate max-w-[190px]">
                      {clip
                        ? clip.fileName
                        : lang === 'ar'
                        ? 'لم يُضف ملف بعد (MP4 / WebM / GIF)'
                        : 'No clip yet (MP4 / WebM / GIF)'}
                    </div>
                    {isTrimmed && clip && (
                      <div className="text-[10px] font-mono-tabular text-[#38BDF8] mt-0.5">
                        {lang === 'ar' ? 'قصّ:' : 'Trim:'}{' '}
                        {(clip.trimStartSec ?? 0).toFixed(2)}s
                        {clip.trimEndSec !== undefined ? ` → ${clip.trimEndSec.toFixed(2)}s` : ''}
                      </div>
                    )}
                  </div>
                  {clip && (
                    <span className="w-5 h-5 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E2534] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>
                      {clip
                        ? lang === 'ar'
                          ? 'استبدال'
                          : 'Replace'
                        : lang === 'ar'
                        ? 'رفع فيديو / GIF'
                        : 'Upload Video / GIF'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/*,image/gif,image/webp,.gif,.webp"
                      onChange={handleClipInput(slot.id)}
                      className="hidden"
                    />
                  </label>

                  {clip && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewMove(slot.id)}
                        title={lang === 'ar' ? 'معاينة وقصّ الفيديو' : 'Preview & Trim'}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {clip.isAnimatedImage ? (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <>
                            <Scissors className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'قصّ' : 'Trim'}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (previewMove === slot.id) setPreviewMove(null);
                          onDeleteMoveClip(slot.id);
                        }}
                        title={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="p-1.5 rounded-lg bg-[#7F1D1D]/50 hover:bg-[#7F1D1D] text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
