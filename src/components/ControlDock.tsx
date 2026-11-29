import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ArenaSubMode,
  BoxerSkin,
  CameraPreset,
  ComboDefinition,
  HeadFootFocus,
  HeavyBagPhase,
  Lang,
  MainSection,
  MoveId,
  ReflexSubMode,
  Stance,
  TacticsArchetype,
} from '../types/boxing';
import {
  ARCHETYPE_PROFILES,
  BOXING_MOVES,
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
  arenaSubMode: ArenaSubMode;
  onSelectArenaSubMode: (m: ArenaSubMode) => void;
  reflexSubMode: ReflexSubMode;
  onSelectReflexSubMode: (m: ReflexSubMode) => void;
  headFootFocus: HeadFootFocus;
  onSelectHeadFootFocus: (f: HeadFootFocus) => void;
  combos: ComboDefinition[];
  selectedComboId: string;
  onSelectCombo: (id: string) => void;
  heavyBagPhase: HeavyBagPhase;
  onSelectHeavyBagPhase: (p: HeavyBagPhase) => void;
  tacticsArchetype: TacticsArchetype;
  onSelectTacticsArchetype: (a: TacticsArchetype) => void;
  tempoSpeed: number;
  onChangeTempo: (speed: number) => void;
  stance: Stance;
  onChangeStance: (s: Stance) => void;
  skin: BoxerSkin;
  onChangeSkin: (sk: BoxerSkin) => void;
  cameraPreset: CameraPreset;
  onChangeCameraPreset: (p: CameraPreset) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  cameraActive: boolean;
  onToggleCamera: () => void;
  onTriggerManualStrike: (move: Exclude<MoveId, 'idle'>) => void;
  onTriggerManualDodge: (dodge: 'slip_left' | 'slip_right' | 'roll_left') => void;
  onTriggerHeadFootAction: (move: Exclude<MoveId, 'idle'>) => void;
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
}

export function ControlDock({
  lang,
  collapsed,
  onToggleCollapse,
  section,
  arenaSubMode,
  onSelectArenaSubMode,
  reflexSubMode,
  onSelectReflexSubMode,
  headFootFocus,
  onSelectHeadFootFocus,
  combos,
  selectedComboId,
  onSelectCombo,
  heavyBagPhase,
  onSelectHeavyBagPhase,
  tacticsArchetype,
  onSelectTacticsArchetype,
  tempoSpeed,
  onChangeTempo,
  stance,
  onChangeStance,
  skin,
  onChangeSkin,
  cameraPreset,
  onChangeCameraPreset,
  soundEnabled,
  onToggleSound,
  cameraActive,
  onToggleCamera,
  onTriggerManualStrike,
  onTriggerManualDodge,
  onTriggerHeadFootAction,
  labSequence,
  labName,
  onChangeLabName,
  onAddLabMove,
  onClearLab,
  onPopLabMove,
  onPlayLabCombo,
  onSaveLabCombo,
  activeLabMove,
}: ControlDockProps) {
  if (section === 'profile') return null;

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

  const cameraLabels: { id: CameraPreset; ar: string; en: string }[] = [
    { id: 'front', ar: 'أمامي', en: 'Front' },
    { id: 'corner', ar: 'زاوية', en: 'Corner' },
    { id: 'pov', ar: 'خصم', en: 'POV' },
    { id: 'side', ar: 'جانبي', en: 'Side' },
  ];

  const headFootButtons: Exclude<MoveId, 'idle'>[] =
    headFootFocus === 'head'
      ? HEAD_DRILL_MOVES
      : headFootFocus === 'foot'
      ? FOOT_DRILL_MOVES
      : [...HEAD_DRILL_MOVES, ...FOOT_DRILL_MOVES];

  return (
    <div className="relative md:fixed md:bottom-4 md:left-1/2 md:-translate-x-1/2 z-30 w-full md:w-[min(980px,95vw)] flex flex-col items-center shrink-0 md:pointer-events-none bg-[#0D1118] md:bg-transparent border-t border-white/[0.08] md:border-t-0">
      {/* Desktop Zen / Cinema Toggle Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="hidden md:inline-flex pointer-events-auto mb-1.5 items-center gap-1.5 px-3.5 py-1 rounded-lg bg-[#11151E] border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-white/30 transition-colors cursor-pointer"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>
          {collapsed
            ? lang === 'ar'
              ? 'إظهار لوحة التحكم (H)'
              : 'Show Controls (H)'
            : lang === 'ar'
            ? 'وضع المشاهدة الكاملة (H)'
            : 'Hide Controls (H)'}
        </span>
      </button>

      {/* Main Dock Panel (solid dark obsidian, docks below viewport on mobile, floats on desktop) */}
      <div
        className={`pointer-events-auto w-full bg-[#0D1118]/98 md:border md:border-white/[0.12] md:rounded-2xl md:shadow-2xl transition-transform duration-200 ${
          collapsed
            ? 'md:translate-y-[125%] md:opacity-0 md:pointer-events-none md:h-0 md:overflow-hidden p-3'
            : 'translate-y-0 opacity-100 p-3 md:p-4'
        }`}
      >
        {/* Top Row inside Dock: Sub-mode Switcher + Quick 3D Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 md:pb-3 border-b border-white/[0.08]">
          {/* Sub-mode tabs */}
          {section === 'arena' && (
            <div className="flex items-center gap-1 p-1 bg-[#161B26] rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'shadow', ar: 'ملاكمة الظل', en: 'Shadowboxing' },
                  { id: 'mitts', ar: 'كفوف 3D', en: 'Focus Mitts' },
                  { id: 'heavybag', ar: 'الكيس الثقيل', en: 'Heavy Bag' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectArenaSubMode(t.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    arenaSubMode === t.id
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? t.ar : t.en}
                </button>
              ))}
            </div>
          )}

          {section === 'reflex' && (
            <div className="flex items-center gap-1 p-1 bg-[#161B26] rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'sparring', ar: 'اسبارنج AI', en: 'AI Sparring' },
                  { id: 'headfoot', ar: 'الرأس والقدمين', en: 'Head & Foot' },
                  { id: 'sticks', ar: 'عصي 3D', en: 'Sticks 3D' },
                  { id: 'counter', ar: 'تفادي ورد', en: 'Counter' },
                  { id: 'tactics', ar: 'تكتيك', en: 'Tactics' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectReflexSubMode(t.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    reflexSubMode === t.id
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? t.ar : t.en}
                </button>
              ))}
            </div>
          )}

          {section === 'lab' && (
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <span>
                {lang === 'ar' ? 'مختبر تصميم الكومبوهات (3D Slow-Mo)' : '3D Combo Lab Builder'}
              </span>
            </div>
          )}

          {/* Compact 3D viewport tools */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onChangeSkin(skin === 'athletic' ? 'holo' : 'athletic')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] sm:text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>
                {skin === 'athletic'
                  ? lang === 'ar'
                    ? 'واقعي'
                    : 'Athletic'
                  : lang === 'ar'
                  ? 'هولوجرام'
                  : 'Holo'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeStance(stance === 'orthodox' ? 'southpaw' : 'orthodox')}
              className="px-2 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[11px] sm:text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer"
            >
              {stance === 'orthodox' ? 'Orthodox' : 'Southpaw'}
            </button>

            <div className="hidden lg:flex items-center gap-0.5 p-0.5 bg-[#161B26] rounded-lg border border-white/10">
              {cameraLabels.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCameraPreset(cam.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    cameraPreset === cam.id
                      ? 'bg-white/15 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? cam.ar : cam.en}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleCamera}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-[#064E3B] border-[#10B981]/50 text-[#ECFDF5]'
                  : 'bg-[#161B26] hover:bg-[#1E2534] border-white/10 text-[#E2E8F0]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {cameraActive
                  ? lang === 'ar'
                    ? 'الكاميرا نشطة'
                    : 'Cam On'
                  : lang === 'ar'
                  ? 'الكاميرا'
                  : 'Camera'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={lang === 'ar' ? 'تبديل الصوت' : 'Toggle Sound'}
              className="p-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-[#E2E8F0] cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#94A3B8]" />
              )}
            </button>
          </div>
        </div>

        {/* Contextual Controls: ARENA */}
        {section === 'arena' && (
          <div className="pt-2.5 md:pt-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {arenaSubMode === 'heavybag' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(Object.keys(HEAVY_BAG_PHASES) as HeavyBagPhase[]).map((phase) => {
                    const info = HEAVY_BAG_PHASES[phase];
                    const active = heavyBagPhase === phase;
                    return (
                      <button
                        key={phase}
                        type="button"
                        onClick={() => onSelectHeavyBagPhase(phase)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/10 text-white border-white/30'
                            : 'bg-[#141923] text-[#94A3B8] border-white/[0.06] hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? info.nameAr : info.nameEn}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <label htmlFor="combo-select" className="text-xs text-[#94A3B8] whitespace-nowrap">
                    {lang === 'ar' ? 'الكومبو:' : 'Combo:'}
                  </label>
                  <select
                    id="combo-select"
                    value={selectedComboId}
                    onChange={(e) => onSelectCombo(e.target.value)}
                    className="flex-1 max-w-xs bg-[#141923] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#DC2626]"
                  >
                    <option value="auto">
                      {lang === 'ar'
                        ? `تلقائي متنوع (${combos.length} كومبو)`
                        : `Auto Variety (${combos.length} combos)`}
                    </option>
                    {combos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ar' ? c.nameAr : c.nameEn} (
                        {c.moves.map((m) => BOXING_MOVES[m].code).join('-')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <span className="whitespace-nowrap">{lang === 'ar' ? 'السرعة' : 'Tempo'}</span>
                <input
                  type="range"
                  min={0.35}
                  max={1.35}
                  step={0.05}
                  value={tempoSpeed}
                  onChange={(e) => onChangeTempo(parseFloat(e.target.value))}
                  className="w-20 sm:w-24 accent-[#DC2626] cursor-pointer"
                />
                <span className="font-mono-tabular text-white w-10 text-end">
                  {tempoSpeed.toFixed(2)}x
                </span>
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
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] active:scale-[0.98] border border-white/[0.08] text-xs font-semibold text-white transition-all cursor-pointer"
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

        {/* Contextual Controls: SPARRING & REFLEX */}
        {section === 'reflex' && (
          <div className="pt-2.5 md:pt-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {reflexSubMode === 'tactics' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(Object.keys(ARCHETYPE_PROFILES) as TacticsArchetype[]).map((arch) => {
                    const info = ARCHETYPE_PROFILES[arch];
                    const active = tacticsArchetype === arch;
                    return (
                      <button
                        key={arch}
                        type="button"
                        onClick={() => onSelectTacticsArchetype(arch)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                            : 'bg-[#141923] border-white/[0.08] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? info.nameAr : info.nameEn}
                      </button>
                    );
                  })}
                </div>
              ) : reflexSubMode === 'headfoot' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'both', ar: 'الرأس + القدمين', en: 'Head + Footwork' },
                      { id: 'head', ar: 'حركة الرأس فقط', en: 'Head Only' },
                      { id: 'foot', ar: 'حركة القدمين فقط', en: 'Footwork Only' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelectHeadFootFocus(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        headFootFocus === f.id
                          ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                          : 'bg-[#141923] border-white/[0.08] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {lang === 'ar' ? f.ar : f.en}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8]">
                  {reflexSubMode === 'sparring'
                    ? lang === 'ar'
                      ? 'تفادَ ضربات الخصم (A/S/D أو الكاميرا) ثم رد فور فتح نافذة الكاونتر!'
                      : 'Evade incoming AI attacks (A/S/D or Camera) then fire back in the counter window!'
                    : lang === 'ar'
                    ? 'تفادَ عصي 3D بحركة الرأس بالكاميرا أو بالأزرار (A يسار · S انخفاض · D يمين)'
                    : 'Evade 3D sticks with Camera head tracking or keys (A Slip L · S Duck · D Slip R)'}
                </p>
              )}

              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <span>{lang === 'ar' ? 'الإيقاع' : 'Pace'}</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.35}
                  step={0.05}
                  value={tempoSpeed}
                  onChange={(e) => onChangeTempo(parseFloat(e.target.value))}
                  className="w-20 sm:w-24 accent-[#DC2626] cursor-pointer"
                />
                <span className="font-mono-tabular text-white w-10 text-end">
                  {tempoSpeed.toFixed(2)}x
                </span>
              </div>
            </div>

            {reflexSubMode === 'headfoot' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {headFootButtons.map((mvId) => {
                  const mv = BOXING_MOVES[mvId];
                  return (
                    <button
                      key={mvId}
                      type="button"
                      onClick={() => onTriggerHeadFootAction(mvId)}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#151A24] hover:bg-[#1E2534] active:scale-[0.98] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                    >
                      <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                      <span className="font-mono-tabular text-[#38BDF8] ms-1">{mv.code}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_left')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? 'تفادي يسار' : 'Slip Left'}</span>
                    <span className="font-mono-tabular text-[#38BDF8]">A</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('roll_left')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? 'انخفاض / دحرجة' : 'Duck / Roll'}</span>
                    <span className="font-mono-tabular text-[#F59E0B]">S</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerManualDodge('slip_right')}
                    className="py-2 px-2.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{lang === 'ar' ? 'تفادي يمين' : 'Slip Right'}</span>
                    <span className="font-mono-tabular text-[#38BDF8]">D</span>
                  </button>
                </div>

                {reflexSubMode === 'sparring' && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {sparringCounters.map((mvId) => {
                      const mv = BOXING_MOVES[mvId];
                      return (
                        <button
                          key={mvId}
                          type="button"
                          onClick={() => onTriggerManualStrike(mvId)}
                          className="py-1.5 px-2 rounded-lg bg-[#1A1418] hover:bg-[#2A171C] border border-[#DC2626]/30 text-xs font-semibold text-white flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                          <span className="font-display font-bold text-[#F59E0B]">{mv.code}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Contextual Controls: COMBO LAB */}
        {section === 'lab' && (
          <div className="pt-2.5 md:pt-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={labName}
                onChange={(e) => onChangeLabName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الكومبو المخصص...' : 'Custom combo name...'}
                className="w-36 sm:w-44 bg-[#141923] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#DC2626]"
              />
              <div className="flex-1 min-w-[150px] flex items-center gap-1.5 overflow-x-auto bg-[#090B0E] border border-white/[0.08] rounded-lg px-3 py-1.5 min-h-[34px]">
                {labSequence.length === 0 ? (
                  <span className="text-xs text-[#64748B]">
                    {lang === 'ar'
                      ? 'اختر الحركات من الأسفل لبناء سلسلتك'
                      : 'Tap moves below to compose a combo'}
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'ar' ? 'عرض 3D' : 'Preview'}</span>
              </button>
              <button
                type="button"
                onClick={onSaveLabCombo}
                disabled={labSequence.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] disabled:opacity-40 border border-white/12 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={onPopLabMove}
                disabled={labSequence.length === 0}
                title={lang === 'ar' ? 'تراجع' : 'Undo'}
                className="p-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] disabled:opacity-40 border border-white/10 text-[#CBD5E1] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClearLab}
                disabled={labSequence.length === 0}
                title={lang === 'ar' ? 'مسح' : 'Clear'}
                className="p-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] disabled:opacity-40 border border-white/10 text-[#CBD5E1] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeLabMove && (
              <div className="text-xs text-[#CBD5E1] bg-[#141923] border border-white/[0.08] rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="leading-relaxed">
                  <strong className="text-[#F59E0B] me-1.5">
                    {BOXING_MOVES[activeLabMove].code} ·{' '}
                    {lang === 'ar'
                      ? BOXING_MOVES[activeLabMove].nameAr
                      : BOXING_MOVES[activeLabMove].nameEn}
                    :
                  </strong>
                  {lang === 'ar'
                    ? BOXING_MOVES[activeLabMove].tipAr
                    : BOXING_MOVES[activeLabMove].tipEn}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[0.35, 0.65, 1.0].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onChangeTempo(sp)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular cursor-pointer ${
                        Math.abs(tempoSpeed - sp) < 0.06
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-24 sm:max-h-28 overflow-y-auto pe-1">
              {MOVE_LIST.map((mv) => (
                <button
                  key={mv.id}
                  type="button"
                  onClick={() => onAddLabMove(mv.id)}
                  className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/[0.08] text-xs text-white transition-colors cursor-pointer"
                >
                  <span className="truncate">{lang === 'ar' ? mv.nameAr : mv.nameEn}</span>
                  <span className="inline-flex items-center gap-0.5 font-display font-bold text-[#F59E0B] shrink-0">
                    <Plus className="w-3 h-3" />
                    {mv.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
