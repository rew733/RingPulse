import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  LineChart,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Swords,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  Wind,
} from 'lucide-react';
import type {
  BreathingPatternId,
  CameraTrackerState,
  ExtrasSubTab,
  FightNightCareerRecord,
  FightNightOpponent,
  FighterPack,
  FormFaultEvent,
  Lang,
  MoveId,
  SessionRecord,
  TrainingMode,
  TrainingSettings,
} from '../types/boxing';
import { BOXING_MOVES, MOVE_LIST } from '../data/boxingData';
import {
  BREATHING_PATTERNS,
  FIGHT_NIGHT_OPPONENTS,
  PRO_TIMER_PRESETS,
  WEEKLY_TRAINING_PLAN,
  type WeeklyPlanDay,
} from '../data/extrasData';
import { audioEngine } from '../utils/audioEngine';

interface VideoSplitSegment {
  id: string;
  moveId: MoveId;
  startSec: number;
  endSec: number;
}

interface ExtrasHubPanelProps {
  lang: Lang;
  activeSubTab: ExtrasSubTab;
  onSelectSubTab: (tab: ExtrasSubTab) => void;
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
  // 1. Form & Guard Check
  cameraState: CameraTrackerState;
  onToggleCamera: () => void;
  formFaults: FormFaultEvent[];
  onClearFormFaults: () => void;
  liveGuardDrops: number;
  liveStrikes: number;
  liveDodges: number;
  onLaunchFormCheckSession: () => void;
  // 2. Fight Night Career
  career: FightNightCareerRecord;
  activeBoutOpponent: FightNightOpponent | null;
  onStartFightNightBout: (opp: FightNightOpponent) => void;
  onResetCareer: () => void;
  // 3. Multi-Clip Video Splitter
  packs: FighterPack[];
  activePackId: string | null;
  onSelectPack: (packId: string) => void;
  onSaveSplitSegments: (
    file: File,
    segments: { moveId: MoveId; startSec: number; endSec: number }[],
    activateVideoAfter: boolean
  ) => Promise<number>;
  // 4. Weekly Plan & Analytics
  history: SessionRecord[];
  completedWeekDays: number[];
  onToggleWeekDay: (dayIdx: number) => void;
  onLaunchWeeklyDay: (day: WeeklyPlanDay) => void;
  // 5. Pro Timer & Breathing
  onApplyTimerPresetAndStart: (
    totalRounds: number,
    roundSeconds: number,
    restSeconds: number,
    startNow: boolean
  ) => void;
  onQuickJumpMode?: (mode: TrainingMode) => void;
}

function MiniLineChart({
  values,
  color,
  unit,
  emptyLabel,
  invertBetter = false,
}: {
  values: { label: string; value: number }[];
  color: string;
  unit: string;
  emptyLabel: string;
  invertBetter?: boolean;
}) {
  if (values.length < 2) {
    return (
      <div className="h-28 flex items-center justify-center text-xs text-[#64748B] border border-white/[0.06] rounded-xl bg-[#0D1119]">
        {emptyLabel}
      </div>
    );
  }

  const width = 320;
  const height = 104;
  const padX = 16;
  const padY = 14;
  const nums = values.map((v) => v.value);
  const minVal = Math.min(...nums);
  const maxVal = Math.max(...nums);
  const span = Math.max(1, maxVal - minVal);

  const pts = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * (width - padX * 2);
    const norm = (v.value - minVal) / span;
    const y = padY + (1 - norm) * (height - padY * 2);
    return { x, y, ...v };
  });

  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${padX},${height - padY} ${polyline} ${width - padX},${height - padY}`;
  const first = nums[0];
  const last = nums[nums.length - 1];
  const delta = last - first;
  const improved = invertBetter ? delta < 0 : delta > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-mono-tabular font-bold text-white text-sm">
          {last}
          {unit}
        </span>
        <span
          className={`font-mono-tabular font-semibold ${
            delta === 0 ? 'text-[#94A3B8]' : improved ? 'text-[#10B981]' : 'text-[#F59E0B]'
          }`}
        >
          {delta > 0 ? `+${delta}` : delta}
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 rounded-xl bg-[#0D1119] border border-white/[0.06]"
        role="img"
        aria-label="Progress trend chart"
      >
        <defs>
          <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <polygon points={area} fill={`url(#grad-${color.replace('#', '')})`} />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3.2" fill="#090B0E" stroke={color} strokeWidth="2" />
        ))}
      </svg>
      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#64748B] px-1">
        <span>{values[0].label}</span>
        <span>{values[values.length - 1].label}</span>
      </div>
    </div>
  );
}

export function ExtrasHubPanel({
  lang,
  activeSubTab,
  onSelectSubTab,
  settings,
  onUpdateSettings,
  cameraState,
  onToggleCamera,
  formFaults,
  onClearFormFaults,
  liveGuardDrops,
  liveStrikes,
  liveDodges,
  onLaunchFormCheckSession,
  career,
  activeBoutOpponent,
  onStartFightNightBout,
  onResetCareer,
  packs,
  activePackId,
  onSelectPack,
  onSaveSplitSegments,
  history,
  completedWeekDays,
  onToggleWeekDay,
  onLaunchWeeklyDay,
  onApplyTimerPresetAndStart,
}: ExtrasHubPanelProps) {
  const isAr = lang === 'ar';

  // --- Sub-Tab 3: Multi-Clip Video Splitter state ---
  const splitterVideoRef = useRef<HTMLVideoElement | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlayingSplit, setIsPlayingSplit] = useState(false);
  const [markStart, setMarkStart] = useState<number>(0);
  const [markEnd, setMarkEnd] = useState<number>(1.2);
  const [selectedSplitMove, setSelectedSplitMove] = useState<MoveId>('jab');
  const [segments, setSegments] = useState<VideoSplitSegment[]>([]);
  const [savingSplits, setSavingSplits] = useState(false);
  const [splitStatus, setSplitStatus] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  const handleLoadSplitVideo = (file: File) => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    const nextUrl = URL.createObjectURL(file);
    setSourceFile(file);
    setSourceUrl(nextUrl);
    setSegments([]);
    setCurrentTime(0);
    setMarkStart(0);
    setMarkEnd(1.2);
    setIsPlayingSplit(false);
    setSplitStatus(null);
  };

  const seekSplitVideo = (sec: number) => {
    const v = splitterVideoRef.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(videoDuration || 999, sec));
    v.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const togglePlaySplitVideo = () => {
    const v = splitterVideoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlayingSplit(true);
    } else {
      v.pause();
      setIsPlayingSplit(false);
    }
  };

  const previewSegment = (start: number, end: number) => {
    const v = splitterVideoRef.current;
    if (!v) return;
    v.currentTime = start;
    setCurrentTime(start);
    v.play().catch(() => {});
    setIsPlayingSplit(true);
    const durMs = Math.max(150, (end - start) * 1000);
    window.setTimeout(() => {
      if (splitterVideoRef.current && !splitterVideoRef.current.paused) {
        if (splitterVideoRef.current.currentTime >= end - 0.05) {
          splitterVideoRef.current.pause();
          setIsPlayingSplit(false);
        }
      }
    }, durMs + 60);
  };

  const handleAddSegment = () => {
    if (!sourceFile) return;
    const s = Math.max(0, Number(markStart.toFixed(2)));
    const e = Math.max(s + 0.15, Number(markEnd.toFixed(2)));
    setSegments((prev) => {
      const withoutSameMove = prev.filter((seg) => seg.moveId !== selectedSplitMove);
      return [
        ...withoutSameMove,
        {
          id: `${selectedSplitMove}-${Date.now()}`,
          moveId: selectedSplitMove,
          startSec: s,
          endSec: Math.min(videoDuration || e, e),
        },
      ];
    });
    // Advance markStart to previous markEnd for rapid sequential slicing!
    const nextStart = Math.min(videoDuration || e, e);
    setMarkStart(nextStart);
    setMarkEnd(Math.min(videoDuration || nextStart + 1.2, Number((nextStart + 1.2).toFixed(2))));
    setSplitStatus(null);
  };

  const handleSaveAllSegments = async (activateVideoAfter: boolean) => {
    if (!sourceFile || segments.length === 0) return;
    setSavingSplits(true);
    setSplitStatus(null);
    try {
      const count = await onSaveSplitSegments(
        sourceFile,
        segments.map((seg) => ({
          moveId: seg.moveId,
          startSec: seg.startSec,
          endSec: seg.endSec,
        })),
        activateVideoAfter
      );
      setSplitStatus(
        isAr
          ? `تم حفظ ${count} مقاطع بنجاح داخل حزمة الملاكم!`
          : `Saved ${count} trimmed move clips to your Fighter Pack!`
      );
    } catch {
      setSplitStatus(isAr ? 'تعذّر حفظ المقاطع، حاول مرة أخرى.' : 'Failed to save clips.');
    } finally {
      setSavingSplits(false);
    }
  };

  // --- Sub-Tab 5: Live Breathing Pacer state ---
  const [breathPatternId, setBreathPatternId] = useState<BreathingPatternId>('combat_exhale');
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathPhaseIdx, setBreathPhaseIdx] = useState(0);
  const [breathSecLeft, setBreathSecLeft] = useState(1);

  const activeBreathPattern = useMemo(
    () => BREATHING_PATTERNS.find((p) => p.id === breathPatternId) ?? BREATHING_PATTERNS[0],
    [breathPatternId]
  );

  useEffect(() => {
    if (!breathRunning) {
      setBreathPhaseIdx(0);
      setBreathSecLeft(activeBreathPattern.phases[0].seconds);
      return;
    }

    let phaseIndex = 0;
    let remaining = activeBreathPattern.phases[0].seconds;
    setBreathPhaseIdx(0);
    setBreathSecLeft(remaining);
    if (activeBreathPattern.phases[0].kind === 'inhale') audioEngine.playInhaleCue();
    else if (activeBreathPattern.phases[0].kind === 'exhale') audioEngine.playBreathCue();

    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        phaseIndex = (phaseIndex + 1) % activeBreathPattern.phases.length;
        const nextPhase = activeBreathPattern.phases[phaseIndex];
        remaining = nextPhase.seconds;
        setBreathPhaseIdx(phaseIndex);
        setBreathSecLeft(remaining);
        if (nextPhase.kind === 'exhale') {
          audioEngine.playBreathCue();
        } else if (nextPhase.kind === 'inhale') {
          audioEngine.playInhaleCue();
        } else {
          audioEngine.playMetronomeTick(false);
        }
      } else {
        setBreathSecLeft(remaining);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [breathRunning, activeBreathPattern]);

  // --- Sub-Tab 1: Real Form Check Score ---
  const formScore = useMemo(() => {
    const guardPenalty = liveGuardDrops * 8;
    const faultPenalty = formFaults.filter((f) => f.type !== 'guard_drop').length * 6;
    const bonus = Math.min(12, Math.floor((liveStrikes + liveDodges) / 5) * 2);
    return Math.max(20, Math.min(100, 100 - guardPenalty - faultPenalty + (liveGuardDrops > 0 || faultPenalty > 0 ? bonus : 0)));
  }, [liveGuardDrops, formFaults, liveStrikes, liveDodges]);

  // --- Sub-Tab 4: Analytics Chart Series from real SessionRecord[] ---
  const recentHistory = useMemo(() => [...history].slice(0, 10).reverse(), [history]);

  const reactionSeries = useMemo(
    () =>
      recentHistory
        .filter((r) => r.bestReactionMs !== null && r.bestReactionMs > 0)
        .map((r, idx) => ({
          label: `#${idx + 1}`,
          value: r.bestReactionMs as number,
        })),
    [recentHistory]
  );

  const accuracySeries = useMemo(
    () =>
      recentHistory.map((r, idx) => ({
        label: `#${idx + 1}`,
        value: Math.round(r.accuracy),
      })),
    [recentHistory]
  );

  const spmSeries = useMemo(
    () =>
      recentHistory.map((r, idx) => ({
        label: `#${idx + 1}`,
        value: Math.round((r.strikes / Math.max(15, r.durationSec)) * 60),
      })),
    [recentHistory]
  );

  const subTabs: {
    id: ExtrasSubTab;
    labelAr: string;
    labelEn: string;
    Icon: typeof ShieldAlert;
  }[] = [
    { id: 'formcheck', labelAr: 'فحص الأداء', labelEn: 'Form Check', Icon: ShieldAlert },
    { id: 'fightnight', labelAr: 'بطولة النزالات', labelEn: 'Fight Night', Icon: Trophy },
    { id: 'splitter', labelAr: 'مقسّم الفيديو', labelEn: 'Video Splitter', Icon: Scissors },
    { id: 'analytics', labelAr: 'خطة الأسبوع والتحليلات', labelEn: 'Plan & Analytics', Icon: LineChart },
    { id: 'protimer', labelAr: 'الجرس والتنفس', labelEn: 'Pro Bell & Breath', Icon: Bell },
  ];

  const allSplittableMoves: { id: MoveId; labelAr: string; labelEn: string }[] = [
    { id: 'idle', labelAr: 'وقفة الاستعداد (Idle)', labelEn: 'Idle Stance' },
    ...MOVE_LIST.map((m) => ({
      id: m.id as MoveId,
      labelAr: `${m.code} — ${m.nameAr}`,
      labelEn: `${m.code} — ${m.nameEn}`,
    })),
  ];

  const currentBreathPhase =
    activeBreathPattern.phases[breathPhaseIdx] ?? activeBreathPattern.phases[0];

  return (
    <div className="flex-1 overflow-y-auto bg-[#090B0E] px-4 md:px-10 py-5">
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
              {isAr ? 'إضافات جديدة للملاكمين' : 'Pro Boxing Suite'}
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
              {isAr
                ? 'فحص الأداء بالكاميرا · بطولة النزالات · مقسّم الفيديو · خطة الأسبوع وتحليلات التطور · الجرس والتنفس الاحترافي'
                : 'Live Camera Form Check · Fight Night Career · Video Splitter · Weekly Plan & Analytics · Pro Bell & Breathing'}
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-[#94A3B8] flex items-center gap-3 shrink-0">
            <span>
              {isAr ? 'السجل' : 'Record'}:{' '}
              <strong className="text-white">
                {career.wins}-{career.losses}-{career.draws}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr ? 'أيام الأسبوع' : 'Week'}:{' '}
              <strong className="text-[#10B981]">{completedWeekDays.length}/7</strong>
            </span>
          </div>
        </div>

        {/* 5 Sub-Tabs Segmented Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {subTabs.map(({ id, labelAr, labelEn, Icon }) => {
            const active = activeSubTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSubTab(id)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DC2626] border-[#EF4444] text-white'
                    : 'bg-[#121722] border-white/[0.08] text-[#94A3B8] hover:text-white hover:bg-[#192030]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isAr ? labelAr : labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================ */}
        {/* 1. FORM & GUARD CHECK                                        */}
        {/* ============================================================ */}
        {activeSubTab === 'formcheck' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Form Quality Summary */}
              <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs text-[#94A3B8]">
                    {isAr ? 'تقييم الانضباط الفني للجولة الحالية' : 'Live Technical Form Rating'}
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-4xl font-bold font-mono-tabular text-white">
                      {formScore}
                    </span>
                    <span className="text-sm text-[#64748B] font-mono-tabular">/ 100</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
                    {isAr
                      ? 'يراقب ارتفاع اليد الحامية (Guard)، تنوع اللكمات، وحركة الرأس بعد كل سلسلة هجوم.'
                      : 'Tracks guard height via live camera, punch variety, and head movement after combinations.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onLaunchFormCheckSession}
                    className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {isAr ? 'ابدأ الفحص المباشر في الحلبة' : 'Start Live Camera Form Check'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Live Guard & Tracker Controls */}
              <div className="lg:col-span-2 bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      {isAr ? 'حالة مراقب الأخطاء الفنية' : 'Technical Fault Monitor'}
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      {cameraState.active
                        ? isAr
                          ? `الكاميرا مفعّلة · الحراسة الآن: ${
                              cameraState.guardStatus === 'high'
                                ? 'عالية ممتازة'
                                : cameraState.guardStatus === 'low'
                                ? 'منخفضة (ارفع يديك)'
                                : 'قيد القراءة'
                            }`
                          : `Camera Active · Guard: ${cameraState.guardStatus}`
                        : isAr
                        ? 'فعّل الكاميرا لرصد هبوط الحراسة وحركة الرأس تلقائياً أثناء التدريب.'
                        : 'Enable camera to detect guard drops and head movement automatically.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      cameraState.active
                        ? 'bg-[#064E3B] border-[#10B981] text-[#ECFDF5]'
                        : 'bg-[#171E2E] border-white/12 text-white hover:bg-[#1F2940]'
                    }`}
                  >
                    {cameraState.active
                      ? isAr
                        ? 'إيقاف الكاميرا'
                        : 'Stop Camera'
                      : isAr
                      ? 'تشغيل الكاميرا'
                      : 'Enable Camera'}
                  </button>
                </div>

                {/* Real Metric Strip */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="bg-[#0C1018] border border-white/[0.06] rounded-xl p-3">
                    <p className="text-[11px] text-[#94A3B8]">
                      {isAr ? 'هبوط الحراسة' : 'Guard Drops'}
                    </p>
                    <p className="text-xl font-bold font-mono-tabular text-[#EF4444] mt-1">
                      {liveGuardDrops}
                    </p>
                  </div>
                  <div className="bg-[#0C1018] border border-white/[0.06] rounded-xl p-3">
                    <p className="text-[11px] text-[#94A3B8]">
                      {isAr ? 'تنبيهات التكرار' : 'Pattern Faults'}
                    </p>
                    <p className="text-xl font-bold font-mono-tabular text-[#F59E0B] mt-1">
                      {formFaults.filter((f) => f.type !== 'guard_drop').length}
                    </p>
                  </div>
                  <div className="bg-[#0C1018] border border-white/[0.06] rounded-xl p-3">
                    <p className="text-[11px] text-[#94A3B8]">
                      {isAr ? 'نسبة الدفاع' : 'Defense Ratio'}
                    </p>
                    <p className="text-xl font-bold font-mono-tabular text-[#10B981] mt-1">
                      {liveStrikes > 0
                        ? `${Math.min(100, Math.round((liveDodges / Math.max(1, liveStrikes)) * 100))}%`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Settings toggles */}
                <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ guardAlertEnabled: !settings.guardAlertEnabled })
                    }
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      settings.guardAlertEnabled
                        ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                        : 'bg-[#0C1018] border-white/10 text-[#94A3B8]'
                    }`}
                  >
                    {isAr ? 'تنبيه هبوط اليد الحامية' : 'Guard Drop Alert'}:{' '}
                    {settings.guardAlertEnabled
                      ? isAr
                        ? 'مفعّل'
                        : 'ON'
                      : isAr
                      ? 'متوقف'
                      : 'OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ formCheckAlertsEnabled: !settings.formCheckAlertsEnabled })
                    }
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      settings.formCheckAlertsEnabled
                        ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                        : 'bg-[#0C1018] border-white/10 text-[#94A3B8]'
                    }`}
                  >
                    {isAr ? 'تنبيه تكرار اللكمات وثبات الرأس' : 'Repeat & Head-Freeze Alerts'}:{' '}
                    {settings.formCheckAlertsEnabled
                      ? isAr
                        ? 'مفعّل'
                        : 'ON'
                      : isAr
                      ? 'متوقف'
                      : 'OFF'}
                  </button>
                </div>
              </div>
            </div>

            {/* Live Fault Log */}
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  {isAr ? 'سجل الملاحظات الفنية المرصودة' : 'Detected Technical Fault Log'}
                </h3>
                {formFaults.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearFormFaults}
                    className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    {isAr ? 'مسح السجل' : 'Clear Log'}
                  </button>
                )}
              </div>

              {formFaults.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center">
                  {isAr
                    ? 'لم تُسجّل أخطاء فنية حتى الآن. ابدأ جولة مع الكاميرا أو في الاسبارنج لتظهر الملاحظات الفورية هنا.'
                    : 'No technical faults detected yet. Start a session with Camera or Sparring to review live coaching notes here.'}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {formFaults.slice(0, 12).map((fault) => (
                    <div
                      key={fault.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                    >
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-white">
                          {isAr ? fault.titleAr : fault.titleEn}
                        </p>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                          {isAr ? fault.fixAr : fault.fixEn}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[#64748B] shrink-0">
                        {new Date(fault.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. FIGHT NIGHT / CAREER MODE                                 */}
        {/* ============================================================ */}
        {activeSubTab === 'fightnight' && (
          <div className="space-y-5">
            {/* Career Summary Strip */}
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {isAr ? 'بطاقة مسيرتك الاحترافية (Fight Night)' : 'Your Fight Night Career Record'}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  {isAr
                    ? 'اهزم الخصوم الأربعة المتدرجين ببطاقة حكّام 10-Point الرسمية لكل جولة.'
                    : 'Defeat all 4 distinct boxing styles with official round-by-round 10-point judge scoring.'}
                </p>
              </div>
              <div className="flex items-center gap-5 font-mono-tabular">
                <div>
                  <p className="text-[11px] text-[#94A3B8]">{isAr ? 'فوز' : 'WINS'}</p>
                  <p className="text-2xl font-bold text-[#10B981]">{career.wins}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8]">{isAr ? 'خسارة' : 'LOSS'}</p>
                  <p className="text-2xl font-bold text-[#EF4444]">{career.losses}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8]">{isAr ? 'تعادل' : 'DRAW'}</p>
                  <p className="text-2xl font-bold text-[#F59E0B]">{career.draws}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8]">KO/TKO</p>
                  <p className="text-2xl font-bold text-white">{career.knockouts}</p>
                </div>
              </div>
            </div>

            {/* 4 Opponent Fight Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {FIGHT_NIGHT_OPPONENTS.map((opp, idx) => {
                const defeated = career.defeatedIds.includes(opp.id);
                const isCurrent = activeBoutOpponent?.id === opp.id;
                return (
                  <div
                    key={opp.id}
                    className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-[#94A3B8]">
                            {isAr ? `النزال 0${idx + 1}` : `Bout 0${idx + 1}`} ·{' '}
                            {isAr ? opp.heightLabelAr : opp.heightLabelEn}
                          </p>
                          <h3 className="text-lg font-bold text-white mt-0.5">
                            {isAr ? opp.nameAr : opp.nameEn}{' '}
                            <span className="text-sm font-medium text-[#94A3B8]">
                              — {isAr ? opp.nicknameAr : opp.nicknameEn}
                            </span>
                          </h3>
                        </div>
                        {defeated && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#10B981] shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{isAr ? 'مهزوم' : 'Defeated'}</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#CBD5E1]">{isAr ? opp.styleAr : opp.styleEn}</p>

                      <div className="bg-[#0C1018] border border-white/[0.06] rounded-xl p-3 space-y-1">
                        <p className="text-[11px] font-semibold text-[#F59E0B]">
                          {isAr ? 'تقرير الكشافة (نقطة الضعف)' : 'Scouting Report (Weakness)'}
                        </p>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed">
                          {isAr ? opp.weaknessAr : opp.weaknessEn}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[#94A3B8] font-mono-tabular">
                        <span>
                          {opp.rounds} {isAr ? 'جولات' : 'Rounds'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {Math.floor(opp.roundSeconds / 60)}:
                          {String(opp.roundSeconds % 60).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {opp.stance === 'southpaw'
                            ? isAr
                              ? 'أعسر Southpaw'
                              : 'Southpaw'
                            : isAr
                            ? 'أرثوذكس'
                            : 'Orthodox'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartFightNightBout(opp)}
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                    >
                      <Swords className="w-4 h-4" />
                      <span>
                        {isCurrent
                          ? isAr
                            ? 'العودة للنزال الجاري'
                            : 'Resume Active Bout'
                          : isAr
                          ? 'خوض النزال الآن'
                          : 'Enter Ring Now'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Official Judge Scorecard History */}
            {career.history.length > 0 && (
              <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#F59E0B]" />
                    <span>{isAr ? 'بطاقات الحكّام السابقة' : 'Recent Fight Scorecards'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={onResetCareer}
                    className="text-xs text-[#94A3B8] hover:text-[#EF4444] cursor-pointer"
                  >
                    {isAr ? 'إعادة ضبط المسيرة' : 'Reset Career'}
                  </button>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {career.history.slice(0, 6).map((bout) => (
                    <div
                      key={bout.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {isAr ? bout.opponentNameAr : bout.opponentNameEn} ·{' '}
                          <span
                            className={
                              bout.outcome === 'win'
                                ? 'text-[#10B981]'
                                : bout.outcome === 'loss'
                                ? 'text-[#EF4444]'
                                : 'text-[#F59E0B]'
                            }
                          >
                            {isAr ? bout.methodAr : bout.methodEn}
                          </span>
                        </p>
                        <p className="text-xs text-[#94A3B8] font-mono-tabular mt-0.5">
                          {isAr ? 'النقاط' : 'Cards'}: {bout.playerTotal}-{bout.oppTotal} ·{' '}
                          {isAr ? 'إصاباتك' : 'Your Hits'}: {bout.playerHits} ·{' '}
                          {isAr ? 'إصاباته' : 'Opp Hits'}: {bout.oppHits}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
                        {bout.roundScores.map((rs) => (
                          <span key={rs.round}>
                            R{rs.round}: {rs.player}-{rs.opp}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 3. MULTI-CLIP VIDEO SPLITTER                                 */}
        {/* ============================================================ */}
        {activeSubTab === 'splitter' && (
          <div className="space-y-5">
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {isAr ? 'مقسّم الفيديو السريع للكمات' : 'Multi-Move Video Splitter'}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {isAr
                      ? 'ارفع فيديو تدريبياً واحداً طويلاً ثم حدد بداية ونهاية كل لكمة ليتم حفظها تلقائياً في حزمة ملاكمك بدون قص خارجي.'
                      : 'Upload one continuous training video, mark start/end timestamps for each punch or slip, and save all clips straight into your Fighter Pack.'}
                  </p>
                </div>

                {packs.length > 0 && (
                  <select
                    value={activePackId ?? ''}
                    onChange={(e) => onSelectPack(e.target.value)}
                    className="min-h-[42px] bg-[#0C1018] border border-white/12 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                  >
                    {packs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isAr ? `الحزمة: ${p.name}` : `Pack: ${p.name}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Upload Trigger */}
              <label className="min-h-[52px] w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border border-dashed border-white/20 hover:border-[#DC2626] bg-[#0C1018] hover:bg-[#141A27] text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#DC2626]" />
                <span>
                  {sourceFile
                    ? isAr
                      ? `الفيديو الحالي: ${sourceFile.name} (اضغط لتغيير الملف)`
                      : `Loaded: ${sourceFile.name} (Click to replace)`
                    : isAr
                    ? 'اختر فيديو تدريبي واحد (.mp4 / .webm / .mov)'
                    : 'Choose one training video (.mp4 / .webm / .mov)'}
                </span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLoadSplitVideo(f);
                    e.target.value = '';
                  }}
                />
              </label>

              {/* Video Scrubber & Marker Controls */}
              {sourceUrl && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                  <div className="space-y-3">
                    <div className="rounded-xl overflow-hidden bg-black border border-white/10 aspect-video flex items-center justify-center">
                      <video
                        ref={splitterVideoRef}
                        src={sourceUrl}
                        playsInline
                        muted
                        className="w-full h-full object-contain"
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration || 0;
                          setVideoDuration(d);
                          setMarkStart(0);
                          setMarkEnd(Math.min(d, 1.2));
                        }}
                        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                        onEnded={() => setIsPlayingSplit(false)}
                      />
                    </div>

                    {/* Timeline Slider */}
                    <div className="space-y-1.5">
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, videoDuration)}
                        step={0.05}
                        value={Math.min(currentTime, videoDuration || 0)}
                        onChange={(e) => seekSplitVideo(Number(e.target.value))}
                        className="w-full accent-[#DC2626] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-xs font-mono-tabular text-[#94A3B8]">
                        <span>{currentTime.toFixed(2)}s</span>
                        <span>
                          {isAr ? 'المدة الكلية' : 'Total'}: {videoDuration.toFixed(2)}s
                        </span>
                      </div>
                    </div>

                    {/* Transport Buttons */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => seekSplitVideo(currentTime - 0.1)}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-[#161D2C] border border-white/10 text-xs font-mono-tabular font-bold text-white cursor-pointer"
                      >
                        -0.1s
                      </button>
                      <button
                        type="button"
                        onClick={togglePlaySplitVideo}
                        className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E2638] hover:bg-[#27324A] border border-white/12 text-xs font-bold text-white cursor-pointer"
                      >
                        {isPlayingSplit ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                        <span>
                          {isPlayingSplit
                            ? isAr
                              ? 'إيقاف مؤقت'
                              : 'Pause'
                            : isAr
                            ? 'تشغيل'
                            : 'Play'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => seekSplitVideo(currentTime + 0.1)}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-[#161D2C] border border-white/10 text-xs font-mono-tabular font-bold text-white cursor-pointer"
                      >
                        +0.1s
                      </button>
                    </div>
                  </div>

                  {/* Segment Builder Controls */}
                  <div className="space-y-4 bg-[#0C1018] border border-white/[0.06] rounded-xl p-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#CBD5E1] block">
                        {isAr ? 'اختر الحركة / اللكمة لهذا المقطع' : 'Assign Move to This Clip'}
                      </label>
                      <select
                        value={selectedSplitMove}
                        onChange={(e) => setSelectedSplitMove(e.target.value as MoveId)}
                        className="w-full min-h-[44px] bg-[#141A28] border border-white/12 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-white"
                      >
                        {allSplittableMoves.map((mv) => (
                          <option key={mv.id} value={mv.id}>
                            {isAr ? mv.labelAr : mv.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const s = Number(currentTime.toFixed(2));
                            setMarkStart(s);
                            if (markEnd <= s + 0.1) {
                              setMarkEnd(Math.min(videoDuration || s + 1, Number((s + 0.8).toFixed(2))));
                            }
                          }}
                          className="min-h-[42px] w-full px-3 py-2 rounded-xl bg-[#161D2C] hover:bg-[#1E283D] border border-white/10 text-xs font-bold text-white cursor-pointer"
                        >
                          {isAr ? 'تحديد البداية هنا' : 'Mark Start Here'}
                        </button>
                        <p className="text-center text-xs font-mono-tabular text-[#38BDF8]">
                          IN: {markStart.toFixed(2)}s
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setMarkEnd(Math.max(markStart + 0.15, Number(currentTime.toFixed(2))))
                          }
                          className="min-h-[42px] w-full px-3 py-2 rounded-xl bg-[#161D2C] hover:bg-[#1E283D] border border-white/10 text-xs font-bold text-white cursor-pointer"
                        >
                          {isAr ? 'تحديد النهاية هنا' : 'Mark End Here'}
                        </button>
                        <p className="text-center text-xs font-mono-tabular text-[#F59E0B]">
                          OUT: {markEnd.toFixed(2)}s
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#94A3B8] font-mono-tabular">
                      <span>
                        {isAr ? 'طول المقطع المحدد' : 'Clip Length'}:{' '}
                        <strong className="text-white">
                          {Math.max(0.15, markEnd - markStart).toFixed(2)}s
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => previewSegment(markStart, markEnd)}
                        className="text-[#38BDF8] hover:underline font-semibold cursor-pointer"
                      >
                        {isAr ? 'معاينة الجزء' : 'Preview Slice'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddSegment}
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isAr ? 'إضافة المقطع لقائمة الحفظ' : 'Add Move Slice to Queue'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Queued Segments List */}
              {segments.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-white/[0.08]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {isAr
                        ? `المقاطع الجاهزة للحفظ (${segments.length})`
                        : `Ready to Save (${segments.length} clips)`}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={savingSplits}
                        onClick={() => handleSaveAllSegments(false)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161D2C] hover:bg-[#1E273B] border border-white/12 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        {savingSplits
                          ? isAr
                            ? 'جاري الحفظ...'
                            : 'Saving...'
                          : isAr
                          ? 'حفظ في الحزمة فقط'
                          : 'Save to Pack'}
                      </button>
                      <button
                        type="button"
                        disabled={savingSplits}
                        onClick={() => handleSaveAllSegments(true)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#052E16] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isAr ? 'حفظ وتفعيل ملاكم الفيديو' : 'Save & Activate Video Fighter'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {segments.map((seg) => {
                      const mvName =
                        seg.moveId === 'idle'
                          ? isAr
                            ? 'وقفة الاستعداد'
                            : 'Idle Stance'
                          : isAr
                          ? BOXING_MOVES[seg.moveId].nameAr
                          : BOXING_MOVES[seg.moveId].nameEn;
                      return (
                        <div
                          key={seg.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0C1018] border border-white/[0.08]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{mvName}</p>
                            <p className="text-[11px] font-mono-tabular text-[#94A3B8]">
                              {seg.startSec.toFixed(2)}s — {seg.endSec.toFixed(2)}s
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => previewSegment(seg.startSec, seg.endSec)}
                              className="p-2 rounded-lg text-[#38BDF8] hover:bg-white/[0.06] cursor-pointer"
                              aria-label="Preview"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSegments((prev) => prev.filter((item) => item.id !== seg.id))
                              }
                              className="p-2 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-white/[0.06] cursor-pointer"
                              aria-label="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {splitStatus && (
                <p className="text-xs font-semibold text-[#10B981] pt-1">{splitStatus}</p>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 4. WEEKLY PLAN & PROGRESS ANALYTICS                          */}
        {/* ============================================================ */}
        {activeSubTab === 'analytics' && (
          <div className="space-y-6">
            {/* Real Progress Charts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  {isAr ? 'تطور سرعة رد الفعل (الأقل أفضل)' : 'Reaction Speed Trend (Lower is Better)'}
                </p>
                <MiniLineChart
                  values={reactionSeries}
                  color="#38BDF8"
                  unit="ms"
                  invertBetter
                  emptyLabel={
                    isAr
                      ? 'أكمل جلستين مع رد الفعل لعرض المنحنى'
                      : 'Complete 2+ sessions to plot reaction speed'
                  }
                />
              </div>

              <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  {isAr ? 'دقة التفادي والدفاع (%)' : 'Defense & Evade Accuracy (%)'}
                </p>
                <MiniLineChart
                  values={accuracySeries}
                  color="#10B981"
                  unit="%"
                  emptyLabel={
                    isAr
                      ? 'أكمل جلستين لعرض منحنى الدقة الدفاعية'
                      : 'Complete 2+ sessions to plot defense accuracy'
                  }
                />
              </div>

              <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  {isAr ? 'معدل اللكمات في الدقيقة (SPM)' : 'Punch Output Pace (SPM)'}
                </p>
                <MiniLineChart
                  values={spmSeries}
                  color="#F59E0B"
                  unit="/m"
                  emptyLabel={
                    isAr
                      ? 'أكمل جلستين لعرض تطور معدل اللكمات'
                      : 'Complete 2+ sessions to plot punch pace'
                  }
                />
              </div>
            </div>

            {/* 7-Day Balanced Weekly Plan */}
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {isAr ? 'الخطة الأسبوعية المتوازنة (7 أيام)' : 'Balanced 7-Day Boxing Plan'}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {isAr
                      ? 'توزيع ذكي بين السرعة، القوة، الدفاع، الاسبارنج، والاستشفاء النشط.'
                      : 'Structured balance across speed, power, defense, sparring, and active recovery.'}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-bold text-[#10B981]">
                  {completedWeekDays.length} / 7 {isAr ? 'مكتمل' : 'Done'}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {WEEKLY_TRAINING_PLAN.map((day) => {
                  const done = completedWeekDays.includes(day.dayIndex);
                  return (
                    <div
                      key={day.dayIndex}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleWeekDay(day.dayIndex)}
                          aria-label={isAr ? 'تحديد كمكتمل' : 'Toggle completed'}
                          className={`mt-0.5 w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            done
                              ? 'bg-[#10B981] border-[#10B981] text-[#052E16]'
                              : 'bg-[#0C1018] border-white/15 text-transparent hover:border-white/40'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <div>
                          <p className="text-xs text-[#94A3B8]">
                            <strong className="text-white">{isAr ? day.dayAr : day.dayEn}</strong> ·{' '}
                            {isAr ? day.durationLabelAr : day.durationLabelEn} ·{' '}
                            {day.recommendedRounds} {isAr ? 'جولات' : 'rds'}
                          </p>
                          <p
                            className={`text-sm font-bold mt-0.5 ${
                              done ? 'text-[#94A3B8] line-through' : 'text-white'
                            }`}
                          >
                            {isAr ? day.focusAr : day.focusEn}
                          </p>
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            {isAr ? day.detailAr : day.detailEn}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLaunchWeeklyDay(day)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#161E2E] hover:bg-[#DC2626] border border-white/10 hover:border-[#EF4444] text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        {isAr ? 'ابدأ تمرين اليوم' : 'Start Day'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 5. PRO ROUND BELL & BREATHING PACER                          */}
        {/* ============================================================ */}
        {activeSubTab === 'protimer' && (
          <div className="space-y-5">
            {/* Pro Round Presets */}
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {isAr ? 'قوالب الجولات الاحترافية وصوت الحلبة' : 'Pro Round Presets & Ring Audio'}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {isAr
                      ? 'اضبط توقيت الجولات بضغطة واحدة مع صوت الخشب التحذيري لآخر 10 ثوانٍ (Clapper).'
                      : 'Configure authentic fight round clocks with the official 10-second wooden clapper.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playBell(1);
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161D2C] hover:bg-[#1E283D] border border-white/10 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>{isAr ? 'تجربة الجرس' : 'Test Bell'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playClapper();
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161D2C] hover:bg-[#1E283D] border border-white/10 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>{isAr ? 'تجربة خشب 10ث' : 'Test 10s Clapper'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PRO_TIMER_PRESETS.map((preset) => {
                  const selected =
                    settings.totalRounds === preset.totalRounds &&
                    settings.roundSeconds === preset.roundSeconds &&
                    settings.restSeconds === preset.restSeconds;
                  return (
                    <div
                      key={preset.id}
                      className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-[#DC2626]/12 border-[#DC2626]'
                          : 'bg-[#0C1018] border-white/[0.07]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {isAr ? preset.nameAr : preset.nameEn}
                        </p>
                        <p className="text-xs font-mono-tabular text-[#94A3B8] mt-1">
                          {isAr ? preset.descAr : preset.descEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onApplyTimerPresetAndStart(
                              preset.totalRounds,
                              preset.roundSeconds,
                              preset.restSeconds,
                              false
                            )
                          }
                          className="min-h-[40px] flex-1 px-3 py-2 rounded-lg bg-[#161D2C] hover:bg-[#1E273B] border border-white/10 text-xs font-bold text-white cursor-pointer"
                        >
                          {isAr ? 'تطبيق الإعداد' : 'Apply'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onApplyTimerPresetAndStart(
                              preset.totalRounds,
                              preset.roundSeconds,
                              preset.restSeconds,
                              true
                            )
                          }
                          className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تطبيق وابدأ' : 'Apply & Go'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Clapper & Punch Exhale Global Toggles */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      tenSecondClapperEnabled: !settings.tenSecondClapperEnabled,
                    })
                  }
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    settings.tenSecondClapperEnabled
                      ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                      : 'bg-[#0C1018] border-white/10 text-[#94A3B8]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 inline me-1.5" />
                  {isAr ? 'إنذار الخشب في آخر 10 ثوانٍ' : '10-Second Wood Clapper'}:{' '}
                  {settings.tenSecondClapperEnabled
                    ? isAr
                      ? 'مفعّل'
                      : 'ON'
                    : isAr
                    ? 'متوقف'
                    : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ breathCueEnabled: !settings.breathCueEnabled })
                  }
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    settings.breathCueEnabled
                      ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                      : 'bg-[#0C1018] border-white/10 text-[#94A3B8]'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5 inline me-1.5" />
                  {isAr ? 'صوت الزفير الحاد مع كل لكمة' : 'Sharp Exhale Cue on Punches'}:{' '}
                  {settings.breathCueEnabled
                    ? isAr
                      ? 'مفعّل'
                      : 'ON'
                    : isAr
                    ? 'متوقف'
                    : 'OFF'}
                </button>
              </div>
            </div>

            {/* Interactive Breathing Pacer */}
            <div className="bg-[#111622] border border-white/[0.08] rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#38BDF8]" />
                    <span>{isAr ? 'مدرّب إيقاع التنفس والزفير' : 'Interactive Breathing Pacer'}</span>
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {isAr
                      ? 'تمرّن على الزفير الحاد أثناء اللكم أو استرجاع النبض السريع بين الجولات بصوت وإيقاع بصري متزامن.'
                      : 'Train sharp punch exhalations or rapid between-round recovery with synchronized audio & visual cadence.'}
                  </p>
                </div>

                <div className="space-y-2">
                  {BREATHING_PATTERNS.map((pat) => {
                    const active = pat.id === breathPatternId;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => {
                          setBreathPatternId(pat.id);
                          setBreathRunning(false);
                        }}
                        className={`w-full text-start p-3 rounded-xl border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#162033] border-[#38BDF8] text-white'
                            : 'bg-[#0C1018] border-white/[0.06] text-[#CBD5E1] hover:bg-[#131926]'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-bold">
                          {isAr ? pat.nameAr : pat.nameEn}
                        </p>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">
                          {isAr ? pat.descAr : pat.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visual Breathing Ring */}
              <div className="flex flex-col items-center justify-center gap-5 bg-[#0C1018] border border-white/[0.06] rounded-2xl py-8 px-4">
                <div
                  className="w-40 h-40 rounded-full border-4 flex flex-col items-center justify-center transition-transform duration-700"
                  style={{
                    borderColor:
                      currentBreathPhase.kind === 'inhale'
                        ? '#38BDF8'
                        : currentBreathPhase.kind === 'exhale'
                        ? '#DC2626'
                        : '#F59E0B',
                    transform: !breathRunning
                      ? 'scale(1)'
                      : currentBreathPhase.kind === 'inhale'
                      ? 'scale(1.12)'
                      : currentBreathPhase.kind === 'exhale'
                      ? 'scale(0.88)'
                      : 'scale(1.04)',
                  }}
                >
                  <span className="text-3xl font-bold font-mono-tabular text-white">
                    {breathSecLeft}s
                  </span>
                  <span className="text-xs font-semibold text-[#CBD5E1] mt-1 text-center px-3">
                    {isAr ? currentBreathPhase.labelAr : currentBreathPhase.labelEn}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      setBreathRunning((r) => !r);
                    }}
                    className={`min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
                      breathRunning
                        ? 'bg-[#232938] text-white border border-white/15'
                        : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    }`}
                  >
                    {breathRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>
                      {breathRunning
                        ? isAr
                          ? 'إيقاف الإيقاع'
                          : 'Stop Pacer'
                        : isAr
                        ? 'ابدأ تدريب التنفس'
                        : 'Start Breathing'}
                    </span>
                  </button>
                  {breathRunning && (
                    <button
                      type="button"
                      onClick={() => setBreathRunning(false)}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#161D2C] border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                      aria-label="Reset"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
