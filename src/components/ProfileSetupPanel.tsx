import type { ChangeEvent } from 'react';
import { BatteryCharging, Camera, Check, Globe, RotateCcw, Upload, Volume2 } from 'lucide-react';
import type {
  ArenaTheme,
  SessionRecord,
  TrainingSettings,
  VoiceCoachLang,
} from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';

interface ProfileSetupPanelProps {
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
  history: SessionRecord[];
  onClearHistory: () => void;
  cameraActive: boolean;
  cameraError: string | null;
  onToggleCamera: () => void;
  customModelName: string | null;
  onUploadModel: (file: File) => void;
  onResetModel: () => void;
  modelStatus: string | null;
}

export function ProfileSetupPanel({
  settings,
  onUpdateSettings,
  history,
  onClearHistory,
  cameraActive,
  cameraError,
  onToggleCamera,
  customModelName,
  onUploadModel,
  onResetModel,
  modelStatus,
}: ProfileSetupPanelProps) {
  const { lang } = settings;

  const totalStrikes = history.reduce((acc, r) => acc + r.strikes, 0);
  const totalSessions = history.length;
  const bestReaction = history.reduce<number | null>((best, r) => {
    if (r.bestReactionMs === null) return best;
    return best === null ? r.bestReactionMs : Math.min(best, r.bestReactionMs);
  }, null);
  const avgAccuracy =
    history.length > 0
      ? Math.round(history.reduce((acc, r) => acc + r.accuracy, 0) / history.length)
      : 0;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadModel(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#090B0E] px-4 md:px-10 py-6 md:py-8">
      <div className="max-w-5xl mx-auto space-y-8 md:space-y-10 pb-16">
        {/* Header + Key Metrics Row */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div>
              <h1 className="text-xl md:text-3xl font-bold text-white">
                {lang === 'ar' ? 'إعدادات التدريب والسجل الشخصي' : 'Training Studio & Performance Log'}
              </h1>
              <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
                {lang === 'ar'
                  ? 'خصّص بيئة الحلبة، المؤقت، المدرب الصوتي، الكاميرا، أو استورد مجسم 3D بصيغة FBX أو GLB.'
                  : 'Configure ring environments, round intervals, voice coach, camera tracking, or import an FBX/GLB fighter.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#141923] hover:bg-[#1D2432] border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#F59E0B]" />
              <span>{lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-5">
            <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4">
              <div className="text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'الجلسات المكتملة' : 'Completed Sessions'}
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
                {totalSessions}
              </div>
            </div>
            <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4">
              <div className="text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'إجمالي اللكمات' : 'Total Strikes'}
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-white mt-1">
                {totalStrikes}
              </div>
            </div>
            <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4">
              <div className="text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'أسرع رد فعل' : 'Fastest Reaction'}
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-[#F59E0B] mt-1">
                {bestReaction !== null ? `${bestReaction} ms` : '--'}
              </div>
            </div>
            <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-4">
              <div className="text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'متوسط الدقة' : 'Average Accuracy'}
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-[#10B981] mt-1">
                {avgAccuracy}%
              </div>
            </div>
          </div>
        </section>

        {/* Arena Environment Showcase */}
        <section className="space-y-4">
          <h2 className="text-base md:text-lg font-bold text-white">
            {lang === 'ar' ? '01. بيئة الحلبة والإضاءة' : '01. Ring Environment & Lighting'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(Object.keys(BRAND_ASSETS.arenas) as ArenaTheme[]).map((themeId) => {
              const arena = BRAND_ASSETS.arenas[themeId];
              const active = settings.arena === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => onUpdateSettings({ arena: themeId })}
                  className={`group text-start rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#11151E] ${
                    active ? 'border-[#DC2626]' : 'border-white/[0.08] hover:border-white/25'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#0B0E13]">
                    <img
                      src={arena.image}
                      alt={lang === 'ar' ? arena.nameAr : arena.nameEn}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {active && (
                      <span className="absolute top-2.5 end-2.5 w-6 h-6 rounded-full bg-[#DC2626] text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="text-sm font-bold text-white">
                      {lang === 'ar' ? arena.nameAr : arena.nameEn}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      {lang === 'ar' ? arena.subtitleAr : arena.subtitleEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Camera Setup Guide + Round & Model Configuration Split */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className="bg-[#11151E] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-video w-full bg-[#090B0E] overflow-hidden">
              <img
                src={BRAND_ASSETS.cameraGuide}
                alt={lang === 'ar' ? 'دليل وضعية الكاميرا' : 'Camera stance setup guide'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  {lang === 'ar' ? '02. دليل تفعيل حكم الكاميرا الذكي' : '02. Camera Referee Setup Guide'}
                </h2>
                <ol className="mt-3 space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
                  <li>
                    <strong className="text-[#F59E0B] me-1">01.</strong>
                    {lang === 'ar'
                      ? 'ضع الجهاز بمستوى الصدر على بُعد 1.5 متر تقريباً في إضاءة واضحة.'
                      : 'Position your device at chest height about 1.5m away in clear lighting.'}
                  </li>
                  <li>
                    <strong className="text-[#F59E0B] me-1">02.</strong>
                    {lang === 'ar'
                      ? 'قف بوقفة الدفاع العالي ثم اضغط معايرة الرأس لتثبيت خط الوسط.'
                      : 'Stand in your high-guard stance and tap Calibrate to lock your centerline.'}
                  </li>
                  <li>
                    <strong className="text-[#F59E0B] me-1">03.</strong>
                    {lang === 'ar'
                      ? 'تلتقط الكاميرا التفادي الجانبي، الانخفاض، واندفاع اللكمات تلقائياً.'
                      : 'Tracking registers head slips, ducks, and sharp punch impulses automatically.'}
                  </li>
                </ol>
                {cameraError && <p className="mt-3 text-xs text-[#FCA5A5]">{cameraError}</p>}
              </div>

              <button
                type="button"
                onClick={onToggleCamera}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  cameraActive
                    ? 'bg-[#064E3B] text-white hover:bg-[#065F46]'
                    : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>
                  {cameraActive
                    ? lang === 'ar'
                      ? 'إيقاف تتبع الكاميرا'
                      : 'Disable Camera Tracking'
                    : lang === 'ar'
                    ? 'تفعيل تتبع الكاميرا الآن'
                    : 'Enable Camera Tracking'}
                </span>
              </button>
            </div>
          </div>

          <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <h2 className="text-base font-bold text-white">
                {lang === 'ar' ? '03. إعدادات الجولة، الصوت، والمجسم 3D' : '03. Rounds, Voice Coach & 3D Model'}
              </h2>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    {lang === 'ar' ? 'مدة الجولة' : 'Round Length'}
                  </label>
                  <select
                    value={settings.roundSeconds}
                    onChange={(e) => onUpdateSettings({ roundSeconds: Number(e.target.value) })}
                    className="w-full bg-[#161B26] border border-white/12 rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-white"
                  >
                    <option value={60}>01:00</option>
                    <option value={120}>02:00</option>
                    <option value={180}>03:00</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    {lang === 'ar' ? 'الاستراحة' : 'Rest'}
                  </label>
                  <select
                    value={settings.restSeconds}
                    onChange={(e) => onUpdateSettings({ restSeconds: Number(e.target.value) })}
                    className="w-full bg-[#161B26] border border-white/12 rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-white"
                  >
                    <option value={30}>00:30</option>
                    <option value={45}>00:45</option>
                    <option value={60}>01:00</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">
                    {lang === 'ar' ? 'عدد الجولات' : 'Rounds'}
                  </label>
                  <select
                    value={settings.totalRounds}
                    onChange={(e) => onUpdateSettings({ totalRounds: Number(e.target.value) })}
                    className="w-full bg-[#161B26] border border-white/12 rounded-lg px-2.5 py-2 text-xs font-mono-tabular text-white"
                  >
                    {[3, 5, 8, 12].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Voice Coach, Audio-Only Battery Saver & SFX Switches */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <label className="flex items-center justify-between text-xs text-[#E2E8F0] cursor-pointer">
                  <span className="inline-flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#F59E0B]" />
                    {lang === 'ar' ? 'المؤثرات الصوتية (جرس، كفوف، كيس)' : 'Ring Bell & Impact Audio'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                    className="accent-[#DC2626] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between text-xs text-[#E2E8F0] cursor-pointer">
                  <span>
                    {lang === 'ar'
                      ? 'المدرب الصوتي الناطق (محسّن لأندرويد)'
                      : 'Spoken Voice Coach Callouts'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.voiceCoachEnabled}
                    onChange={(e) => onUpdateSettings({ voiceCoachEnabled: e.target.checked })}
                    className="accent-[#DC2626] w-4 h-4"
                  />
                </label>

                {settings.voiceCoachEnabled && (
                  <div className="flex items-center justify-between gap-3 text-xs text-[#94A3B8]">
                    <span>{lang === 'ar' ? 'لغة المدرب الصوتي' : 'Voice Coach Language'}</span>
                    <select
                      value={settings.voiceCoachLang}
                      onChange={(e) =>
                        onUpdateSettings({ voiceCoachLang: e.target.value as VoiceCoachLang })
                      }
                      className="bg-[#161B26] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="ar">{lang === 'ar' ? 'العربية' : 'Arabic'}</option>
                      <option value="en">{lang === 'ar' ? 'الإنجليزية' : 'English'}</option>
                      <option value="both">{lang === 'ar' ? 'ثنائي اللغة (عربي + إنجليزي)' : 'Bilingual (EN + AR)'}</option>
                    </select>
                  </div>
                )}

                <label className="flex items-center justify-between text-xs text-[#E2E8F0] cursor-pointer">
                  <span className="inline-flex items-center gap-2">
                    <BatteryCharging className="w-4 h-4 text-[#10B981]" />
                    {lang === 'ar'
                      ? 'وضع الصوت فقط (إيقاف 3D لتوفير البطارية)'
                      : 'Audio-Only Mode (Pause 3D Battery Saver)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.audioOnlyMode}
                    onChange={(e) => onUpdateSettings({ audioOnlyMode: e.target.checked })}
                    className="accent-[#10B981] w-4 h-4"
                  />
                </label>
              </div>

              {/* Custom FBX / GLB Fighter Importer */}
              <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                <div className="text-xs font-semibold text-white">
                  {lang === 'ar'
                    ? 'استيراد مجسم ملاكم مخصص (.fbx / .glb / .gltf)'
                    : 'Import Custom 3D Fighter (.fbx / .glb / .gltf)'}
                </div>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'يدعم ملفات Mixamo FBX (مثل boxer.fbx) أو ملفات Blender GLB مع ضبط تلقائي للارتفاع (1.82م) وفيزياء حركة فورية.'
                    : 'Supports Mixamo FBX (e.g. boxer.fbx) and Blender GLB/GLTF with auto-scaling to 1.82m and kinetic torque response.'}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161B26] hover:bg-[#1F2636] border border-white/12 text-xs font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>{lang === 'ar' ? 'اختر ملف FBX أو GLB' : 'Choose FBX / GLB'}</span>
                    <input
                      type="file"
                      accept=".fbx,.glb,.gltf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {customModelName && (
                    <button
                      type="button"
                      onClick={onResetModel}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#CBD5E1] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'العودة لمجسم RingPulse' : 'Reset Default Boxer'}</span>
                    </button>
                  )}
                </div>
                {modelStatus && <p className="text-xs text-[#F59E0B]">{modelStatus}</p>}
              </div>
            </div>
          </div>
        </section>

        {/* Recent Training Log Table */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base md:text-lg font-bold text-white">
              {lang === 'ar' ? '04. سجل الجلسات الأخيرة' : '04. Recent Session Log'}
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                {lang === 'ar' ? 'مسح السجل' : 'Clear History'}
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="bg-[#11151E] border border-white/[0.08] rounded-xl p-6 text-center text-sm text-[#94A3B8]">
              {lang === 'ar'
                ? 'لم تُسجَّل جولات بعد. ابدأ أول جولة من الحلبة ليظهر أداؤك هنا.'
                : 'No completed sessions yet. Start a round in the Arena to log your progress.'}
            </div>
          ) : (
            <div className="overflow-x-auto bg-[#11151E] border border-white/[0.08] rounded-xl">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-white/[0.08] text-[#94A3B8]">
                  <tr>
                    <th className="py-3 px-4 text-start font-semibold">{lang === 'ar' ? 'الوضع' : 'Mode'}</th>
                    <th className="py-3 px-4 text-start font-semibold">{lang === 'ar' ? 'المدة' : 'Duration'}</th>
                    <th className="py-3 px-4 text-start font-semibold">{lang === 'ar' ? 'اللكمات' : 'Strikes'}</th>
                    <th className="py-3 px-4 text-start font-semibold">{lang === 'ar' ? 'الدقة' : 'Accuracy'}</th>
                    <th className="py-3 px-4 text-start font-semibold">{lang === 'ar' ? 'أسرع رد' : 'Best Reaction'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {history.slice(0, 10).map((row) => (
                    <tr key={row.id} className="text-[#E2E8F0]">
                      <td className="py-3 px-4 font-semibold uppercase">{row.mode}</td>
                      <td className="py-3 px-4 font-mono-tabular">{row.durationSec}s</td>
                      <td className="py-3 px-4 font-mono-tabular">{row.strikes}</td>
                      <td className="py-3 px-4 font-mono-tabular text-[#10B981]">{row.accuracy}%</td>
                      <td className="py-3 px-4 font-mono-tabular text-[#F59E0B]">
                        {row.bestReactionMs !== null ? `${row.bestReactionMs} ms` : '--'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
