import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Film,
  Flame,
  LineChart,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Shield,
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
import { FightCampToolsPanel } from './FightCampToolsPanel';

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
  // 6. Slow-Mo Self-Review & Fight Camp Tools
  hasReplayClip: boolean;
  onOpenReplayModal: () => void;
  onOpenCustomSlowMoFile: (file: File) => void;
  campRefreshNonce?: number;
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
      <div className="h-28 flex items-center justify-center text-xs font-medium text-[#64748B] border border-[#E2E8F0] rounded-xl bg-white px-3 text-center">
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
        <span className="font-mono-tabular font-extrabold text-[#0B0D11] text-base">
          {last}
          {unit}
        </span>
        <span
          className={`font-mono-tabular font-bold ${
            delta === 0 ? 'text-[#64748B]' : improved ? 'text-[#059669]' : 'text-[#D97706]'
          }`}
        >
          {delta > 0 ? `+${delta}` : delta}
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 rounded-xl bg-white border border-[#E2E8F0]"
        role="img"
        aria-label="Progress trend chart"
      >
        <defs>
          <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={area} fill={`url(#grad-${color.replace('#', '')})`} />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3.4" fill="#FFFFFF" stroke={color} strokeWidth="2.2" />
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
  hasReplayClip,
  onOpenReplayModal,
  onOpenCustomSlowMoFile,
  campRefreshNonce = 0,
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
    { id: 'fightcamp', labelAr: 'أدوات المعسكر', labelEn: 'Fight Camp', Icon: Shield },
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
    <div className="flex-1 overflow-y-auto bg-white text-[#0B0D11] px-4 sm:px-6 md:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        {/* Editorial White Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E5E7EB] pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0D11] tracking-tight">
              {isAr ? 'الجدول وأدوات الملاكمين الاحترافية' : 'Schedule & Pro Boxing Suite'}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1">
              {isAr
                ? 'خطة الأسبوع وتحليلات التطور · فحص الأداء بالكاميرا · بطولة النزالات · مقسّم الفيديو · الجرس والتنفس'
                : 'Weekly Plan & Analytics · Live Camera Form Check · Fight Night Career · Video Splitter · Pro Bell & Breathing'}
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-[#64748B] flex items-center gap-3 shrink-0 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2">
            <span>
              {isAr ? 'السجل' : 'Record'}:{' '}
              <strong className="text-[#0B0D11]">
                {career.wins}-{career.losses}-{career.draws}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              |
            </span>
            <span>
              {isAr ? 'أيام الأسبوع' : 'Week'}:{' '}
              <strong className="text-[#059669]">{completedWeekDays.length}/7</strong>
            </span>
          </div>
        </div>

        {/* 5 Sub-Tabs Clean Segmented Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {subTabs.map(({ id, labelAr, labelEn, Icon }) => {
            const active = activeSubTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSubTab(id)}
                className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0B0D11] hover:bg-[#F1F5F9]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#EF1F1F]' : ''}`} />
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
              {/* Form Quality Summary — Jet-Black Editorial Spotlight Card */}
              <div className="bg-[#0B0D11] text-white rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-white/70">
                    {isAr ? 'تقييم الانضباط الفني للجولة الحالية' : 'Live Technical Form Rating'}
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-4xl font-extrabold font-mono-tabular text-white">
                      {formScore}
                    </span>
                    <span className="text-sm text-white/50 font-mono-tabular">/ 100</span>
                  </div>
                  <p className="text-xs text-white/75 mt-2.5 leading-relaxed">
                    {isAr
                      ? 'يراقب ارتفاع اليد الحامية (Guard)، تنوع اللكمات، وحركة الرأس بعد كل سلسلة هجوم.'
                      : 'Tracks guard height via live camera, punch variety, and head movement after combinations.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onLaunchFormCheckSession}
                    className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {isAr ? 'ابدأ الفحص المباشر في الحلبة' : 'Start Live Camera Form Check'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Live Guard & Tracker Controls */}
              <div className="lg:col-span-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0B0D11]">
                      {isAr ? 'حالة مراقب الأخطاء الفنية' : 'Technical Fault Monitor'}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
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
                    className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                      cameraState.active
                        ? 'bg-[#059669] border-[#059669] text-white hover:bg-[#047857]'
                        : 'bg-[#0B0D11] border-[#0B0D11] text-white hover:bg-[#1E293B]'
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
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {isAr ? 'هبوط الحراسة' : 'Guard Drops'}
                    </p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-[#DC2626] mt-1">
                      {liveGuardDrops}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {isAr ? 'تنبيهات التكرار' : 'Pattern Faults'}
                    </p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-[#D97706] mt-1">
                      {formFaults.filter((f) => f.type !== 'guard_drop').length}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {isAr ? 'نسبة الدفاع' : 'Defense Ratio'}
                    </p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-[#059669] mt-1">
                      {liveStrikes > 0
                        ? `${Math.min(100, Math.round((liveDodges / Math.max(1, liveStrikes)) * 100))}%`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Slow-Mo Self-Review Studio (0.25x / 0.5x) */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B0D11]">
                      <Film className="w-4 h-4 text-[#EF1F1F] shrink-0" />
                      <span>
                        {isAr
                          ? 'المراجعة البطيئة لأدائك (0.25x / 0.5x + إطار بإطار)'
                          : 'Slow-Mo Self-Review (0.25x / 0.5x + Frame Step)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      {isAr
                        ? 'راجع تسجيل الكاميرا أو ارفع أي مقطع تدريب لتحليل الحراسة وحركة الرأس بالتكرار A–B.'
                        : 'Review your recorded camera clip or upload any drill video with A–B looping & form checklist.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {hasReplayClip && (
                      <button
                        type="button"
                        onClick={onOpenReplayModal}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>{isAr ? 'مراجعة تسجيل الكاميرا' : 'Review Camera Clip'}</span>
                      </button>
                    )}
                    <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-extrabold text-white cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>{isAr ? 'تحليل مقطع من جهازك' : 'Analyze Video File'}</span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onOpenCustomSlowMoFile(file);
                          }
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Settings toggles */}
                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ guardAlertEnabled: !settings.guardAlertEnabled })
                    }
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      settings.guardAlertEnabled
                        ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0B0D11]'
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
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      settings.formCheckAlertsEnabled
                        ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0B0D11]'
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
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0B0D11]">
                  {isAr ? 'سجل الملاحظات الفنية المرصودة' : 'Detected Technical Fault Log'}
                </h3>
                {formFaults.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearFormFaults}
                    className="text-xs font-bold text-[#64748B] hover:text-[#EF1F1F] cursor-pointer"
                  >
                    {isAr ? 'مسح السجل' : 'Clear Log'}
                  </button>
                )}
              </div>

              {formFaults.length === 0 ? (
                <p className="text-xs font-medium text-[#64748B] bg-white border border-[#E2E8F0] rounded-xl py-5 px-4 text-center">
                  {isAr
                    ? 'لم تُسجّل أخطاء فنية حتى الآن. ابدأ جولة مع الكاميرا أو في الاسبارنج لتظهر الملاحظات الفورية هنا.'
                    : 'No technical faults detected yet. Start a session with Camera or Sparring to review live coaching notes here.'}
                </p>
              ) : (
                <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9] px-4">
                  {formFaults.slice(0, 12).map((fault) => (
                    <div
                      key={fault.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                    >
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#0B0D11]">
                          {isAr ? fault.titleAr : fault.titleEn}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {isAr ? fault.fixAr : fault.fixEn}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono-tabular font-semibold text-[#64748B] shrink-0">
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
            {/* Career Summary Strip — Jet-Black Hero Banner */}
            <div className="bg-[#0B0D11] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  {isAr ? 'بطاقة مسيرتك الاحترافية (Fight Night)' : 'Your Fight Night Career Record'}
                </h2>
                <p className="text-xs text-white/75">
                  {isAr
                    ? 'اهزم الخصوم الأربعة المتدرجين ببطاقة حكّام 10-Point الرسمية لكل جولة.'
                    : 'Defeat all 4 distinct boxing styles with official round-by-round 10-point judge scoring.'}
                </p>
              </div>
              <div className="flex items-center gap-5 font-mono-tabular">
                <div>
                  <p className="text-[11px] text-white/60">{isAr ? 'فوز' : 'WINS'}</p>
                  <p className="text-2xl font-extrabold text-[#34D399]">{career.wins}</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/60">{isAr ? 'خسارة' : 'LOSS'}</p>
                  <p className="text-2xl font-extrabold text-[#F87171]">{career.losses}</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/60">{isAr ? 'تعادل' : 'DRAW'}</p>
                  <p className="text-2xl font-extrabold text-[#FBBF24]">{career.draws}</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/60">KO/TKO</p>
                  <p className="text-2xl font-extrabold text-white">{career.knockouts}</p>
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
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isCurrent
                        ? 'bg-white border-2 border-[#EF1F1F] shadow-sm'
                        : 'bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#64748B]">
                            {isAr ? `النزال 0${idx + 1}` : `Bout 0${idx + 1}`} ·{' '}
                            {isAr ? opp.heightLabelAr : opp.heightLabelEn}
                          </p>
                          <h3 className="text-lg font-extrabold text-[#0B0D11] mt-0.5">
                            {isAr ? opp.nameAr : opp.nameEn}{' '}
                            <span className="text-sm font-semibold text-[#64748B]">
                              — {isAr ? opp.nicknameAr : opp.nicknameEn}
                            </span>
                          </h3>
                        </div>
                        {defeated && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-extrabold text-[#047857] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'مهزوم' : 'Defeated'}</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-medium text-[#334155]">
                        {isAr ? opp.styleAr : opp.styleEn}
                      </p>

                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-1">
                        <p className="text-[11px] font-extrabold text-[#B45309]">
                          {isAr ? 'تقرير الكشافة (نقطة الضعف)' : 'Scouting Report (Weakness)'}
                        </p>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          {isAr ? opp.weaknessAr : opp.weaknessEn}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B] font-mono-tabular">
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
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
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
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#0B0D11] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#D97706]" />
                    <span>{isAr ? 'بطاقات الحكّام السابقة' : 'Recent Fight Scorecards'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={onResetCareer}
                    className="text-xs font-bold text-[#64748B] hover:text-[#EF1F1F] cursor-pointer"
                  >
                    {isAr ? 'إعادة ضبط المسيرة' : 'Reset Career'}
                  </button>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9] px-4">
                  {career.history.slice(0, 6).map((bout) => (
                    <div
                      key={bout.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-[#0B0D11]">
                          {isAr ? bout.opponentNameAr : bout.opponentNameEn} ·{' '}
                          <span
                            className={
                              bout.outcome === 'win'
                                ? 'text-[#059669]'
                                : bout.outcome === 'loss'
                                ? 'text-[#DC2626]'
                                : 'text-[#D97706]'
                            }
                          >
                            {isAr ? bout.methodAr : bout.methodEn}
                          </span>
                        </p>
                        <p className="text-xs text-[#64748B] font-mono-tabular mt-0.5">
                          {isAr ? 'النقاط' : 'Cards'}: {bout.playerTotal}-{bout.oppTotal} ·{' '}
                          {isAr ? 'إصاباتك' : 'Your Hits'}: {bout.playerHits} ·{' '}
                          {isAr ? 'إصاباته' : 'Opp Hits'}: {bout.oppHits}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono-tabular font-bold text-[#475569]">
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
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B0D11]">
                    {isAr ? 'مقسّم الفيديو السريع للكمات' : 'Multi-Move Video Splitter'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                    {isAr
                      ? 'ارفع فيديو تدريبياً واحداً طويلاً ثم حدد بداية ونهاية كل لكمة ليتم حفظها تلقائياً في حزمة ملاكمك بدون قص خارجي.'
                      : 'Upload one continuous training video, mark start/end timestamps for each punch or slip, and save all clips straight into your Fighter Pack.'}
                  </p>
                </div>

                {packs.length > 0 && (
                  <select
                    value={activePackId ?? ''}
                    onChange={(e) => onSelectPack(e.target.value)}
                    className="min-h-[42px] bg-white border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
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
              <label className="min-h-[54px] w-full flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-2xl border-2 border-dashed border-[#CBD5E1] hover:border-[#EF1F1F] bg-white hover:bg-[#FEF2F2]/40 text-xs sm:text-sm font-bold text-[#0B0D11] cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#EF1F1F]" />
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
                    <div className="rounded-2xl overflow-hidden bg-[#0B0D11] border border-[#E2E8F0] aspect-video flex items-center justify-center">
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
                        className="w-full accent-[#EF1F1F] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-xs font-mono-tabular font-bold text-[#64748B]">
                        <span className="text-[#0B0D11]">{currentTime.toFixed(2)}s</span>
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
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-mono-tabular font-bold text-[#0B0D11] cursor-pointer"
                      >
                        -0.1s
                      </button>
                      <button
                        type="button"
                        onClick={togglePlaySplitVideo}
                        className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-extrabold text-white cursor-pointer"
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
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-mono-tabular font-bold text-[#0B0D11] cursor-pointer"
                      >
                        +0.1s
                      </button>
                    </div>
                  </div>

                  {/* Segment Builder Controls */}
                  <div className="space-y-4 bg-white border border-[#E2E8F0] rounded-2xl p-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#475569] block">
                        {isAr ? 'اختر الحركة / اللكمة لهذا المقطع' : 'Assign Move to This Clip'}
                      </label>
                      <select
                        value={selectedSplitMove}
                        onChange={(e) => setSelectedSplitMove(e.target.value as MoveId)}
                        className="w-full min-h-[44px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-[#0B0D11] focus:outline-none focus:border-[#0B0D11]"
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
                              setMarkEnd(
                                Math.min(videoDuration || s + 1, Number((s + 0.8).toFixed(2)))
                              );
                            }
                          }}
                          className="min-h-[42px] w-full px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
                        >
                          {isAr ? 'تحديد البداية هنا' : 'Mark Start Here'}
                        </button>
                        <p className="text-center text-xs font-mono-tabular font-bold text-[#0284C7]">
                          IN: {markStart.toFixed(2)}s
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setMarkEnd(Math.max(markStart + 0.15, Number(currentTime.toFixed(2))))
                          }
                          className="min-h-[42px] w-full px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
                        >
                          {isAr ? 'تحديد النهاية هنا' : 'Mark End Here'}
                        </button>
                        <p className="text-center text-xs font-mono-tabular font-bold text-[#D97706]">
                          OUT: {markEnd.toFixed(2)}s
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#64748B] font-mono-tabular">
                      <span>
                        {isAr ? 'طول المقطع المحدد' : 'Clip Length'}:{' '}
                        <strong className="text-[#0B0D11]">
                          {Math.max(0.15, markEnd - markStart).toFixed(2)}s
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => previewSegment(markStart, markEnd)}
                        className="text-[#0284C7] hover:underline font-bold cursor-pointer"
                      >
                        {isAr ? 'معاينة الجزء' : 'Preview Slice'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddSegment}
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isAr ? 'إضافة المقطع لقائمة الحفظ' : 'Add Move Slice to Queue'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Queued Segments List */}
              {segments.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#0B0D11]">
                      {isAr
                        ? `المقاطع الجاهزة للحفظ (${segments.length})`
                        : `Ready to Save (${segments.length} clips)`}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={savingSplits}
                        onClick={() => handleSaveAllSegments(false)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer disabled:opacity-50"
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
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        {isAr ? 'حفظ وتفعيل ملاكم الفيديو' : 'Save & Activate Video Fighter'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0B0D11] truncate">
                              {mvName}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[#64748B]">
                              {seg.startSec.toFixed(2)}s — {seg.endSec.toFixed(2)}s
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => previewSegment(seg.startSec, seg.endSec)}
                              className="p-2 rounded-lg text-[#0284C7] hover:bg-[#F1F5F9] cursor-pointer"
                              aria-label="Preview"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSegments((prev) => prev.filter((item) => item.id !== seg.id))
                              }
                              className="p-2 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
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
                <p className="text-xs font-bold text-[#059669] pt-1">{splitStatus}</p>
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
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-[#0B0D11]">
                  {isAr ? 'تطور سرعة رد الفعل (الأقل أفضل)' : 'Reaction Speed Trend (Lower is Better)'}
                </p>
                <MiniLineChart
                  values={reactionSeries}
                  color="#0284C7"
                  unit="ms"
                  invertBetter
                  emptyLabel={
                    isAr
                      ? 'أكمل جلستين مع رد الفعل لعرض المنحنى'
                      : 'Complete 2+ sessions to plot reaction speed'
                  }
                />
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-[#0B0D11]">
                  {isAr ? 'دقة التفادي والدفاع (%)' : 'Defense & Evade Accuracy (%)'}
                </p>
                <MiniLineChart
                  values={accuracySeries}
                  color="#059669"
                  unit="%"
                  emptyLabel={
                    isAr
                      ? 'أكمل جلستين لعرض منحنى الدقة الدفاعية'
                      : 'Complete 2+ sessions to plot defense accuracy'
                  }
                />
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-[#0B0D11]">
                  {isAr ? 'معدل اللكمات في الدقيقة (SPM)' : 'Punch Output Pace (SPM)'}
                </p>
                <MiniLineChart
                  values={spmSeries}
                  color="#D97706"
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
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B0D11]">
                    {isAr ? 'الخطة الأسبوعية المتوازنة (7 أيام)' : 'Balanced 7-Day Boxing Plan'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
                    {isAr
                      ? 'توزيع ذكي بين السرعة، القوة، الدفاع، الاسبارنج، والاستشفاء النشط.'
                      : 'Structured balance across speed, power, defense, sparring, and active recovery.'}
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-mono-tabular font-extrabold text-[#047857]">
                  {completedWeekDays.length} / 7 {isAr ? 'مكتمل' : 'Done'}
                </span>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#F1F5F9] px-4">
                {WEEKLY_TRAINING_PLAN.map((day) => {
                  const done = completedWeekDays.includes(day.dayIndex);
                  return (
                    <div
                      key={day.dayIndex}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleWeekDay(day.dayIndex)}
                          aria-label={isAr ? 'تحديد كمكتمل' : 'Toggle completed'}
                          className={`mt-0.5 w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            done
                              ? 'bg-[#059669] border-[#059669] text-white'
                              : 'bg-white border-[#CBD5E1] text-transparent hover:border-[#0B0D11]'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <div>
                          <p className="text-xs text-[#64748B] font-medium">
                            <strong className="text-[#0B0D11] font-extrabold">
                              {isAr ? day.dayAr : day.dayEn}
                            </strong>{' '}
                            · {isAr ? day.durationLabelAr : day.durationLabelEn} ·{' '}
                            {day.recommendedRounds} {isAr ? 'جولات' : 'rds'}
                          </p>
                          <p
                            className={`text-sm font-extrabold mt-0.5 ${
                              done ? 'text-[#94A3B8] line-through' : 'text-[#0B0D11]'
                            }`}
                          >
                            {isAr ? day.focusAr : day.focusEn}
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                            {isAr ? day.detailAr : day.detailEn}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLaunchWeeklyDay(day)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B0D11] hover:bg-[#EF1F1F] text-xs font-extrabold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B0D11]">
                    {isAr ? 'قوالب الجولات الاحترافية وصوت الحلبة' : 'Pro Round Presets & Ring Audio'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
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
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>{isAr ? 'تجربة الجرس' : 'Test Bell'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playClapper();
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#0284C7]" />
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
                      className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-white border-[#EF1F1F] shadow-sm'
                          : 'bg-white border-[#E2E8F0]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-extrabold text-[#0B0D11]">
                          {isAr ? preset.nameAr : preset.nameEn}
                        </p>
                        <p className="text-xs font-mono-tabular text-[#64748B] mt-1">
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
                          className="min-h-[40px] flex-1 px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-xs font-bold text-[#0B0D11] cursor-pointer"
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
                          className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-extrabold text-white cursor-pointer"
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
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      tenSecondClapperEnabled: !settings.tenSecondClapperEnabled,
                    })
                  }
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    settings.tenSecondClapperEnabled
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0B0D11]'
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
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    settings.breathCueEnabled
                      ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0B0D11]'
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
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-[#0B0D11] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#0284C7]" />
                    <span>{isAr ? 'مدرّب إيقاع التنفس والزفير' : 'Interactive Breathing Pacer'}</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-1">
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
                        className={`w-full text-start p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                          active
                            ? 'bg-[#0B0D11] border-[#0B0D11] text-white shadow-sm'
                            : 'bg-white border-[#E2E8F0] text-[#0B0D11] hover:border-[#0B0D11]/30'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-extrabold">
                          {isAr ? pat.nameAr : pat.nameEn}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-white/75' : 'text-[#64748B]'
                          }`}
                        >
                          {isAr ? pat.descAr : pat.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visual Breathing Ring — Jet-Black Studio Stage */}
              <div className="flex flex-col items-center justify-center gap-5 bg-[#0B0D11] text-white rounded-2xl py-9 px-4 shadow-sm">
                <div
                  className="w-40 h-40 rounded-full border-4 flex flex-col items-center justify-center transition-transform duration-700"
                  style={{
                    borderColor:
                      currentBreathPhase.kind === 'inhale'
                        ? '#38BDF8'
                        : currentBreathPhase.kind === 'exhale'
                        ? '#EF1F1F'
                        : '#FBBF24',
                    transform: !breathRunning
                      ? 'scale(1)'
                      : currentBreathPhase.kind === 'inhale'
                      ? 'scale(1.12)'
                      : currentBreathPhase.kind === 'exhale'
                      ? 'scale(0.88)'
                      : 'scale(1.04)',
                  }}
                >
                  <span className="text-3xl font-extrabold font-mono-tabular text-white">
                    {breathSecLeft}s
                  </span>
                  <span className="text-xs font-bold text-white/80 mt-1 text-center px-3">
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
                    className={`min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
                      breathRunning
                        ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                        : 'bg-[#EF1F1F] hover:bg-[#DC2626] text-white'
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
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white cursor-pointer"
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
        {/* ============================================================ */}
        {/* 6. FIGHT CAMP TOOLS (HAND-WRAP GUIDE + WEIGHT & RECOVERY)    */}
        {/* ============================================================ */}
        {activeSubTab === 'fightcamp' && (
          <FightCampToolsPanel
            lang={lang}
            currentWeightKg={settings.weightKg}
            onSyncWeightKg={(kg) => onUpdateSettings({ weightKg: kg })}
            refreshNonce={campRefreshNonce}
          />
        )}
      </div>
    </div>
  );
}
