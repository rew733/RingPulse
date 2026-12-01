import { useState } from 'react';
import { BookOpen, Brain, Flame, Play, Shield, Zap } from 'lucide-react';
import type {
  DrillsSubTab,
  FightIqScenarioId,
  Lang,
  MoveId,
  WarmupRoutineId,
} from '../types/boxing';
import {
  ACADEMY_TECHNIQUES,
  FIGHT_IQ_SCENARIOS,
  WARMUP_ROUTINES,
} from '../data/newDrillsData';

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
  sessionRunning,
  onStartSession,
}: DrillsHubPanelProps) {
  const [academyFilter, setAcademyFilter] = useState<
    'all' | 'punch' | 'defense' | 'footwork' | 'tactics'
  >('all');
  const [selectedTechId, setSelectedTechId] = useState<string>(ACADEMY_TECHNIQUES[0].id);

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
      <div className="flex items-center gap-1 p-1 bg-[#131926] border border-white/[0.06] rounded-xl overflow-x-auto">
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
              id: 'academy',
              ar: 'أكاديمية التكنيك',
              en: 'Technique Academy',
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
              className={`min-h-[36px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'bg-[#DC2626] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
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
                  className={`min-h-[54px] px-3 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                      : 'bg-[#141923] hover:bg-[#1B2231] border-white/[0.08] text-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">
                      {lang === 'ar' ? r.nameAr : r.nameEn}
                    </span>
                    <span className="text-[11px] font-mono-tabular font-bold text-[#F59E0B] shrink-0">
                      {lang === 'ar' ? r.totalMinutesLabelAr : r.totalMinutesLabelEn}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                    {lang === 'ar' ? r.subtitleAr : r.subtitleEn}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#141923] border border-white/[0.08] rounded-xl px-3 py-2 text-xs">
            <span className="text-[#CBD5E1] truncate">
              {lang === 'ar'
                ? `${activeRoutine.steps.length} مراحل موجّهة بالصوت وإيقاع النبض BPM`
                : `${activeRoutine.steps.length} voice-guided stages with live BPM metronome`}
            </span>
            {!sessionRunning && (
              <button
                type="button"
                onClick={onStartSession}
                className="shrink-0 min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#051B11] text-xs font-bold cursor-pointer"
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
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DC2626] border-[#EF4444] text-white'
                      : 'bg-[#141923] hover:bg-[#1B2231] border-white/[0.08] text-[#CBD5E1]'
                  }`}
                >
                  {lang === 'ar' ? sc.nameAr : sc.nameEn}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#141923] border border-white/[0.08] rounded-xl px-3 py-1.5 text-[11px] text-[#CBD5E1]">
            <span className="truncate">
              {lang === 'ar' ? activeScenario.ruleAr : activeScenario.ruleEn}
            </span>
            {!sessionRunning && (
              <button
                type="button"
                onClick={onStartSession}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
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
              className="min-h-[40px] py-1.5 px-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-[11px] font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'يسار' : 'Slip L'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('roll_left')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-[11px] font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'دحرجة' : 'Roll'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('block')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-lg bg-[#0C263B] hover:bg-[#103452] border border-[#38BDF8]/45 text-[11px] font-bold text-[#BAE6FD] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Shield className="w-3 h-3" />
              <span>{lang === 'ar' ? 'صدّة' : 'Block'}</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('slip_right')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-[11px] font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'يمين' : 'Slip R'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pull_back')}
              className="min-h-[40px] py-1.5 px-1.5 rounded-lg bg-[#151A24] hover:bg-[#1E2534] border border-white/10 text-[11px] font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'سحب' : 'Pull'}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pivot_left')}
              className="min-h-[38px] py-1.5 px-1.5 rounded-lg bg-[#121D2B] hover:bg-[#19283B] border border-[#38BDF8]/30 text-[11px] font-bold text-[#7DD3FC] cursor-pointer"
            >
              {lang === 'ar' ? 'دوران يسار' : 'Pivot L'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('step_in')}
              className="min-h-[38px] py-1.5 px-1.5 rounded-lg bg-[#121D2B] hover:bg-[#19283B] border border-[#38BDF8]/30 text-[11px] font-bold text-[#7DD3FC] cursor-pointer"
            >
              {lang === 'ar' ? 'تقدم' : 'Step In'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('pivot_right')}
              className="min-h-[38px] py-1.5 px-1.5 rounded-lg bg-[#121D2B] hover:bg-[#19283B] border border-[#38BDF8]/30 text-[11px] font-bold text-[#7DD3FC] cursor-pointer"
            >
              {lang === 'ar' ? 'دوران يمين' : 'Pivot R'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('cross')}
              className="min-h-[38px] py-1.5 px-1.5 rounded-lg bg-[#231418] hover:bg-[#331B22] border border-[#DC2626]/45 text-[11px] font-bold text-[#FCA5A5] cursor-pointer"
            >
              {lang === 'ar' ? 'كاونتر رأس' : 'Head Shot'}
            </button>
            <button
              type="button"
              onClick={() => onTriggerFightIqAction('body_left')}
              className="min-h-[38px] py-1.5 px-1.5 rounded-lg bg-[#231418] hover:bg-[#331B22] border border-[#F59E0B]/45 text-[11px] font-bold text-[#FDE68A] cursor-pointer"
            >
              {lang === 'ar' ? 'ضربة جسم' : 'Body Shot'}
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: BOXING TECHNIQUE ACADEMY */}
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
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  academyFilter === cat.id
                    ? 'bg-[#F59E0B] text-[#090B0E]'
                    : 'bg-[#141923] text-[#94A3B8] hover:text-white'
                }`}
              >
                {lang === 'ar' ? cat.ar : cat.en}
              </button>
            ))}

            <div className="h-4 w-px bg-white/10 mx-1 shrink-0" />

            {filteredTechs.map((tech) => (
              <button
                key={tech.id}
                type="button"
                onClick={() => {
                  setSelectedTechId(tech.id);
                  onPreviewAcademyMove(tech.moveId, 1.0);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  activeTech.id === tech.id
                    ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                    : 'bg-[#141923] border-white/[0.08] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <span className="font-display font-bold text-[#F59E0B] me-1">{tech.code}</span>
                <span>{lang === 'ar' ? tech.nameAr.split('(')[0].trim() : tech.nameEn}</span>
              </button>
            ))}
          </div>

          {/* Active Technique Breakdown Card with Live 0.5x & 1.0x Stage Preview */}
          <div className="bg-[#121722] border border-white/[0.09] rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                  <span className="font-display text-[#F59E0B]">{activeTech.code}</span>
                  <span>{lang === 'ar' ? activeTech.nameAr : activeTech.nameEn}</span>
                </div>
                <div className="text-[11px] text-[#38BDF8] mt-0.5">
                  {lang === 'ar' ? 'الهدف:' : 'Target:'}{' '}
                  {lang === 'ar' ? activeTech.targetAr : activeTech.targetEn}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onPreviewAcademyMove(activeTech.moveId, 0.5)}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0C263B] hover:bg-[#103452] border border-[#38BDF8]/45 text-[11px] font-bold text-[#BAE6FD] cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{lang === 'ar' ? 'عرض بطيء 0.5x' : 'Slow-Mo 0.5x'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewAcademyMove(activeTech.moveId, 1.0)}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-[11px] font-bold text-white cursor-pointer"
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>{lang === 'ar' ? 'عرض 1.0x' : 'Live 1.0x'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] leading-relaxed">
              <div className="bg-[#0C1018] rounded-lg px-2.5 py-1.5 border border-white/[0.05]">
                <span className="font-bold text-[#10B981]">
                  {lang === 'ar' ? 'القدمين والميكانيكا: ' : 'Footwork: '}
                </span>
                <span className="text-[#CBD5E1]">
                  {lang === 'ar' ? activeTech.footworkAr : activeTech.footworkEn}
                </span>
              </div>
              <div className="bg-[#0C1018] rounded-lg px-2.5 py-1.5 border border-white/[0.05]">
                <span className="font-bold text-[#EF4444]">
                  {lang === 'ar' ? 'خطأ شائع: ' : 'Avoid: '}
                </span>
                <span className="text-[#CBD5E1]">
                  {lang === 'ar' ? activeTech.mistakeAr : activeTech.mistakeEn}
                </span>
              </div>
              <div className="bg-[#0C1018] rounded-lg px-2.5 py-1.5 border border-white/[0.05]">
                <span className="font-bold text-[#F59E0B]">
                  {lang === 'ar' ? 'سرّ المحترفين: ' : 'Pro Tip: '}
                </span>
                <span className="text-[#CBD5E1]">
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
