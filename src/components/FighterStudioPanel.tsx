import { useState, type ChangeEvent } from 'react';
import {
  Box,
  Check,
  Download,
  Film,
  FolderPlus,
  Play,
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

  const uploadedCount = ALL_FIGHTER_SLOTS.filter((s) => Boolean(packClips[s.id])).length;
  const activePack = packs.find((p) => p.id === activePackId) ?? packs[0] ?? null;

  const filteredSlots =
    filterGroup === 'all'
      ? ALL_FIGHTER_SLOTS
      : ALL_FIGHTER_SLOTS.filter((s) => s.group === filterGroup);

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
              ? 'بدّل بضغطة واحدة بين حزمة فيديوهاتك الحقيقية، المجسم 3D المدمج، أو ملف FBX/GLB خارجي. تتكيف سرعة الفيديوهات تلقائياً مع سرعة التدريب.'
              : 'Switch instantly between your custom video fighter pack, built-in 3D boxer, or imported FBX/GLB model. Video speed adapts automatically to tempo.'}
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
                <span>{customModelName ? (lang === 'ar' ? 'تغيير' : 'Replace') : lang === 'ar' ? 'رفع ملف' : 'Upload'}</span>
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

      {/* Step 2: Manage Multi-Fighter Video Packs */}
      <section className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {lang === 'ar' ? '02. حزم الملاكمين (محفوظة أوفلاين)' : '02. Video Fighter Packs (Saved Offline)'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {lang === 'ar'
                ? 'يمكنك إنشاء أكثر من حزمة ملاكم (مثلاً: ملاكم كلاسيكي، مايك تايسون، خصم أعسر) والتبديل بينها في أي وقت.'
                : 'Create multiple fighter packs and switch between them at any time. All videos stay stored locally on your device.'}
            </p>
          </div>
          <div className="text-xs font-mono-tabular font-bold text-[#10B981]">
            {uploadedCount} / {ALL_FIGHTER_SLOTS.length}{' '}
            {lang === 'ar' ? 'حركة مرفوعة' : 'clips uploaded'}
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

        {/* Live Video / GIF Preview Drawer if user clicked Preview */}
        {previewMove && packClips[previewMove] && (
          <div className="bg-[#090B0E] border border-[#F59E0B]/40 rounded-xl p-3 flex flex-col sm:flex-row items-center gap-4">
            {packClips[previewMove]!.isAnimatedImage ? (
              <img
                src={packClips[previewMove]!.url}
                alt={packClips[previewMove]!.fileName}
                className="w-full sm:w-56 aspect-video rounded-lg bg-black object-contain"
              />
            ) : (
              <video
                src={packClips[previewMove]!.url}
                controls
                autoPlay
                loop
                muted
                playsInline
                className="w-full sm:w-56 aspect-video rounded-lg bg-black object-contain"
              />
            )}
            <div className="flex-1 text-start space-y-1">
              <div className="text-sm font-bold text-white">
                {lang === 'ar'
                  ? ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameAr
                  : ALL_FIGHTER_SLOTS.find((s) => s.id === previewMove)?.nameEn}
              </div>
              <div className="text-xs text-[#94A3B8] truncate">
                {packClips[previewMove]!.fileName}
              </div>
              <button
                type="button"
                onClick={() => setPreviewMove(null)}
                className="mt-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق المعاينة' : 'Close Preview'}
              </button>
            </div>
          </div>
        )}

        {/* Per-Move Video Slot Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredSlots.map((slot) => {
            const clip = packClips[slot.id];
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
                        title={lang === 'ar' ? 'معاينة' : 'Preview'}
                        className="p-1.5 rounded-lg bg-[#064E3B] hover:bg-[#065F46] text-white cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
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
