import { useState } from 'react';
import { BookOpen, Brain, Check, Flame, Play, Shield, Trophy, Zap } from 'lucide-react';
import type {
  DrillsSubTab,
  FightIqScenarioId,
  FighterStyleId,
  Lang,
  MoveId,
  WarmupRoutineId,
} from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';
import {
  ACADEMY_TECHNIQUES,
  FIGHT_IQ_SCENARIOS,
  WARMUP_ROUTINES,
} from '../data/newDrillsData';
import {
  LEGEND_BLUEPRINTS,
  LEGEND_BLUEPRINT_LIST,
  type LegendBlueprint,
  type LegendId,
} from '../data/legendBlueprints';
import { RANGE_PROFILES } from '../engine/sparringAI';

interface DrillsHubPanelProps {
  lang: Lang;
  drillsSubTab: DrillsSubTab;
  onSelectDrillsSubTab: (tab: DrillsSubTab) => void;
  warmupRoutineId: WarmupRoutineId;
  onSelectWarmupRoutine: (id: WarmupRoutineId) => void;
  fightIqScenarioId: FightIqScenarioId;
  onSelectFightIqScenario: (id: FightIqScenarioId) => void;
  onTriggerFightIqAction: (action: string) => void;
  onPreviewAcademyMove: (move: Exclude<MoveId, 'idle'>, speed: number) => void;
  activeFighterStyle: FighterStyleId;
  onPreviewLegendCombo: (moves: Exclude<MoveId, 'idle'>[], title: string, speed: number) => void;
  onLaunchLegendBlueprint: (blueprint: LegendBlueprint) => void;
  onApplyLegendStyle: (blueprint: LegendBlueprint) => void;
  sessionRunning: boolean;
  onStartSession: () => void;
}

export function DrillsHubPanel({
  lang,
  drillsSubTab,
  onSelectDrillsSubTab,
  warmupRoutineId,
  onSelectWarmupRoutine,
  fightIqScenarioId,
  onSelectFightIqScenario,
  onTriggerFightIqAction,
  onPreviewAcademyMove,
  activeFighterStyle,
  onPreviewLegendCombo,
  onLaunchLegendBlueprint,
  onApplyLegendStyle,
  sessionRunning,
  onStartSession,
}: DrillsHubPanelProps) {
  const [academyFilter, setAcademyFilter] = useState<
    'all' | 'punch' | 'defense' | 'footwork' | 'tactics'
  >('all');
  const [selectedTechId, setSelectedTechId] = useState<string>(ACADEMY_TECHNIQUES[0].id);
  const [selectedLegendId, setSelectedLegendId] = useState<LegendId>('tyson');
  const activeLegend = LEGEND_BLUEPRINTS[selectedLegendId];

  const filteredTechs =
    academyFilter === 'all'
      ? ACADEMY_TECHNIQUES
      : ACADEMY_TECHNIQUES.filter((t) => t.category === academyFilter);

  const activeTech =
    filteredTechs.find((t) => t.id === selectedTechId) ?? filteredTechs[0] ?? ACADEMY_TECHNIQUES[0];

  const activeScenario = FIGHT_IQ_SCENARIOS[fightIqScenarioId];
  const activeRoutine = WARMUP_ROUTINES[warmupRoutineId];

  return (
    <div className="pt-2.5 flex flex-col gap-2.5">
      {/* Sub-Tab Segmented Switcher */}
      <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl overflow-x-auto">
        {(
          [
            {
              id: 'warmup',
              ar: 'الإحماء ونط الحبل',
              en: 'Warmup & Rope',
              icon: Flame,
            },
            {
              id: 'fightiq',
              ar: 'سيناريوهات الذكاء القتالي',
              en: 'Fight IQ Scenarios',
              icon: Brain,
            },
            {
              id: 'legends',
              ar: 'أساليب الأبطال',
              en: 'Legends',
              icon: Trophy,
            },
            {
              id: 'academy',
              ar: 'أكاديمية التكنيك',
              en: 'Academy',
              icon: BookOpen,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = drillsSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectDrillsSubTab(tab.id)}
              className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[#0B0D11] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0B0D11]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#EF1F1F]' : ''}`} />
              <span>{lang === 'ar' ? tab.ar : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: WARMUP, JUMP ROPE & COOL-DOWN */}
      {drillsSubTab === 'warmup' && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['prefight', 'jumprope', 'cooldown'] as WarmupRoutineId[]).map((rid) => {
              const r = WARMUP_ROUTINES[rid];
              const active = warmupRoutineId === rid;
              return (
                <button
                  key={rid}
                  type="button"
                  onClick={() => onSelectWarmupRoutine(rid)}
                  className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                      : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">
                      {lang === 'ar' ? r.nameAr : r.nameEn}
                    </span>
                    <span
                      className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                        active ? 'text-[#FACC15]' : 'text-[#D97706]'
                      }`}
                    >
                      {lang === 'ar' ? r.totalMinutesLabelAr : r.totalMinutesLabelEn}
                    </span>
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 truncate ${
                      active ? 'text-white/75' : 'text-[#64748B]'
                    }`}
                  >
                    {lang === 'ar' ? r.subtitleAr : r.subtitleEn}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs">
            <span className="text-[#475569] font-medium truncate">
              {lang === 'ar'
                ? `${activeRoutine.steps.length} مراحل موجّهة بالصوت وإيقاع النبض BPM`
                : `${activeRoutine.steps.length} voice-guided stages with live BPM metronome`}
            </span>
            {!sessionRunning && (
              <button
                type="button"
                onClick={onStartSession}
                className="shrink-0 min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'ar' ? 'ابدأ الروتين' : 'Start Routine'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: FIGHT IQ & RING SCENARIOS */}
      {drillsSubTab === 'fightiq' && (
        <div className="flex flex-col gap-2">
          {/* Scenario Selector Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              ['corner_escape', 'last_30s', 'ring_cut', 'shell_defense', 'if_then'] as FightIqScenarioId[]
            ).map((sid) => {
              const sc = FIGHT_IQ_SCENARIOS[sid];
              const active = fightIqScenarioId === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => onSelectFightIqScenario(sid)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EF1F1F] border-[#EF1F1F] text-white'
                      : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                  }`}
                >
                  {lang === 'ar' ? sc.nameAr : sc.nameEn}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-[11px] text-[#334155]">
            <span className="truncate font-medium">
              {lang === 'ar' ? activeScenario.ruleAr : activeScenario.ruleEn}
            </span>
            {!sessionRunning && (
              <button
                type="button"
                onClick={onStartSession}
                className="shrink-0 min-h-[32px] px-3 py-1 rounded-lg bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
              >
                {lang === 'ar' ? 'ابدأ السيناريو' : 'Start'}
              </button>
            )}
          </div>

          {/* Live Tactical Response Strip (Defense + Footwork + Strikes) */}
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('slip_left')}
              className="min-h-[42px] py-1.5 px-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'يسار' : 'Slip L'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('roll_left')}
              className="min-h-[42px] py-1.5 px-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'دحرجة' : 'Roll'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('block')}
              className="min-h-[42px] py-1.5 px-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] border border-[#0B0D11] text-[11px] font-bold text-white inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Shield className="w-3 h-3 text-[#38BDF8]" />
              <span>{lang === 'ar' ? 'صدّة' : 'Block'}</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('slip_right')}
              className="min-h-[42px] py-1.5 px-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'يمين' : 'Slip R'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pull_back')}
              className="min-h-[42px] py-1.5 px-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0D11] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'سحب' : 'Pull'}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pivot_left')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'دوران يسار' : 'Pivot L'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('step_in')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'تقدم' : 'Step In'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pivot_right')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'دوران يمين' : 'Pivot R'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('cross')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[11px] font-bold text-[#B91C1C] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'كاونتر رأس' : 'Head Shot'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('body_left')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-[11px] font-bold text-[#B45309] cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'ضربة جسم' : 'Body Shot'}
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LEGEND STYLE BLUEPRINTS (Tyson, Mayweather, Lomachenko, Canelo) */}
      {drillsSubTab === 'legends' && (
        <div className="flex flex-col gap-2.5">
          {/* Champion Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {LEGEND_BLUEPRINT_LIST.map((leg) => {
              const active = selectedLegendId === leg.id;
              return (
                <button
                  key={leg.id}
                  type="button"
                  onClick={() => setSelectedLegendId(leg.id)}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border text-start transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                      : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold truncate">
                      {lang === 'ar' ? leg.nameAr : leg.nameEn}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: leg.accentHex }}
                    />
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 truncate ${
                      active ? 'text-white/75' : 'text-[#64748B]'
                    }`}
                  >
                    {lang === 'ar' ? leg.styleTitleAr : leg.styleTitleEn}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Legend Blueprint Detail Card */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3 space-y-2.5 max-h-[300px] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-[#0B0D11]">
                    {lang === 'ar' ? activeLegend.nameAr : activeLegend.nameEn}
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md text-white"
                    style={{ backgroundColor: activeLegend.accentHex }}
                  >
                    {lang === 'ar' ? activeLegend.nicknameAr : activeLegend.nicknameEn}
                  </span>
                  <span className="text-[10px] font-bold text-[#475569] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded-md">
                    {lang === 'ar' ? 'المسافة:' : 'Range:'}{' '}
                    {lang === 'ar'
                      ? RANGE_PROFILES[activeLegend.preferredRange].shortAr
                      : RANGE_PROFILES[activeLegend.preferredRange].shortEn}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                  {lang === 'ar' ? activeLegend.dnaAr : activeLegend.dnaEn}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onApplyLegendStyle(activeLegend)}
                  className={`min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                    activeFighterStyle === activeLegend.id
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                      : 'bg-white hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0B0D11]'
                  }`}
                >
                  {activeFighterStyle === activeLegend.id && <Check className="w-3.5 h-3.5" />}
                  <span>
                    {activeFighterStyle === activeLegend.id
                      ? lang === 'ar'
                        ? 'الأسلوب مفعّل'
                        : 'Style Active'
                      : lang === 'ar'
                      ? 'تفعيل الأسلوب'
                      : 'Use Style'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchLegendBlueprint(activeLegend)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-[11px] font-bold text-white shadow-sm cursor-pointer transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {lang === 'ar' ? 'ابدأ برنامج البطل (4 جولات)' : 'Start 4-Round Blueprint'}
                  </span>
                </button>
              </div>
            </div>

            {/* 3 Signature Combos with Live 0.6x Slow-Mo & 1.0x Stage Preview */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#334155]">
                {lang === 'ar'
                  ? 'الكومبوهات المميّزة (اضغط للمعاينة المباشرة على الملاكم 3D):'
                  : 'Signature Combos (Tap to preview live on 3D boxer):'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {activeLegend.signatureCombos.map((combo) => (
                  <div
                    key={combo.id}
                    className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-[11px] font-bold text-[#0B0D11] leading-snug">
                        {lang === 'ar' ? combo.nameAr : combo.nameEn}
                      </div>
                      <div className="text-[11px] font-display font-bold text-[#EF1F1F] mt-1 tracking-wide">
                        {combo.moves.map((m) => BOXING_MOVES[m].code).join(' → ')}
                      </div>
                      <p className="text-[10px] text-[#64748B] mt-0.5 leading-snug">
                        {lang === 'ar' ? combo.noteAr : combo.noteEn}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewLegendCombo(
                            combo.moves,
                            lang === 'ar' ? combo.nameAr : combo.nameEn,
                            0.6
                          )
                        }
                        className="flex-1 min-h-[30px] inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-bold text-[#0B0D11] cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5 fill-current text-[#0284C7]" />
                        <span>0.6x</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewLegendCombo(
                            combo.moves,
                            lang === 'ar' ? combo.nameAr : combo.nameEn,
                            1.0
                          )
                        }
                        className="flex-1 min-h-[30px] inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-[#0B0D11] hover:bg-[#1E293B] text-[10px] font-bold text-white cursor-pointer"
                      >
                        <Zap className="w-2.5 h-2.5 fill-current text-[#FACC15]" />
                        <span>{lang === 'ar' ? 'عرض 1.0x' : 'Live 1.0x'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3 Core Tactical Ring Rules + 4-Round Roadmap */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-[#0B0D11]">
                  {lang === 'ar' ? 'قواعد الأسلوب داخل الحلبة:' : 'Core Ring Rules:'}
                </div>
                {(lang === 'ar' ? activeLegend.keyRulesAr : activeLegend.keyRulesEn).map(
                  (rule, idx) => (
                    <div key={idx} className="text-[10px] text-[#475569] leading-snug">
                      • {rule}
                    </div>
                  )
                )}
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-[#0B0D11]">
                  {lang === 'ar' ? 'خريطة برنامج البطل (4 جولات):' : '4-Round Blueprint Roadmap:'}
                </div>
                {activeLegend.camp.rounds.map((rd, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-[10px] text-[#334155]"
                  >
                    <span className="truncate">{lang === 'ar' ? rd.titleAr : rd.titleEn}</span>
                    <span className="font-mono-tabular font-bold text-[#64748B] shrink-0">
                      {Math.round(rd.durationSec / 60)}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: BOXING TECHNIQUE ACADEMY */}
      {drillsSubTab === 'academy' && (
        <div className="flex flex-col gap-2">
          {/* Category Filter + Technique Selector Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', ar: 'الكل', en: 'All' },
                { id: 'punch', ar: 'لكمات', en: 'Punches' },
                { id: 'defense', ar: 'دفاع ورأس', en: 'Defense' },
                { id: 'footwork', ar: 'القدمين', en: 'Footwork' },
                { id: 'tactics', ar: 'تكتيك', en: 'Tactics' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setAcademyFilter(cat.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  academyFilter === cat.id
                    ? 'bg-[#0B0D11] text-white'
                    : 'bg-[#F1F5F9] text-[#64748B] hover:text-[#0B0D11]'
                }`}
              >
                {lang === 'ar' ? cat.ar : cat.en}
              </button>
            ))}

            <div className="h-4 w-px bg-[#E2E8F0] mx-1 shrink-0" />

            {filteredTechs.map((tech) => (
              <button
                key={tech.id}
                type="button"
                onClick={() => {
                  setSelectedTechId(tech.id);
                  onPreviewAcademyMove(tech.moveId, 1.0);
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTech.id === tech.id
                    ? 'bg-[#FEF2F2] border-[#EF1F1F] text-[#0B0D11]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0B0D11]'
                }`}
              >
                <span className="font-display font-bold text-[#EF1F1F] me-1">{tech.code}</span>
                <span>{lang === 'ar' ? tech.nameAr.split('(')[0].trim() : tech.nameEn}</span>
              </button>
            ))}
          </div>

          {/* Active Technique Breakdown Card with Live 0.5x & 1.0x Stage Preview */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#0B0D11] flex items-center gap-2">
                  <span className="font-display text-[#EF1F1F]">{activeTech.code}</span>
                  <span>{lang === 'ar' ? activeTech.nameAr : activeTech.nameEn}</span>
                </div>
                <div className="text-[11px] text-[#0284C7] font-semibold mt-0.5">
                  {lang === 'ar' ? 'الهدف:' : 'Target:'}{' '}
                  {lang === 'ar' ? activeTech.targetAr : activeTech.targetEn}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onPreviewAcademyMove(activeTech.moveId, 0.5)}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[11px] font-bold text-[#0B0D11] cursor-pointer transition-colors"
                >
                  <Play className="w-3 h-3 fill-current text-[#0284C7]" />
                  <span>{lang === 'ar' ? 'عرض بطيء 0.5x' : 'Slow-Mo 0.5x'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewAcademyMove(activeTech.moveId, 1.0)}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-[11px] font-bold text-white cursor-pointer transition-colors"
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>{lang === 'ar' ? 'عرض 1.0x' : 'Live 1.0x'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] leading-relaxed">
              <div className="bg-white rounded-xl px-3 py-2 border border-[#E2E8F0]">
                <span className="font-bold text-[#059669]">
                  {lang === 'ar' ? 'القدمين والميكانيكا: ' : 'Footwork: '}
                </span>
                <span className="text-[#334155]">
                  {lang === 'ar' ? activeTech.footworkAr : activeTech.footworkEn}
                </span>
              </div>
              <div className="bg-white rounded-xl px-3 py-2 border border-[#E2E8F0]">
                <span className="font-bold text-[#DC2626]">
                  {lang === 'ar' ? 'خطأ شائع: ' : 'Avoid: '}
                </span>
                <span className="text-[#334155]">
                  {lang === 'ar' ? activeTech.mistakeAr : activeTech.mistakeEn}
                </span>
              </div>
              <div className="bg-white rounded-xl px-3 py-2 border border-[#E2E8F0]">
                <span className="font-bold text-[#D97706]">
                  {lang === 'ar' ? 'سرّ المحترفين: ' : 'Pro Tip: '}
                </span>
                <span className="text-[#334155]">
                  {lang === 'ar' ? activeTech.proTipAr : activeTech.proTipEn}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
