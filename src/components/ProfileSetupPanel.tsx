import {
  BatteryCharging,
  Bell,
  Camera,
  Check,
  Compass,
  Flame,
  Globe,
  Music,
  ShieldAlert,
  Trophy,
  Volume2,
  Wind,
} from 'lucide-react';
import type {
  ArenaTheme,
  FighterProfile,
  SessionRecord,
  TrainingSettings,
  VoiceCalloutFormat,
  VoiceCoachLang,
} from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';
import { getTierMeta } from '../utils/fighterProfile';
import { ProgressAnalytics } from './ProgressAnalytics';

interface ProfileSetupPanelProps {
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
  profile: FighterProfile;
  onOpenFighterCard: () => void;
  history: SessionRecord[];
  onSelectSessionReport: (record: SessionRecord) => void;
  onClearHistory: () => void;
  cameraActive: boolean;
  cameraError: string | null;
  onToggleCamera: () => void;
  onTestAudio: () => void;
}

export function ProfileSetupPanel({
  settings,
  onUpdateSettings,
  profile,
  onOpenFighterCard,
  history,
  onSelectSessionReport,
  onClearHistory,
  cameraActive,
  cameraError,
  onToggleCamera,
  onTestAudio,
}: ProfileSetupPanelProps) {
  const { lang } = settings;
  const tierMeta = getTierMeta(profile.tier);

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

  return (
    <div className="space-y-8 pb-16 text-[#0B0D11]">
      {/* Summary Header + Language Switch */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B0D11]">
              {lang === 'ar' ? 'الإعدادات، الصوت، وسجل الأداء' : 'Training Settings, Audio & Log'}
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              {lang === 'ar'
                ? 'اختبر الجرس والمدرب الصوتي، خصّص الجولات وبيئة الحلبة، وتابع تطور مستواك.'
                : 'Test bell & voice coach, customize rounds & ring environment, and track performance.'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenFighterCard}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#FEF08A]" />
              <span>
                {lang === 'ar'
                  ? `بطاقة الملاكم (${tierMeta.nameAr} • ${profile.xp} XP)`
                  : `Fighter Card (${tierMeta.nameEn} • ${profile.xp} XP)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0B0D11] transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#EF1F1F]" />
              <span>{lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}</span>
            </button>
          </div>
        </div>

        {/* Jet-Black Editorial Rank & Streak Spotlight Card */}
        <div className="bg-[#0B0D11] text-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="px-3 py-1 rounded-lg text-xs font-extrabold text-[#0B0D11]"
              style={{ backgroundColor: tierMeta.color }}
            >
              {lang === 'ar' ? tierMeta.nameAr : tierMeta.nameEn}
            </span>
            <span className="text-sm font-mono-tabular font-extrabold text-white">
              {profile.xp} XP
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
              <Flame className="w-4 h-4" />
              {lang === 'ar' ? `سلسلة ${profile.dailyStreak} أيام` : `${profile.dailyStreak}d Streak`}
            </span>
          </div>
          <div className="text-xs font-medium text-white/75">
            {lang === 'ar'
              ? `أفضل إيقاع: ${profile.bestRoundPace} لكمة/د • الشارات: ${profile.badges.length}`
              : `Best Pace: ${profile.bestRoundPace} SPM • Badges: ${profile.badges.length}`}
          </div>
        </div>

        {/* Crisp Studio KPI Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#64748B]">
              {lang === 'ar' ? 'الجلسات' : 'Sessions'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#0B0D11] mt-1">
              {totalSessions}
            </div>
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#64748B]">
              {lang === 'ar' ? 'اللكمات' : 'Strikes'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#0B0D11] mt-1">
              {totalStrikes}
            </div>
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#64748B]">
              {lang === 'ar' ? 'أسرع رد' : 'Best Reaction'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#D97706] mt-1">
              {bestReaction !== null ? `${bestReaction} ms` : '--'}
            </div>
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4">
            <div className="text-xs font-semibold text-[#64748B]">
              {lang === 'ar' ? 'متوسط الدقة' : 'Avg Accuracy'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-[#059669] mt-1">
              {avgAccuracy}%
            </div>
          </div>
        </div>
      </section>

      {/* Audio & Rounds Settings + Camera Guide */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-base font-extrabold text-[#0B0D11]">
              {lang === 'ar' ? '01. الصوت والجرس والجولات' : '01. Audio, Bell & Rounds'}
            </h3>
            <button
              type="button"
              onClick={onTestAudio}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'اختبار الصوت والجرس' : 'Test Bell & Voice'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {lang === 'ar' ? 'مدة الجولة' : 'Round'}
              </label>
              <select
                value={settings.roundSeconds}
                onChange={(e) => onUpdateSettings({ roundSeconds: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-[#CBD5E1] rounded-xl px-2.5 py-2 text-xs font-mono-tabular font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
              >
                <option value={60}>01:00</option>
                <option value={120}>02:00</option>
                <option value={180}>03:00</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {lang === 'ar' ? 'الاستراحة' : 'Rest'}
              </label>
              <select
                value={settings.restSeconds}
                onChange={(e) => onUpdateSettings({ restSeconds: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-[#CBD5E1] rounded-xl px-2.5 py-2 text-xs font-mono-tabular font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
              >
                <option value={30}>00:30</option>
                <option value={45}>00:45</option>
                <option value={60}>01:00</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {lang === 'ar' ? 'الجولات' : 'Rounds'}
              </label>
              <select
                value={settings.totalRounds}
                onChange={(e) => onUpdateSettings({ totalRounds: Number(e.target.value) })}
                className="w-full min-h-[40px] bg-white border border-[#CBD5E1] rounded-xl px-2.5 py-2 text-xs font-mono-tabular font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
              >
                {[3, 5, 8, 12].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {lang === 'ar' ? 'الوزن (كغ)' : 'Weight (kg)'}
              </label>
              <input
                type="number"
                min={40}
                max={160}
                value={settings.weightKg}
                onChange={(e) =>
                  onUpdateSettings({
                    weightKg: Math.max(40, Math.min(160, Number(e.target.value) || 75)),
                  })
                }
                className="w-full min-h-[40px] bg-white border border-[#CBD5E1] rounded-xl px-2.5 py-2 text-xs font-mono-tabular font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#D97706] shrink-0" />
                {lang === 'ar' ? 'مؤثرات الجرس والكفوف والكيس (WAV)' : 'Bell, Mitt & Bag SFX (WAV)'}
              </span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="accent-[#EF1F1F] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span>
                {lang === 'ar'
                  ? 'المدرب الصوتي الناطق (أندرويد أصلي + ويب)'
                  : 'Spoken Voice Coach (Native Android + Web)'}
              </span>
              <input
                type="checkbox"
                checked={settings.voiceCoachEnabled}
                onChange={(e) => onUpdateSettings({ voiceCoachEnabled: e.target.checked })}
                className="accent-[#EF1F1F] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            {settings.voiceCoachEnabled && (
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#475569]">
                  <span>{lang === 'ar' ? 'لغة المدرب الصوتي' : 'Voice Language'}</span>
                  <select
                    value={settings.voiceCoachLang}
                    onChange={(e) =>
                      onUpdateSettings({ voiceCoachLang: e.target.value as VoiceCoachLang })
                    }
                    className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                  >
                    <option value="en">
                      {lang === 'ar' ? 'الإنجليزية (موصى به)' : 'English (Recommended)'}
                    </option>
                    <option value="ar">{lang === 'ar' ? 'العربية' : 'Arabic'}</option>
                    <option value="both">{lang === 'ar' ? 'إنجليزي + عربي' : 'Bilingual'}</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#475569]">
                  <span>
                    {lang === 'ar' ? 'أسلوب النطق في الحلبة والكومبو' : 'Shadowboxing Callout Style'}
                  </span>
                  <select
                    value={settings.shadowVoiceStyle}
                    onChange={(e) =>
                      onUpdateSettings({
                        shadowVoiceStyle: e.target.value as 'each_move' | 'combo_first',
                      })
                    }
                    className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                  >
                    <option value="each_move">
                      {lang === 'ar' ? 'نطق كل حركة لحظياً مع المجسم' : 'Call Each Move Live'}
                    </option>
                    <option value="combo_first">
                      {lang === 'ar' ? 'قراءة الكومبو أولاً ثم التنفيذ' : 'Announce Full Combo First'}
                    </option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#475569]">
                  <span>{lang === 'ar' ? 'صيغة نداء اللكمات' : 'Callout Format'}</span>
                  <select
                    value={settings.voiceCalloutFormat}
                    onChange={(e) =>
                      onUpdateSettings({
                        voiceCalloutFormat: e.target.value as VoiceCalloutFormat,
                      })
                    }
                    className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0B0D11]"
                  >
                    <option value="names">
                      {lang === 'ar' ? 'أسماء اللكمات (Jab / Cross)' : 'Punch Names (Jab / Cross)'}
                    </option>
                    <option value="numbers">
                      {lang === 'ar'
                        ? 'أرقام الحلبة السريعة (1-2-3-Slip-2)'
                        : 'Fast Boxing Numbers (1-2-3)'}
                    </option>
                  </select>
                </div>
              </div>
            )}

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#EF1F1F] shrink-0" />
                {lang === 'ar'
                  ? 'تنبيه هبوط الدفاع الحي بالكاميرا (Hands Up!)'
                  : 'Live Camera Guard Drop Alert (Hands Up!)'}
              </span>
              <input
                type="checkbox"
                checked={settings.guardAlertEnabled}
                onChange={(e) => onUpdateSettings({ guardAlertEnabled: e.target.checked })}
                className="accent-[#EF1F1F] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#D97706] shrink-0" />
                {lang === 'ar'
                  ? 'وضع «تحدي ظلك» لمقارنة سرعتك بأفضل جولة'
                  : 'Beat Your Shadow Live Pace Mode'}
              </span>
              <input
                type="checkbox"
                checked={settings.beatShadowEnabled}
                onChange={(e) => onUpdateSettings({ beatShadowEnabled: e.target.checked })}
                className="accent-[#D97706] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Music className="w-4 h-4 text-[#D97706] shrink-0" />
                {lang === 'ar'
                  ? 'ميترونوم الإيقاع للملاكمة (BPM Metronome)'
                  : 'Boxing Rhythm Metronome (BPM)'}
              </span>
              <input
                type="checkbox"
                checked={settings.metronomeEnabled}
                onChange={(e) => onUpdateSettings({ metronomeEnabled: e.target.checked })}
                className="accent-[#D97706] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            {settings.metronomeEnabled && (
              <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#475569] bg-white border border-[#E2E8F0] rounded-xl px-3 py-2">
                <span>
                  {lang === 'ar' ? 'سرعة الميترونوم (ضربة/دقيقة)' : 'Metronome Tempo (BPM)'}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={60}
                    max={140}
                    step={2}
                    value={settings.metronomeBpm}
                    onChange={(e) => onUpdateSettings({ metronomeBpm: Number(e.target.value) })}
                    className="w-28 accent-[#D97706] cursor-pointer"
                  />
                  <span className="font-mono-tabular font-extrabold text-[#0B0D11] w-14 text-end">
                    {settings.metronomeBpm} BPM
                  </span>
                </div>
              </div>
            )}

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Wind className="w-4 h-4 text-[#0284C7] shrink-0" />
                {lang === 'ar'
                  ? 'صوت الزفير القتالي مع اللكمات ("تْش!")'
                  : 'Boxing Exhale Breath Cue ("Tsh!")'}
              </span>
              <input
                type="checkbox"
                checked={settings.breathCueEnabled}
                onChange={(e) => onUpdateSettings({ breathCueEnabled: e.target.checked })}
                className="accent-[#0284C7] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#0284C7] shrink-0" />
                {lang === 'ar'
                  ? 'بوصلة الزوايا وحركة القدمين 360°'
                  : '360° Footwork & Angle Compass HUD'}
              </span>
              <input
                type="checkbox"
                checked={settings.footworkCompassEnabled}
                onChange={(e) => onUpdateSettings({ footworkCompassEnabled: e.target.checked })}
                className="accent-[#0284C7] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0D11] cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <BatteryCharging className="w-4 h-4 text-[#059669] shrink-0" />
                {lang === 'ar'
                  ? 'وضع الصوت فقط (توفير البطارية)'
                  : 'Audio-Only Battery Saver'}
              </span>
              <input
                type="checkbox"
                checked={settings.audioOnlyMode}
                onChange={(e) => onUpdateSettings({ audioOnlyMode: e.target.checked })}
                className="accent-[#059669] w-4 h-4 shrink-0 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Camera Guide Card */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl overflow-hidden flex flex-col">
          <div className="aspect-video w-full bg-[#0B0D11] overflow-hidden">
            <img
              src={BRAND_ASSETS.cameraGuide}
              alt={lang === 'ar' ? 'دليل الكاميرا' : 'Camera Guide'}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#0B0D11]">
                {lang === 'ar'
                  ? '02. تتبع الكاميرا الذكي (النصف العلوي + الجسم الكامل)'
                  : '02. Adaptive AI Camera (Upper-Body & Full-Body)'}
              </h3>
              <p className="text-xs sm:text-sm text-[#475569] mt-1.5 leading-relaxed">
                {lang === 'ar'
                  ? 'يتكيف تلقائياً مع المساحات الضيقة ليرصد النصف العلوي (الرأس، الكتفين، الذراعين، والجارد) بدقة عالية ومعايرة تلقائية فورية.'
                  : 'Auto-adapts to tight rooms by tracking your upper body (head, shoulders, arms & guard) with instant auto-calibration.'}
              </p>
              {cameraError && (
                <p className="mt-2.5 text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
                  {cameraError}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onToggleCamera}
              className={`min-h-[44px] w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-[#059669] hover:bg-[#047857] text-white'
                  : 'bg-[#0B0D11] hover:bg-[#1E293B] text-white'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>
                {cameraActive
                  ? lang === 'ar'
                    ? 'إيقاف الكاميرا'
                    : 'Disable Camera'
                  : lang === 'ar'
                  ? 'تفعيل الكاميرا الآن'
                  : 'Enable Camera'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Arena Environment Showcase */}
      <section className="space-y-3">
        <h3 className="text-base font-extrabold text-[#0B0D11]">
          {lang === 'ar' ? '03. بيئة الحلبة والإضاءة' : '03. Ring Environment'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(Object.keys(BRAND_ASSETS.arenas) as ArenaTheme[]).map((themeId) => {
            const arena = BRAND_ASSETS.arenas[themeId];
            const active = settings.arena === themeId;
            return (
              <button
                key={themeId}
                type="button"
                onClick={() => onUpdateSettings({ arena: themeId })}
                className={`group text-start rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-white shadow-xs ${
                  active
                    ? 'border-[#EF1F1F] shadow-sm'
                    : 'border-[#E2E8F0] hover:border-[#0B0D11]/30'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#0B0D11]">
                  <img
                    src={arena.image}
                    alt={lang === 'ar' ? arena.nameAr : arena.nameEn}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  {active && (
                    <span className="absolute top-2.5 end-2.5 w-6 h-6 rounded-full bg-[#EF1F1F] text-white flex items-center justify-center shadow-sm">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="text-sm font-extrabold text-[#0B0D11]">
                    {lang === 'ar' ? arena.nameAr : arena.nameEn}
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {lang === 'ar' ? arena.subtitleAr : arena.subtitleEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 28-Day Training Calendar Heatmap & SVG Progress Charts */}
      <ProgressAnalytics lang={lang} history={history} />

      {/* Recent Sessions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[#0B0D11]">
            {lang === 'ar' ? '04. سجل الجلسات الأخيرة' : '04. Session Log'}
          </h3>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs font-bold text-[#64748B] hover:text-[#EF1F1F] transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'مسح السجل' : 'Clear History'}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 text-center text-xs font-medium text-[#64748B]">
            {lang === 'ar'
              ? 'لم تُسجَّل جلسات بعد. ابدأ أول جولة ليظهر أداؤك هنا.'
              : 'No sessions logged yet. Complete a round to record your metrics.'}
          </div>
        ) : (
          <div className="overflow-x-auto bg-white border border-[#E2E8F0] rounded-2xl">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-bold">
                <tr>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوضع' : 'Mode'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المدة' : 'Time'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اللكمات' : 'Strikes'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الدقة' : 'Acc'}</th>
                  <th className="py-3 px-4 text-end">{lang === 'ar' ? 'التقرير' : 'Report'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {history.slice(0, 12).map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onSelectSessionReport(row)}
                    className="text-[#0B0D11] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold uppercase">{row.mode}</td>
                    <td className="py-3 px-4 font-mono-tabular text-[#475569]">{row.durationSec}s</td>
                    <td className="py-3 px-4 font-mono-tabular font-bold">{row.strikes}</td>
                    <td className="py-3 px-4 font-mono-tabular font-bold text-[#059669]">
                      {row.accuracy}%
                    </td>
                    <td className="py-3 px-4 text-end font-bold text-[#EF1F1F]">
                      {lang === 'ar' ? 'عرض' : 'View'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
