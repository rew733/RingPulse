import { useMemo, useState } from 'react';
import { CalendarDays, Check, Clock, Flame, Play, Trophy, X } from 'lucide-react';
import type {
  ActiveProgramRun,
  Lang,
  ProgramDaySpec,
  ProgramProgressMap,
  StructuredCamp,
  TrainingProgram,
} from '../types/boxing';
import {
  buildCampFromProgramDay,
  getNextProgramDay,
  TRAINING_PROGRAMS,
} from '../data/trainingPrograms';

interface ProgramsModalProps {
  open: boolean;
  lang: Lang;
  progress: ProgramProgressMap;
  onLaunchProgramDay: (camp: StructuredCamp, run: ActiveProgramRun) => void;
  onClose: () => void;
}

export function ProgramsModal({
  open,
  lang,
  progress,
  onLaunchProgramDay,
  onClose,
}: ProgramsModalProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'pro'>('all');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(TRAINING_PROGRAMS[0].id);
  const [selectedDayNum, setSelectedDayNum] = useState<number>(() =>
    getNextProgramDay(TRAINING_PROGRAMS[0], progress)
  );

  const filteredPrograms = useMemo(
    () =>
      levelFilter === 'all'
        ? TRAINING_PROGRAMS
        : TRAINING_PROGRAMS.filter((p) => p.level === levelFilter),
    [levelFilter]
  );

  const activeProgram: TrainingProgram = useMemo(
    () =>
      TRAINING_PROGRAMS.find((p) => p.id === selectedProgramId) ??
      filteredPrograms[0] ??
      TRAINING_PROGRAMS[0],
    [selectedProgramId, filteredPrograms]
  );

  const completedDays = useMemo(
    () => new Set(progress[activeProgram.id] ?? []),
    [progress, activeProgram.id]
  );

  const nextDayNum = useMemo(
    () => getNextProgramDay(activeProgram, progress),
    [activeProgram, progress]
  );

  const activeDaySpec: ProgramDaySpec = useMemo(() => {
    const clamped = Math.min(activeProgram.totalDays, Math.max(1, selectedDayNum));
    return activeProgram.days.find((d) => d.day === clamped) ?? activeProgram.days[0];
  }, [activeProgram, selectedDayNum]);

  if (!open) return null;

  const handleSelectProgram = (program: TrainingProgram) => {
    setSelectedProgramId(program.id);
    setSelectedDayNum(getNextProgramDay(program, progress));
  };

  const handleStartDay = () => {
    const camp = buildCampFromProgramDay(activeProgram, activeDaySpec);
    onLaunchProgramDay(camp, {
      programId: activeProgram.id,
      dayNumber: activeDaySpec.day,
      programTitleAr: activeProgram.titleAr,
      programTitleEn: activeProgram.titleEn,
      dayTitleAr: activeDaySpec.titleAr,
      dayTitleEn: activeDaySpec.titleEn,
    });
    onClose();
  };

  const levelLabel = (lvl: TrainingProgram['level']) => {
    if (lvl === 'beginner') return lang === 'ar' ? 'مبتدئ' : 'Beginner';
    if (lvl === 'intermediate') return lang === 'ar' ? 'متوسط' : 'Intermediate';
    return lang === 'ar' ? 'محترف' : 'Pro';
  };

  const totalCompletedAcrossAll = TRAINING_PROGRAMS.reduce(
    (acc, p) => acc + (progress[p.id]?.length ?? 0),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl max-h-[92dvh] bg-[#0B0F17] border-t sm:border border-white/12 rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab affordance */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#DC2626]" />
              <span>{lang === 'ar' ? 'البرامج التدريبية المتدرجة' : 'Structured Training Programs'}</span>
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {lang === 'ar'
                ? `خطط يومية متعددة الأسابيع بحفظ تلقائي لتقدمك · الأيام المنجزة: ${totalCompletedAcrossAll}`
                : `Multi-week progressive fight plans saved offline · Days completed: ${totalCompletedAcrossAll}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/12 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Level Filter Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', ar: 'كل البرامج', en: 'All Plans' },
                { id: 'beginner', ar: 'مبتدئ', en: 'Beginner' },
                { id: 'intermediate', ar: 'متوسط', en: 'Intermediate' },
                { id: 'pro', ar: 'محترف', en: 'Pro' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLevelFilter(f.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  levelFilter === f.id
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#131926] text-[#94A3B8] hover:text-white border border-white/[0.08]'
                }`}
              >
                {lang === 'ar' ? f.ar : f.en}
              </button>
            ))}
          </div>

          {/* Program Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredPrograms.map((prog) => {
              const doneCount = progress[prog.id]?.length ?? 0;
              const pct = Math.round((doneCount / prog.totalDays) * 100);
              const isSelected = prog.id === activeProgram.id;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => handleSelectProgram(prog)}
                  className={`text-start p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#151C2B] border-[#DC2626] shadow-lg shadow-[#DC2626]/10'
                      : 'bg-[#101521] border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span style={{ color: prog.accentHex }}>
                      {levelLabel(prog.level)} · {prog.totalDays}{' '}
                      {lang === 'ar' ? 'يوماً' : 'Days'}
                    </span>
                    <span className="font-mono-tabular text-[#CBD5E1]">
                      {doneCount}/{prog.totalDays} ({pct}%)
                    </span>
                  </div>

                  <div className="text-sm sm:text-base font-bold text-white mt-1.5">
                    {lang === 'ar' ? prog.titleAr : prog.titleEn}
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2 leading-relaxed">
                    {lang === 'ar' ? prog.subtitleAr : prog.subtitleEn}
                  </p>

                  <div className="mt-3 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: prog.accentHex }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Program Day Schedule & Preview */}
          <div className="bg-[#101521] border border-white/[0.09] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'خطة البرنامج المختار' : 'Selected Program Schedule'}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                  {lang === 'ar' ? activeProgram.titleAr : activeProgram.titleEn}
                </h3>
              </div>
              <div className="text-xs font-mono-tabular text-[#10B981] font-bold flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#F59E0B]" />
                <span>
                  {lang === 'ar'
                    ? `اليوم التالي: ${nextDayNum} من ${activeProgram.totalDays}`
                    : `Next Up: Day ${nextDayNum} / ${activeProgram.totalDays}`}
                </span>
              </div>
            </div>

            {/* Day Selector Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {activeProgram.days.map((d) => {
                const isDone = completedDays.has(d.day);
                const isSelected = d.day === activeDaySpec.day;
                const isNext = d.day === nextDayNum && !isDone;
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDayNum(d.day)}
                    className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center text-xs font-mono-tabular font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#DC2626] border-[#EF4444] text-white'
                        : isDone
                        ? 'bg-[#064E3B]/45 border-[#10B981]/50 text-[#A7F3D0]'
                        : isNext
                        ? 'bg-[#1D2434] border-[#F59E0B]/70 text-[#FEF3C7]'
                        : 'bg-[#141A27] border-white/[0.07] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <span>{d.day}</span>
                    {isDone && <Check className="w-3 h-3 mt-0.5 text-[#34D399]" />}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Details */}
            <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#F59E0B]">
                    {lang === 'ar'
                      ? `اليوم ${activeDaySpec.day} · ${activeDaySpec.focusAr}`
                      : `Day ${activeDaySpec.day} · ${activeDaySpec.focusEn}`}
                  </div>
                  <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                    {lang === 'ar' ? activeDaySpec.titleAr : activeDaySpec.titleEn}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#CBD5E1] font-mono-tabular">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#EF4444]" />
                    {activeDaySpec.rounds.length} {lang === 'ar' ? 'جولات' : 'Rds'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                    ~{activeDaySpec.estimatedMin} {lang === 'ar' ? 'د' : 'min'}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {activeDaySpec.rounds.map((rd, idx) => (
                  <div
                    key={`${rd.mode}-${idx}`}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-semibold text-[#E2E8F0] truncate">
                      {lang === 'ar' ? rd.titleAr : rd.titleEn}
                    </span>
                    <span className="font-mono-tabular text-[#94A3B8] shrink-0">
                      {Math.floor(rd.durationSec / 60)}:
                      {String(rd.durationSec % 60).padStart(2, '0')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Primary CTA Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#0B0F17] flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#94A3B8] hidden sm:block">
            {completedDays.has(activeDaySpec.day)
              ? lang === 'ar'
                ? 'هذا اليوم مكتمل — يمكنك إعادته لرفع مستواك'
                : 'Day completed — replay anytime to sharpen form'
              : lang === 'ar'
              ? 'سيتم تسجيل اليوم مكتملاً تلقائياً فور نهاية الجولات'
              : 'Day automatically marks complete when you finish'}
          </div>
          <button
            type="button"
            onClick={handleStartDay}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] transition-all text-sm font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {lang === 'ar'
                ? `ابدأ اليوم ${activeDaySpec.day} الآن`
                : `Start Day ${activeDaySpec.day} Now`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
