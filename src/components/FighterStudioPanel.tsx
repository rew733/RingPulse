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
      previewDurationSec > 0 &&
      trimEndDraft > trimStartDraft + 0.08 &&
      trimEndDraft < previewDurationSec - 0.03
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
    <div className="space-y-6 pb-16 text-[#0B0D11]">
      {/* Step 1: Choose Active Fighter Source */}
      <section className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B0D11]">
            {lang === 'ar'
              ? '01. اختر مصدر الملاكم في الحلبة والاسبارنج'
              : '01. Active Fighter Visual Source'}
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1 leading-relaxed">
            {lang === 'ar'
              ? 'بدّل بضغطة واحدة بين حزمة فيديوهاتك الحقيقية، المجسم 3D المدمج، أو ملف FBX/GLB خارجي. تتكيف سرعة الفيديوهات وقصّها تلقائياً مع سرعة النطق.'
              : 'Switch instantly between your custom video fighter pack, built-in 3D boxer, or imported FBX/GLB model. Video speed & trim adapt automatically to speech.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onSelectFighterSource('video')}
            className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
              fighterSource === 'video'
                ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                : 'bg-white border-[#E2E8F0] text-[#0B0D11] hover:border-[#0B0D11]/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <Film
                className={`w-5 h-5 ${fighterSource === 'video' ? 'text-[#FBBF24]' : 'text-[#D97706]'}`}
              />
              {fighterSource === 'video' && (
                <span className="w-5 h-5 rounded-full bg-[#EF1F1F] text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="text-sm font-extrabold mt-2.5">
              {lang === 'ar' ? 'ملاكم الفيديوهات المخصص' : 'Custom Video Fighter'}
            </div>
            <div
              className={`text-xs mt-1 ${
                fighterSource === 'video' ? 'text-white/75' : 'text-[#64748B]'
              }`}
            >
              {lang === 'ar'
                ? `${uploadedCount} / ${ALL_FIGHTER_SLOTS.length} حركة جاهزة`
                : `${uploadedCount} / ${ALL_FIGHTER_SLOTS.length} clips ready`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectFighterSource('3d')}
            className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
              fighterSource === '3d'
                ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                : 'bg-white border-[#E2E8F0] text-[#0B0D11] hover:border-[#0B0D11]/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <Box
                className={`w-5 h-5 ${fighterSource === '3d' ? 'text-[#38BDF8]' : 'text-[#0284C7]'}`}
              />
              {fighterSource === '3d' && (
                <span className="w-5 h-5 rounded-full bg-[#EF1F1F] text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="text-sm font-extrabold mt-2.5">
              {lang === 'ar' ? 'مجسم RingPulse 3D' : 'Built-In 3D Boxer'}
            </div>
            <div
              className={`text-xs mt-1 ${
                fighterSource === '3d' ? 'text-white/75' : 'text-[#64748B]'
              }`}
            >
              {lang === 'ar' ? 'واقعي أو هولوجرام 360°' : 'Athletic or Holo 360°'}
            </div>
          </button>

          <div
            className={`p-4 rounded-2xl border-2 text-start transition-all ${
              fighterSource === 'custom3d'
                ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                : 'bg-white border-[#E2E8F0] text-[#0B0D11]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Upload
                className={`w-5 h-5 ${
                  fighterSource === 'custom3d' ? 'text-[#34D399]' : 'text-[#059669]'
                }`}
              />
              {fighterSource === 'custom3d' && (
                <span className="w-5 h-5 rounded-full bg-[#EF1F1F] text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="text-sm font-extrabold mt-2.5">
              {lang === 'ar' ? 'مجسم 3D خارجي (FBX / GLB)' : 'Custom FBX / GLB 3D'}
            </div>
            <div className="mt-2.5 flex items-center gap-2 flex-wrap">
              <label
                className={`min-h-[34px] inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  fighterSource === 'custom3d'
                    ? 'bg-white/15 hover:bg-white/25 text-white'
                    : 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0B0D11]'
                }`}
              >
                <span>
                  {customModelName
                    ? lang === 'ar'
                      ? 'تغيير'
                      : 'Replace'
                    : lang === 'ar'
                    ? 'رفع ملف'
                    : 'Upload'}
                </span>
                <input
                  type="file"
                  accept=".fbx,.glb,.gltf"
                  onChange={handleModelFile}
                  className="hidden"
                />
              </label>
              {customModelName && (
                <button
                  type="button"
                  onClick={onResetModel}
                  className={`text-xs font-bold hover:underline cursor-pointer ${
                    fighterSource === 'custom3d' ? 'text-[#FCA5A5]' : 'text-[#DC2626]'
                  }`}
                >
                  {lang === 'ar' ? 'حذف' : 'Remove'}
                </button>
              )}
            </div>
            {modelStatus && (
              <div
                className={`text-[11px] font-semibold mt-1.5 truncate ${
                  fighterSource === 'custom3d' ? 'text-[#FBBF24]' : 'text-[#B45309]'
                }`}
              >
                {modelStatus}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Step 2: Manage Multi-Fighter Video Packs + Precision Sync */}
      <section className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B0D11]">
              {lang === 'ar'
                ? '02. حزم الملاكمين والتزامن الدقيق (محفوظة أوفلاين)'
                : '02. Video Fighter Packs & Precision Sync'}
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 leading-relaxed">
              {lang === 'ar'
                ? 'اضغط زر القصّ (المقص) على أي فيديو لإزالة الثانية الفارغة في البداية والنهاية، واضبط إزاحة الصوت ليطابق ذروة اللكمة بدقة.'
                : 'Click Trim on any uploaded clip to remove idle lead-in/out frames, and fine-tune the speech sync offset to hit exact punch peak.'}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-mono-tabular font-extrabold text-[#047857]">
            {uploadedCount} / {ALL_FIGHTER_SLOTS.length}{' '}
            {lang === 'ar' ? 'حركة مرفوعة' : 'clips uploaded'}
          </div>
        </div>

        {/* Speech-to-Video Sync Offset Slider */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-extrabold text-[#0B0D11]">
                {lang === 'ar' ? 'مُعايرة تزامن الصوت مع الفيديو' : 'Speech-to-Video Sync Offset'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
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
              className="w-32 sm:w-36 accent-[#0284C7] cursor-pointer"
            />
            <span className="text-xs font-mono-tabular font-extrabold text-[#0284C7] w-14 text-center">
              {videoSyncOffsetMs > 0 ? `+${videoSyncOffsetMs}` : videoSyncOffsetMs}ms
            </span>
            {videoSyncOffsetMs !== 0 && (
              <button
                type="button"
                onClick={() => onChangeVideoSyncOffset(0)}
                className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer"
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
            className="flex-1 min-w-[180px] min-h-[42px] bg-white border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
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
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] transition-colors cursor-pointer"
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
              className="flex-1 min-h-[42px] bg-white border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-medium text-[#0B0D11] placeholder-[#94A3B8] focus:outline-none focus:border-[#0B0D11]"
            />
            <button
              type="button"
              onClick={handleAddPack}
              disabled={!newPackName.trim()}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] disabled:opacity-40 text-xs font-extrabold text-white whitespace-nowrap transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إضافة حزمة' : 'New Pack'}</span>
            </button>
          </div>
        </div>

        {/* Export / Import Pack Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onExportPack}
              disabled={uploadedCount === 0}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>{lang === 'ar' ? 'تصدير الحزمة (.rpbox)' : 'Export Pack (.rpbox)'}</span>
            </button>

            <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#059669]" />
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
            <span className="text-xs font-bold text-[#B45309]">{packTransferStatus}</span>
          )}
        </div>

        {/* Completion Progress Bar */}
        <div className="h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
          <div
            className="h-full bg-[#059669] transition-all duration-300"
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
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                filterGroup === f.id
                  ? 'bg-[#0B0D11] text-white shadow-sm'
                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0B0D11] hover:border-[#CBD5E1]'
              }`}
            >
              {lang === 'ar' ? f.ar : f.en}
            </button>
          ))}
        </div>

        {/* Live Video / GIF Preview & Non-Destructive Trim Drawer */}
        {previewMove && previewClip && (
          <div className="bg-white border-2 border-[#0B0D11]/15 rounded-2xl p-4 flex flex-col md:flex-row items-stretch gap-4 shadow-sm">
            {previewClip.isAnimatedImage ? (
              <img
                src={previewClip.url}
                alt={previewClip.fileName}
                className="w-full md:w-64 aspect-video rounded-xl bg-[#0B0D11] object-contain shrink-0"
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
                className="w-full md:w-64 aspect-video rounded-xl bg-[#0B0D11] object-contain shrink-0"
              />
            )}

            <div className="flex-1 text-start space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0B0D11] truncate">
                    {lang === 'ar'
                      ? ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameAr
                      : ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameEn}
                  </div>
                  <div className="text-xs text-[#64748B] truncate">{previewClip.fileName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewMove(null)}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#0B0D11] shrink-0 cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>

              {!previewClip.isAnimatedImage && previewDurationSec > 0.15 && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#0284C7] inline-flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'قصّ اللحظات الفارغة (غير مُتلِف)' : 'Non-Destructive Clip Trim'}
                    </span>
                    <span className="font-mono-tabular text-[#475569]">
                      {lang === 'ar' ? 'المدة الفعّالة:' : 'Effective:'}{' '}
                      <strong className="text-[#059669]">
                        {Math.max(0.08, trimEndDraft - trimStartDraft).toFixed(2)}s
                      </strong>{' '}
                      / {previewDurationSec.toFixed(2)}s
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-[#475569]">
                        <span>{lang === 'ar' ? 'بداية اللكمة (Start)' : 'Trim Start'}</span>
                        <span className="font-mono-tabular text-[#0B0D11] font-bold">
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
                        className="w-full accent-[#059669] cursor-pointer"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-[#475569]">
                        <span>{lang === 'ar' ? 'نهاية اللكمة (End)' : 'Trim End'}</span>
                        <span className="font-mono-tabular text-[#0B0D11] font-bold">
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
                        className="w-full accent-[#D97706] cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSaveTrim}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
                    >
                      {lang === 'ar' ? 'حفظ القصّ للحركة' : 'Save Trim'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetTrim}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
                    >
                      {lang === 'ar' ? 'إرجاع كامل الفيديو' : 'Reset Full Clip'}
                    </button>
                    {trimSavedFlash && (
                      <span className="text-xs font-extrabold text-[#059669]">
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
                className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  clip
                    ? 'bg-[#ECFDF5]/60 border-[#059669]/35'
                    : 'bg-white border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-extrabold text-[#EF1F1F]">
                        {slot.code}
                      </span>
                      <span className="text-xs font-extrabold text-[#0B0D11] truncate">
                        {lang === 'ar' ? slot.nameAr : slot.nameEn}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5 truncate max-w-[200px]">
                      {clip
                        ? clip.fileName
                        : lang === 'ar'
                        ? 'لم يُضف ملف بعد (MP4 / WebM / GIF)'
                        : 'No clip yet (MP4 / WebM / GIF)'}
                    </div>
                    {isTrimmed && clip && (
                      <div className="text-[10px] font-mono-tabular font-bold text-[#0284C7] mt-0.5">
                        {lang === 'ar' ? 'قصّ:' : 'Trim:'}{' '}
                        {(clip.trimStartSec ?? 0).toFixed(2)}s
                        {clip.trimEndSec !== undefined ? ` → ${clip.trimEndSec.toFixed(2)}s` : ''}
                      </div>
                    )}
                  </div>
                  {clip && (
                    <span className="w-5 h-5 rounded-full bg-[#059669] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#FBBF24]" />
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
                        className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold transition-colors cursor-pointer"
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
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] transition-colors cursor-pointer"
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
