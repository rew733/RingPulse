import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Flame,
  Mic,
  MicOff,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BoxerSkin,
  ComboDefinition,
  FighterStyleId,
  HeadFootFocus,
  HeavyBagPhase,
  InteractiveSubMode,
  Lang,
  MainSection,
  MoveId,
  Stance,
  StickAudioMode,
  StickSpeedPreset,
  TrainingSettings,
  VoiceCoachLang,
} from '../types/boxing';
import type { BagSensorState } from '../hooks/useBagAccelerometer';
import {
  BOXING_MOVES,
  FIGHTER_STYLE_PROFILES,
  FOOT_DRILL_MOVES,
  HEAD_DRILL_MOVES,
  HEAVY_BAG_PHASES,
  MOVE_LIST,
} from '../data/boxingData';

interface ControlDockProps {
  lang: Lang;
  collapsed: boolean;
  onToggleCollapse: () => void;
  section: MainSection;
  interactiveSubMode: InteractiveSubMode;
  onSelectInteractiveSubMode: (m: InteractiveSubMode) => void;
  headFootFocus: HeadFootFocus;
  onSelectHeadFootFocus: (f: HeadFootFocus) => void;
  combos: ComboDefinition[];
  selectedComboId: string;
  onSelectCombo: (id: string) => void;
  heavyBagPhase: HeavyBagPhase;
  onSelectHeavyBagPhase: (p: HeavyBagPhase) => void;
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
  cameraActive: boolean;
  onToggleCamera: () => void;
  onCalibrateCamera: () => void;
  onTriggerManualStrike: (move: Exclude<MoveId, 'idle'>) => void;
  onTriggerManualDodge: (dodge: 'slip_left' | 'slip_right' | 'roll_left' | 'pull_back') => void;
  onTriggerHeadFootAction: (move: Exclude<MoveId, 'idle'>) => void;
  // Drill Repeat Mode state
  drillRepsDone: number;
  onResetDrillReps: () => void;
  // Combo Lab state
  labSequence: Exclude<MoveId, 'idle'>[];
  labName: string;
  onChangeLabName: (v: string) => void;
  onAddLabMove: (m: Exclude<MoveId, 'idle'>) => void;
  onClearLab: () => void;
  onPopLabMove: () => void;
  onPlayLabCombo: () => void;
  onSaveLabCombo: () => void;
  activeLabMove: Exclude<MoveId, 'idle'> | null;
  // Pro Features: Camps, Fighter Card, Smart Heavy Bag Sensor
  onOpenCamps: () => void;
  onOpenFighterCard: () => void;
  bagSensor: BagSensorState;
  onToggleBagSensor: () => void;
}

export function ControlDock({
  lang,
  collapsed,
  onToggleCollapse,
  section,
  interactiveSubMode,
  onSelectInteractiveSubMode,
  headFootFocus,
  onSelectHeadFootFocus,
  combos,
  selectedComboId,
  onSelectCombo,
  heavyBagPhase,
  onSelectHeavyBagPhase,
  settings,
  onUpdateSettings,
  cameraActive,
  onToggleCamera,
  onCalibrateCamera,
  onTriggerManualStrike,
  onTriggerManualDodge,
  onTriggerHeadFootAction,
  drillRepsDone,
  onResetDrillReps,
  labSequence,
  labName,
  onChangeLabName,
  onAddLabMove,
  onClearLab,
  onPopLabMove,
  onPlayLabCombo,
  onSaveLabCombo,
  activeLabMove,
  onOpenCamps,
  onOpenFighterCard,
  bagSensor,
  onToggleBagSensor,
}: ControlDockProps) {
  if (section === 'studio') return null;

  const quickStrikes: Exclude<MoveId, 'idle'>[] = [
    'jab',
    'cross',
    'lead_hook',
    'rear_hook',
    'lead_uppercut',
    'rear_uppercut',
  ];

  const sparringCounters: Exclude<MoveId, 'idle'>[] = [
    'jab',
    'cross',
    'lead_hook',
    'rear_uppercut',
  ];

  const headFootButtons: Exclude<MoveId, 'idle'>[] =
    headFootFocus === 'head'
      ? HEAD_DRILL_MOVES
      : headFootFocus === 'foot'
      ? FOOT_DRILL_MOVES
      : [...HEAD_DRILL_MOVES, ...FOOT_DRILL_MOVES];

  return (
    <div className="relative md:fixed md:bottom-3 md:left-1/2 md:-translate-x-1/2 z-30 w-full md:w-[min(1000px,96vw)] flex flex-col items-center shrink-0 md:pointer-events-none bg-[#0D1118] md:bg-transparent border-t border-white/[0.08] md:border-t-0">
      {/* Desktop Collapse Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="hidden md:inline-flex pointer-events-auto mb-1.5 items-center gap-1.5 px-3.5 py-1 rounded-lg bg-[#11151E] border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>
          {collapsed
            ? lang === 'ar'
              ? 'إظهار لوحة التحكم (H)'
              : 'Show Controls (H)'
            : lang === 'ar'
            ? 'إخفاء اللوحة (H)'
            : 'Hide Controls (H)'}
        </span>
      </button>

      <div
        className={`pointer-events-auto w-full bg-[#0D1118]/98 md:border md:border-white/[0.12] md:rounded-2xl md:shadow-2xl transition-transform duration-200 ${
          collapsed
            ? 'md:translate-y-[125%] md:opacity-0 md:pointer-events-none md:h-0 md:overflow-hidden p-3'
            : 'translate-y-0 opacity-100 p-3 md:p-4'
        }`}
      >
        {/* Top Control Row: Sub-tabs + Universal Camera/Calibrate/Sound */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
          {section === 'interactive' ? (
            <div className="flex items-center gap-1 p-1 bg-[#161B26] rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'mitts', ar: 'الكف', en: 'Mitts' },
                  { id: 'heavybag', ar: 'الكيس الثقيل', en: 'Heavy Bag' },
                  { id: 'sticks', ar: 'العصا', en: 'Sticks' },
                  { id: 'counter', ar: 'كاونتر', en: 'Counter' },
                  { id: 'tactics', ar: 'تكتيك', en: 'Tactics' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectInteractiveSubMode(t.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    interactiveSubMode === t.id
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? t.ar : t.en}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              {section === 'arena' && (lang === 'ar' ? 'الحلبة وملاكمة الظل' : 'Shadowboxing Arena')}
              {section === 'combos' && (lang === 'ar' ? 'مكتبة الـ 70 كومبو + وضع الإتقان' : '70-Combo Library & Drill Mode')}
              {section === 'sparring' && (lang === 'ar' ? 'اسبارنج حي ضد الخصم AI' : 'Live AI Sparring')}
              {section === 'headfoot' && (lang === 'ar' ? 'حركة الرأس والقدمين' : 'Head Movement & Footwork')}
            </div>
          )}

          {/* Universal Camera + Calibrate + Stance/Skin + Sound */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {section !== 'interactive' && settings.fighterSource === '3d' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    skin: (settings.skin === 'athletic' ? 'holo' : 'athletic') as BoxerSkin,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] font-semibold text-[#E2E8F0] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>{settings.skin === 'athletic' ? (lang === 'ar' ? 'واقعي' : '3D') : 'Holo'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  stance: (settings.stance === 'orthodox' ? 'southpaw' : 'orthodox') as Stance,
                })
              }
              className="px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] font-semibold text-[#E2E8F0] cursor-pointer"
            >
              {settings.stance === 'orthodox' ? 'Orthodox' : 'Southpaw'}
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-[#064E3B] border-[#10B981]/60 text-[#ECFDF5]'
                  : 'bg-[#161B26] hover:bg-[#1E2534] border-white/10 text-[#38BDF8]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>
                {cameraActive
                  ? lang === 'ar'
                    ? 'إيقاف الكاميرا'
                    : 'Cam On'
                  : lang === 'ar'
                  ? 'تفعيل الكاميرا'
                  : 'Camera'}
              </span>
            </button>

            {cameraActive && (
              <button
                type="button"
                onClick={onCalibrateCamera}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] font-semibold text-[#F59E0B] cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'معايرة' : 'Calibrate'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ voiceCoachEnabled: !settings.voiceCoachEnabled })
              }
              title={lang === 'ar' ? 'تفعيل أو إيقاف صوت المدرب الناطق' : 'Toggle Voice Coach'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                settings.voiceCoachEnabled
                  ? 'bg-[#DC2626]/20 border-[#DC2626]/60 text-white'
                  : 'bg-[#161B26] border-white/10 text-[#94A3B8]'
              }`}
            >
              {settings.voiceCoachEnabled ? (
                <Mic className="w-3.5 h-3.5 text-[#EF4444]" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'ar' ? 'المدرب' : 'Coach'}</span>
            </button>

            {settings.voiceCoachEnabled && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const order: VoiceCoachLang[] = ['en', 'ar', 'both'];
                    const next = order[(order.indexOf(settings.voiceCoachLang) + 1) % order.length];
                    onUpdateSettings({ voiceCoachLang: next });
                  }}
                  title={lang === 'ar' ? 'تغيير لغة المدرب الصوتي' : 'Cycle Voice Language'}
                  className="px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] font-bold text-[#F59E0B] uppercase cursor-pointer"
                >
                  {settings.voiceCoachLang === 'both' ? 'EN+AR' : settings.voiceCoachLang.toUpperCase()}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      voiceCalloutFormat:
                        settings.voiceCalloutFormat === 'numbers' ? 'names' : 'numbers',
                    })
                  }
                  title={
                    lang === 'ar'
                      ? 'التبديل بين نداء الأرقام السريع (1-2-3) أو أسماء اللكمات'
                      : 'Toggle Boxing Numbers (1-2-3) vs Names'
                  }
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-bold cursor-pointer ${
                    settings.voiceCalloutFormat === 'numbers'
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#E0F2FE]'
                      : 'bg-[#161B26] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {settings.voiceCalloutFormat === 'numbers' ? '1-2-3' : 'ABC'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={lang === 'ar' ? 'تبديل الصوت' : 'Toggle Sound'}
              className="p-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[#E2E8F0] cursor-pointer"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#94A3B8]" />
              )}
            </button>
          </div>
        </div>

        {/* SECTION: ARENA (Shadowboxing + Fighting Styles + Structured Camps) */}
        {section === 'arena' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-[200px]">
                <select
                  value={selectedComboId}
                  onChange={(e) => onSelectCombo(e.target.value)}
                  className="flex-1 min-w-[155px] max-w-xs bg-[#141923] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <option value="auto">
                    {lang === 'ar'
                      ? `كومبوهات متنوعة تلقائياً (${combos.length})`
                      : `Auto Variety (${combos.length} combos)`}
                  </option>
                  {combos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn} (
                      {c.moves.map((m) => BOXING_MOVES[m].code).join('-')})
                    </option>
                  ))}
                </select>

                <select
                  value={settings.fighterStyle}
                  onChange={(e) =>
                    onUpdateSettings({ fighterStyle: e.target.value as FighterStyleId })
                  }
                  title={lang === 'ar' ? 'مدرسة الملاكمة' : 'Fighting Style'}
                  className="bg-[#141923] border border-[#F59E0B]/35 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#FEF3C7]"
                >
                  {(Object.keys(FIGHTER_STYLE_PROFILES) as FighterStyleId[]).map((sid) => {
                    const st = FIGHTER_STYLE_PROFILES[sid];
                    return (
                      <option key={sid} value={sid}>
                        {lang === 'ar' ? st.nameAr : st.nameEn}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={onOpenCamps}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626]/20 hover:bg-[#DC2626]/35 border border-[#DC2626]/60 text-xs font-bold text-white cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{lang === 'ar' ? 'المعسكرات' : 'Camps'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenFighterCard}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141923] hover:bg-[#1E2534] border border-white/12 text-xs font-bold text-[#F59E0B] cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'بطاقتي' : 'Card'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      shadowVoiceStyle:
                        settings.shadowVoiceStyle === 'each_move' ? 'combo_first' : 'each_move',
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-[#141923] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-[#38BDF8] cursor-pointer"
                >
                  {settings.shadowVoiceStyle === 'each_move'
                    ? lang === 'ar'
                      ? 'نطق: كل حركة'
                      : 'Each Move'
                    : lang === 'ar'
                    ? 'نطق: الكومبو'
                    : 'Full Combo'}
                </button>

                <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <input
                    type="range"
                    min={0.4}
                    max={1.5}
                    step={0.05}
                    value={settings.tempoSpeed}
                    onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                    className="w-20 accent-[#DC2626] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-white w-9 text-end">
                    {settings.tempoSpeed.toFixed(2)}x
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {quickStrikes.map((mvId) => {
                const mv = BOXING_MOVES[mvId];
                return (
                  <button
                    key={mvId}
                    type="button"
                    onClick={() => onTriggerManualStrike(mvId)}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                    <span className="font-display text-sm font-bold text-[#F59E0B] ms-1">
                      {mv.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTION: INTERACTIVE POV MODES (Mitts, Heavy Bag, Sticks, Counter, Tactics) */}
        {section === 'interactive' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            {/* MITTS — Real-World Hands-Free Pad Work (Auto-paced + Camera Scored) */}
            {interactiveSubMode === 'mitts' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'varied', ar: 'كومبوهات متنوعة', en: 'Varied Combos' },
                        { id: 'repeat', ar: 'تكرار الكومبو', en: 'Repeat Combo' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateSettings({ mittRepeatMode: m.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          settings.mittRepeatMode === m.id
                            ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                            : 'bg-[#141923] border-white/[0.08] text-[#94A3B8]'
                        }`}
                      >
                        {lang === 'ar' ? m.ar : m.en}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          shadowVoiceStyle:
                            settings.shadowVoiceStyle === 'each_move' ? 'combo_first' : 'each_move',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#141923] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-[#38BDF8] cursor-pointer"
                    >
                      {settings.shadowVoiceStyle === 'each_move'
                        ? lang === 'ar'
                          ? 'نطق: كل لكمة'
                          : 'Each Punch'
                        : lang === 'ar'
                        ? 'نطق: الكومبو'
                        : 'Full Combo'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-1 justify-end min-w-[200px]">
                    <select
                      value={selectedComboId}
                      onChange={(e) => onSelectCombo(e.target.value)}
                      className="flex-1 min-w-[140px] max-w-[210px] bg-[#141923] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <option value="auto">
                        {lang === 'ar' ? `كل الكومبوهات (${combos.length})` : `All Combos (${combos.length})`}
                      </option>
                      {combos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ar' ? c.nameAr : c.nameEn}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] bg-[#141923] border border-white/10 rounded-lg px-2.5 py-1.5">
                      <span>{lang === 'ar' ? 'السرعة' : 'Pace'}</span>
                      <input
                        type="range"
                        min={0.45}
                        max={1.5}
                        step={0.05}
                        value={settings.tempoSpeed}
                        onChange={(e) =>
                          onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })
                        }
                        className="w-20 accent-[#DC2626] cursor-pointer"
                      />
                      <span className="font-mono-tabular text-white w-9 text-end">
                        {settings.tempoSpeed.toFixed(2)}x
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                    cameraActive
                      ? 'bg-[#064E3B]/35 border-[#10B981]/45 text-[#D1FAE5]'
                      : 'bg-[#141923] border-white/[0.08] text-[#CBD5E1]'
                  }`}
                >
                  <span className="font-medium leading-relaxed">
                    {cameraActive
                      ? lang === 'ar'
                        ? 'الكاميرا نشطة — وجّه لكماتك الحقيقية نحو الكف لتقييم الدقة وحساب النقاط تلقائياً.'
                        : 'Camera Live — Throw real punches at each mitt for automatic accuracy & score.'
                      : lang === 'ar'
                      ? 'تدريب واقعي بدون لمس — المدرب ينطق ويحرّك الكف تلقائياً (افتح الكاميرا لتقييم أدائك وحساب النقاط).'
                      : 'Hands-Free Real Pad Work — Coach calls & moves mitts automatically (enable Camera for live scoring).'}
                  </span>
                  {!cameraActive && (
                    <button
                      type="button"
                      onClick={onToggleCamera}
                      className="shrink-0 px-2.5 py-1 rounded-md bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/40 text-[11px] font-bold text-[#7DD3FC] cursor-pointer"
                    >
                      {lang === 'ar' ? 'تفعيل الكاميرا' : 'Enable Cam'}
                    </button>
                  )}
                </div>
              </>
            )}

            {/* HEAVY BAG */}
            {interactiveSubMode === 'heavybag' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(Object.keys(HEAVY_BAG_PHASES) as HeavyBagPhase[]).map((phase) => {
                      const info = HEAVY_BAG_PHASES[phase];
                      const active = heavyBagPhase === phase;
                      return (
                        <button
                          key={phase}
                          type="button"
                          onClick={() => onSelectHeavyBagPhase(phase)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'bg-white/15 text-white border-white/35'
                              : 'bg-[#141923] text-[#94A3B8] border-white/[0.08]'
                          }`}
                        >
                          {lang === 'ar' ? info.nameAr : info.nameEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <button
                      type="button"
                      onClick={onToggleBagSensor}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        bagSensor.active
                          ? 'bg-[#064E3B] border-[#10B981] text-[#ECFDF5]'
                          : 'bg-[#141923] border-white/12 text-[#F59E0B] hover:bg-[#1E2534]'
                      }`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>
                        {bagSensor.active
                          ? lang === 'ar'
                            ? `حساس الكيس: ${bagSensor.lastForceG}G (${bagSensor.strikesPerMin}/د)`
                            : `Bag Sensor: ${bagSensor.lastForceG}G (${bagSensor.strikesPerMin} SPM)`
                          : lang === 'ar'
                          ? 'حساس اهتزاز الكيس'
                          : 'Bag Motion Sensor'}
                      </span>
                    </button>

                    <select
                      value={settings.heavyBagSwitchSec}
                      onChange={(e) =>
                        onUpdateSettings({
                          heavyBagSwitchSec: Number(e.target.value) as 0 | 20 | 30 | 45 | 60,
                        })
                      }
                      className="bg-[#141923] border border-white/12 rounded-lg px-2 py-1.5 text-xs font-semibold text-white"
                    >
                      <option value={0}>{lang === 'ar' ? 'تبديل يدوي' : 'Manual Switch'}</option>
                      <option value={20}>{lang === 'ar' ? 'تبديل كل 20ث' : 'Auto 20s'}</option>
                      <option value={30}>{lang === 'ar' ? 'تبديل كل 30ث' : 'Auto 30s'}</option>
                      <option value={45}>{lang === 'ar' ? 'تبديل كل 45ث' : 'Auto 45s'}</option>
                      <option value={60}>{lang === 'ar' ? 'تبديل كل 60ث' : 'Auto 60s'}</option>
                    </select>
                  </div>
                </div>
                {bagSensor.error && (
                  <p className="text-[11px] text-[#FCA5A5]">{bagSensor.error}</p>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {quickStrikes.map((mvId) => {
                    const mv = BOXING_MOVES[mvId];
                    return (
                      <button
                        key={mvId}
                        type="button"
                        onClick={() => onTriggerManualStrike(mvId)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                      >
                        <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                        <span className="font-display text-sm font-bold text-[#F59E0B]">{mv.code}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* STICKS */}
            {interactiveSubMode === 'sticks' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'slow', ar: 'بطيئة', en: 'Slow' },
                        { id: 'medium', ar: 'متوسطة', en: 'Medium' },
                        { id: 'fast', ar: 'سريعة', en: 'Fast' },
                      ] as { id: StickSpeedPreset; ar: string; en: string }[]
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stickSpeed: sp.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          settings.stickSpeed === sp.id
                            ? 'bg-[#DC2626]/25 border-[#DC2626] text-white'
                            : 'bg-[#141923] border-white/[0.08] text-[#94A3B8]'
                        }`}
                      >
                        {lang === 'ar' ? sp.ar : sp.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1 p-0.5 bg-[#141923] border border-white/10 rounded-lg">
                      {(
                        [
                          { id: 'dodge', ar: 'نطق التفادي', en: 'Dodge' },
                          { id: 'strike', ar: 'نطق الضربة', en: 'Strike' },
                          { id: 'silent', ar: 'صامت', en: 'Silent' },
                        ] as { id: StickAudioMode; ar: string; en: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onUpdateSettings({ stickAudioMode: m.id })}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                            settings.stickAudioMode === m.id
                              ? 'bg-[#DC2626] text-white'
                              : 'text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {lang === 'ar' ? m.ar : m.en}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ stickComboMode: !settings.stickComboMode })
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        settings.stickComboMode
                          ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FEF3C7]'
                          : 'bg-[#141923] border-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {settings.stickComboMode
                        ? lang === 'ar'
                          ? 'كومبو عصي متتالي'
                          : 'Stick Combos ON'
                        : lang === 'ar'
                        ? 'ضربات فردية'
                        : 'Single Strikes'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_left')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'انزلاق يسار' : 'Slip Left'}</span>
                    <span className="font-mono-tabular text-[#38BDF8]">A</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('roll_left')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'دحرجة / انخفاض' : 'Roll / Duck'}</span>
                    <span className="font-mono-tabular text-[#F59E0B]">S</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_right')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'انزلاق يمين' : 'Slip Right'}</span>
                    <span className="font-mono-tabular text-[#38BDF8]">D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('pull_back')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'سحب للخلف' : 'Pull Back'}</span>
                    <span className="font-mono-tabular text-[#10B981]">W</span>
                  </button>
                </div>
              </>
            )}

            {/* COUNTER */}
            {interactiveSubMode === 'counter' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#94A3B8]">
                    {lang === 'ar'
                      ? '1) تفادَ ضربة العصا ← 2) اضرب الكف المضاد فور ظهوره!'
                      : '1) Evade incoming stick -> 2) Punch the counter focus mitt!'}
                  </p>
                  <div className="flex items-center gap-1 p-0.5 bg-[#141923] border border-white/10 rounded-lg">
                    {(
                      [
                        { id: 'dodge', ar: 'نطق التفادي', en: 'Dodge' },
                        { id: 'strike', ar: 'نطق الضربة', en: 'Strike' },
                        { id: 'silent', ar: 'صامت', en: 'Silent' },
                      ] as { id: StickAudioMode; ar: string; en: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateSettings({ stickAudioMode: m.id })}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                          settings.stickAudioMode === m.id
                            ? 'bg-[#DC2626] text-white'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? m.ar : m.en}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_left')}
                    className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'يسار (A)' : 'Slip L'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('roll_left')}
                    className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'دحرجة (S)' : 'Roll'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_right')}
                    className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'يمين (D)' : 'Slip R'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('pull_back')}
                    className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'سحب (W)' : 'Pull'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {sparringCounters.map((mvId) => {
                    const mv = BOXING_MOVES[mvId];
                    return (
                      <button
                        key={mvId}
                        type="button"
                        onClick={() => onTriggerManualStrike(mvId)}
                        className="py-1.5 px-2 rounded-lg bg-[#1A1418] hover:bg-[#2A171C] border border-[#DC2626]/35 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
                      >
                        <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                        <span className="font-display font-bold text-[#F59E0B]">{mv.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TACTICS FEINT & DECISION */}
            {interactiveSubMode === 'tactics' && (
              <div className="flex flex-col gap-2">
                <div className="text-xs text-[#E2E8F0] bg-[#151A24] border border-white/[0.08] rounded-lg px-3 py-2 text-center font-semibold">
                  {lang === 'ar'
                    ? 'أخضر = اضرب الكف الصحيح | أحمر = تفادَ | أصفر = تراجع للخلف'
                    : 'GREEN = Hit Correct Mitt | RED = Evade / Slip | YELLOW = Pull / Step Back'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTriggerManualStrike('jab')}
                    className="py-2 px-2.5 rounded-lg bg-[#064E3B]/70 hover:bg-[#065F46] border border-[#10B981]/50 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'ضرب يسار (1)' : 'Hit Left (1)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualStrike('cross')}
                    className="py-2 px-2.5 rounded-lg bg-[#064E3B]/70 hover:bg-[#065F46] border border-[#10B981]/50 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'ضرب يمين (2)' : 'Hit Right (2)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_left')}
                    className="py-2 px-2.5 rounded-lg bg-[#7F1D1D]/70 hover:bg-[#991B1B] border border-[#EF4444]/50 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'تفادَ (أحمر)' : 'Evade (Red)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('pull_back')}
                    className="py-2 px-2.5 rounded-lg bg-[#78350F]/70 hover:bg-[#92400E] border border-[#F59E0B]/50 text-xs font-bold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'تراجع (أصفر)' : 'Back (Yellow)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION: COMBOS (70-Combo Library + Drill Repeat Mode + Custom Builder) */}
        {section === 'combos' && (
          <div className="pt-2.5 flex flex-col gap-2.5">
            {/* Drill Repeat Mode Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141923] border border-white/[0.08] rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ drillEnabled: !settings.drillEnabled })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    settings.drillEnabled
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#1D2432] text-[#94A3B8]'
                  }`}
                >
                  {settings.drillEnabled
                    ? lang === 'ar'
                      ? 'وضع الإتقان: نشط'
                      : 'Drill Mode: ON'
                    : lang === 'ar'
                    ? 'وضع الإتقان: متوقف'
                    : 'Drill Mode: OFF'}
                </button>

                <select
                  value={settings.drillTargetReps}
                  onChange={(e) =>
                    onUpdateSettings({ drillTargetReps: Number(e.target.value) })
                  }
                  className="bg-[#0D1118] border border-white/12 rounded-lg px-2 py-1 text-xs font-semibold text-white"
                >
                  {[5, 10, 15, 20].map((r) => (
                    <option key={r} value={r}>
                      {lang === 'ar' ? `${r} تكرارات` : `${r} Reps`}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedComboId === 'auto' ? combos[0]?.id ?? 'auto' : selectedComboId}
                  onChange={(e) => onSelectCombo(e.target.value)}
                  className="max-w-[210px] sm:max-w-xs bg-[#0D1118] border border-white/12 rounded-lg px-2 py-1 text-xs font-semibold text-white"
                >
                  {combos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono-tabular font-bold text-[#38BDF8]">
                  {lang === 'ar' ? 'الإتقان:' : 'Mastery:'} {drillRepsDone} /{' '}
                  {settings.drillTargetReps}
                </span>
                <button
                  type="button"
                  onClick={onResetDrillReps}
                  className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {lang === 'ar' ? 'تصفير' : 'Reset'}
                </button>
              </div>
            </div>

            {/* Custom Combo Builder Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={labName}
                onChange={(e) => onChangeLabName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم كومبو مخصص...' : 'Custom combo name...'}
                className="w-32 sm:w-40 bg-[#141923] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-[#64748B]"
              />
              <div className="flex-1 min-w-[140px] flex items-center gap-1.5 overflow-x-auto bg-[#090B0E] border border-white/[0.08] rounded-lg px-2.5 py-1.5 min-h-[32px]">
                {labSequence.length === 0 ? (
                  <span className="text-xs text-[#64748B]">
                    {lang === 'ar' ? 'اضغط على الحركات بالأسفل...' : 'Tap moves below...'}
                  </span>
                ) : (
                  labSequence.map((mv, idx) => (
                    <span
                      key={`${mv}-${idx}`}
                      className="text-xs font-bold text-[#F59E0B] whitespace-nowrap"
                    >
                      {BOXING_MOVES[mv].code}
                      {idx < labSequence.length - 1 ? ' → ' : ''}
                    </span>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={onPlayLabCombo}
                disabled={labSequence.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'ar' ? 'عرض' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={onSaveLabCombo}
                disabled={labSequence.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] disabled:opacity-40 border border-white/12 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={onPopLabMove}
                disabled={labSequence.length === 0}
                className="p-1.5 rounded-lg bg-[#161B26] disabled:opacity-40 border border-white/10 text-[#CBD5E1] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClearLab}
                disabled={labSequence.length === 0}
                className="p-1.5 rounded-lg bg-[#161B26] disabled:opacity-40 border border-white/10 text-[#CBD5E1] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeLabMove && (
              <div className="text-[11px] text-[#CBD5E1] bg-[#141923] border border-white/[0.08] rounded-lg px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-[#F59E0B] me-1">
                    {BOXING_MOVES[activeLabMove].code}:
                  </strong>
                  {lang === 'ar'
                    ? BOXING_MOVES[activeLabMove].tipAr
                    : BOXING_MOVES[activeLabMove].tipEn}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[0.4, 0.7, 1.0].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onUpdateSettings({ tempoSpeed: sp })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular cursor-pointer ${
                        Math.abs(settings.tempoSpeed - sp) < 0.06
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 max-h-24 overflow-y-auto">
              {MOVE_LIST.map((mv) => (
                <button
                  key={mv.id}
                  type="button"
                  onClick={() => onAddLabMove(mv.id)}
                  className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/[0.08] text-[11px] text-white cursor-pointer"
                >
                  <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                  <span className="inline-flex items-center font-display font-bold text-[#F59E0B] shrink-0">
                    <Plus className="w-2.5 h-2.5" />
                    {mv.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SECTION: LIVE AI SPARRING */}
        {section === 'sparring' && (
          <div className="pt-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <span>
                {lang === 'ar'
                  ? 'تفادَ ضربات الملاكم بالكاميرا أو الأزرار ثم رد فوراً في نافذة الكاونتر!'
                  : 'Evade incoming punches with camera or buttons, then fire back in the counter window!'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={settings.tempoSpeed}
                  onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                  className="w-20 accent-[#DC2626] cursor-pointer"
                />
                <span className="font-mono-tabular text-white">{settings.tempoSpeed.toFixed(2)}x</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => onTriggerManualDodge('slip_left')}
                className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'تفادي يسار' : 'Slip L'}
              </button>
              <button
                type="button"
                onClick={() => onTriggerManualDodge('roll_left')}
                className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'دحرجة' : 'Roll'}
              </button>
              <button
                type="button"
                onClick={() => onTriggerManualDodge('slip_right')}
                className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'تفادي يمين' : 'Slip R'}
              </button>
              <button
                type="button"
                onClick={() => onTriggerManualDodge('pull_back')}
                className="py-2 px-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {lang === 'ar' ? 'سحب للخلف' : 'Pull Back'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {sparringCounters.map((mvId) => {
                const mv = BOXING_MOVES[mvId];
                return (
                  <button
                    key={mvId}
                    type="button"
                    onClick={() => onTriggerManualStrike(mvId)}
                    className="py-1.5 px-2 rounded-lg bg-[#1A1418] hover:bg-[#2A171C] border border-[#DC2626]/35 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                    <span className="font-display font-bold text-[#F59E0B]">{mv.code}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTION: HEAD MOVEMENT & FOOTWORK */}
        {section === 'headfoot' && (
          <div className="pt-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'both', ar: 'الرأس + القدمين', en: 'Both' },
                    { id: 'head', ar: 'حركة الرأس', en: 'Head Only' },
                    { id: 'foot', ar: 'حركة القدمين', en: 'Footwork Only' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSelectHeadFootFocus(f.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      headFootFocus === f.id
                        ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                        : 'bg-[#141923] border-white/[0.08] text-[#94A3B8]'
                    }`}
                  >
                    {lang === 'ar' ? f.ar : f.en}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <input
                  type="range"
                  min={0.5}
                  max={1.4}
                  step={0.05}
                  value={settings.tempoSpeed}
                  onChange={(e) => onUpdateSettings({ tempoSpeed: parseFloat(e.target.value) })}
                  className="w-20 accent-[#DC2626] cursor-pointer"
                />
                <span className="font-mono-tabular text-white">{settings.tempoSpeed.toFixed(2)}x</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {headFootButtons.map((mvId) => {
                const mv = BOXING_MOVES[mvId];
                return (
                  <button
                    key={mvId}
                    type="button"
                    onClick={() => onTriggerHeadFootAction(mvId)}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                    <span className="font-mono-tabular text-[#38BDF8] ms-1">{mv.code}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
