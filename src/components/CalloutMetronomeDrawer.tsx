import { useEffect, useRef, useState } from 'react';
import { Check, Filter, Flame, Hand, Music, Play, Volume2 } from 'lucide-react';
import { BOXING_MOVES } from '../data/boxingData';
import type { Lang, MoveId, TrainingSettings } from '../types/boxing';
import { audioEngine } from '../utils/audioEngine';

interface CalloutMetronomeDrawerProps {
  lang: Lang;
  settings: TrainingSettings;
  onUpdateSettings: (patch: Partial<TrainingSettings>) => void;
}

const CALLOUT_PUNCH_MOVES: Exclude<MoveId, 'idle'>[] = [
  'jab',
  'cross',
  'lead_hook',
  'rear_hook',
  'lead_uppercut',
  'rear_uppercut',
  'body_left',
  'body_right',
];

const CALLOUT_DEFENSE_MOVES: Exclude<MoveId, 'idle'>[] = [
  'slip_left',
  'slip_right',
  'roll_left',
  'pull_back',
  'step_in',
  'pivot_left',
];

const ALL_CALLOUT_MOVES: Exclude<MoveId, 'idle'>[] = [
  ...CALLOUT_PUNCH_MOVES,
  ...CALLOUT_DEFENSE_MOVES,
];

const BPM_PRESETS: { bpm: number; ar: string; en: string }[] = [
  { bpm: 72, ar: 'تقني هادئ', en: 'Technical' },
  { bpm: 96, ar: 'إيقاع الظل', en: 'Shadow Flow' },
  { bpm: 118, ar: 'حركة قدمين', en: 'Footwork' },
  { bpm: 138, ar: 'ضغط عالٍ', en: 'High Pace' },
  { bpm: 156, ar: 'انفجار', en: 'Sprint' },
];

export function CalloutMetronomeDrawer({
  lang,
  settings,
  onUpdateSettings,
}: CalloutMetronomeDrawerProps) {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'callouts' | 'metronome'>(() =>
    settings.metronomeEnabled && !settings.calloutFilterEnabled ? 'metronome' : 'callouts'
  );
  const tapTimesRef = useRef<number[]>([]);
  const previewTimerRef = useRef<number | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewBeat, setPreviewBeat] = useState(-1);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearInterval(previewTimerRef.current);
      }
    };
  }, []);

  const allowedMoves: Exclude<MoveId, 'idle'>[] =
    Array.isArray(settings.calloutAllowedMoves) && settings.calloutAllowedMoves.length > 0
      ? settings.calloutAllowedMoves
      : ['jab', 'cross', 'lead_hook', 'rear_hook', 'slip_left', 'slip_right'];

  const beatsPerBar: 2 | 3 | 4 =
    settings.metronomeBeatsPerBar === 2 || settings.metronomeBeatsPerBar === 3
      ? settings.metronomeBeatsPerBar
      : 4;

  const toggleMove = (moveId: Exclude<MoveId, 'idle'>) => {
    const exists = allowedMoves.includes(moveId);
    if (exists && allowedMoves.length <= 1) return; // Always keep at least 1 move
    const next = exists
      ? allowedMoves.filter((m) => m !== moveId)
      : [...allowedMoves, moveId];
    onUpdateSettings({
      calloutFilterEnabled: true,
      calloutAllowedMoves: next,
    });
  };

  const applyPreset = (moves: Exclude<MoveId, 'idle'>[]) => {
    onUpdateSettings({
      calloutFilterEnabled: true,
      calloutAllowedMoves: moves,
    });
  };

  const handleTestCallout = () => {
    audioEngine.unlock();
    const len = Math.min(3, Math.max(2, allowedMoves.length));
    const sample: Exclude<MoveId, 'idle'>[] = [];
    for (let i = 0; i < len; i += 1) {
      sample.push(allowedMoves[Math.floor(Math.random() * allowedMoves.length)]);
    }
    audioEngine.speakCombo(sample, settings.voiceCoachLang);
  };

  const finisherEnabled = settings.championshipFinisherEnabled ?? true;
  const finisherBoost: 15 | 25 | 35 = settings.championshipFinisherBoost ?? 25;
  const surgePreviewBpm = Math.min(
    185,
    Math.round(Math.max(60, Math.min(160, settings.metronomeBpm)) * (1 + finisherBoost / 100))
  );

  const handleTapTempo = () => {
    audioEngine.unlock();
    audioEngine.playMetronomeTick(true);
    setPreviewBeat(0);
    window.setTimeout(() => {
      if (previewTimerRef.current === null) setPreviewBeat(-1);
    }, 180);
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2600);
    recent.push(now);
    if (recent.length > 5) recent.shift();
    tapTimesRef.current = recent;

    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i += 1) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      if (avgMs > 250) {
        const bpm = Math.max(60, Math.min(160, Math.round(60000 / avgMs)));
        onUpdateSettings({ metronomeEnabled: true, metronomeBpm: bpm });
      }
    }
  };

  const handlePreviewMetronome = () => {
    audioEngine.unlock();
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
      setPreviewPlaying(false);
      setPreviewBeat(-1);
      return;
    }

    setPreviewPlaying(true);
    let beat = 0;
    const maxBeats = beatsPerBar * 2;
    const intervalMs = Math.max(
      340,
      Math.round(60000 / Math.max(60, Math.min(160, settings.metronomeBpm)))
    );

    audioEngine.playMetronomeTick(true);
    setPreviewBeat(0);
    beat += 1;

    previewTimerRef.current = window.setInterval(() => {
      if (beat >= maxBeats) {
        if (previewTimerRef.current !== null) {
          window.clearInterval(previewTimerRef.current);
          previewTimerRef.current = null;
        }
        setPreviewPlaying(false);
        setPreviewBeat(-1);
        return;
      }
      const beatIdx = beat % beatsPerBar;
      audioEngine.playMetronomeTick(beatIdx === 0);
      setPreviewBeat(beatIdx);
      beat += 1;
    }, intervalMs);
  };

  return (
    <div className="py-3 border-b border-[#E5E7EB] bg-[#F8FAFC] -mx-3 md:-mx-4 px-3 md:px-4 space-y-3">
      {/* Segmented Sub-Tab Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('callouts')}
            className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'callouts'
                ? 'bg-[#0B0D11] text-white'
                : 'text-[#64748B] hover:text-[#0B0D11]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isAr ? 'مُخصِّص النداء الصوتي' : 'Custom Callouts'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('metronome')}
            className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'metronome'
                ? 'bg-[#0B0D11] text-white'
                : 'text-[#64748B] hover:text-[#0B0D11]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span>{isAr ? 'بندول الإيقاع BPM' : 'Metronome BPM'}</span>
          </button>
        </div>

        <div className="text-[11px] font-mono-tabular font-semibold text-[#64748B]">
          {tab === 'callouts'
            ? settings.calloutFilterEnabled
              ? isAr
                ? `مفعّل · ${allowedMoves.length} حركات مختارة`
                : `Active · ${allowedMoves.length} selected`
              : isAr
              ? 'الوضع التلقائي (كل اللكمات)'
              : 'Auto mode (all moves)'
            : settings.metronomeEnabled
            ? `${settings.metronomeBpm} BPM · ${beatsPerBar}/4`
            : isAr
            ? 'الميترونوم متوقف'
            : 'Metronome off'}
        </div>
      </div>

      {/* TAB 1: Custom Callout Filter */}
      {tab === 'callouts' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ calloutFilterEnabled: !settings.calloutFilterEnabled })
                }
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  settings.calloutFilterEnabled
                    ? 'bg-[#EF1F1F] text-white'
                    : 'bg-white border border-[#CBD5E1] text-[#0B0D11] hover:bg-[#F1F5F9]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {settings.calloutFilterEnabled
                    ? isAr
                      ? 'تصفية النداء: مفعّلة'
                      : 'Callout Filter: ON'
                    : isAr
                    ? 'تفعيل تصفية النداء'
                    : 'Enable Callout Filter'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => applyPreset(['jab', 'cross', 'slip_left', 'slip_right'])}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#334155] cursor-pointer"
              >
                {isAr ? 'أساسيات 1-2 + تفادي' : '1-2 + Slips'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset([
                    'jab',
                    'cross',
                    'lead_hook',
                    'rear_hook',
                    'lead_uppercut',
                    'rear_uppercut',
                  ])
                }
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#334155] cursor-pointer"
              >
                {isAr ? 'لكمات الرأس 1-6' : 'Head 1-6'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(['jab', 'cross', 'body_left', 'body_right', 'lead_hook'])
                }
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#334155] cursor-pointer"
              >
                {isAr ? 'جسم + رأس' : 'Body & Head'}
              </button>
              <button
                type="button"
                onClick={() => applyPreset(ALL_CALLOUT_MOVES)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#64748B] cursor-pointer"
              >
                {isAr ? 'الكل' : 'All'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleTestCallout}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#EF1F1F]" />
              <span>{isAr ? 'تجربة النداء' : 'Test Callout'}</span>
            </button>
          </div>

          {/* Selectable Punch & Defense Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-1.5">
            {ALL_CALLOUT_MOVES.map((mvId) => {
              const mv = BOXING_MOVES[mvId];
              const selected = allowedMoves.includes(mvId);
              return (
                <button
                  key={mvId}
                  type="button"
                  onClick={() => toggleMove(mvId)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                    selected
                      ? settings.calloutFilterEnabled
                        ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : 'bg-white border-[#E2E8F0] text-[#64748B] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="truncate">{isAr ? mv.nameAr : mv.nameEn}</span>
                  <span
                    className={`font-display text-xs font-bold shrink-0 ${
                      selected && settings.calloutFilterEnabled
                        ? 'text-[#EF1F1F]'
                        : 'text-[#94A3B8]'
                    }`}
                  >
                    {mv.code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Pro Metronome BPM & Tap Tempo */}
      {tab === 'metronome' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
                }
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  settings.metronomeEnabled
                    ? 'bg-[#EF1F1F] text-white'
                    : 'bg-white border border-[#CBD5E1] text-[#0B0D11] hover:bg-[#F1F5F9]'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>
                  {settings.metronomeEnabled
                    ? isAr
                      ? 'الميترونوم: يعمل في الجولات'
                      : 'Metronome: ON'
                    : isAr
                    ? 'تشغيل الميترونوم'
                    : 'Enable Metronome'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleTapTempo}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] active:scale-[0.97] text-xs font-bold text-white transition-transform cursor-pointer whitespace-nowrap"
              >
                <Hand className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>{isAr ? 'انقر لضبط الإيقاع (Tap)' : 'Tap Tempo'}</span>
              </button>

              <button
                type="button"
                onClick={handlePreviewMetronome}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  previewPlaying
                    ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309]'
                    : 'bg-white hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0B0D11]'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {previewPlaying
                    ? isAr
                      ? 'إيقاف المعاينة'
                      : 'Stop Preview'
                    : isAr
                    ? 'اختبار النبض'
                    : 'Preview Beat'}
                </span>
              </button>
            </div>

            {/* Time Signature / Accent Cycle */}
            <div className="flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-xl p-0.5">
              <span className="px-2 text-[11px] font-semibold text-[#64748B]">
                {isAr ? 'النبضة القوية' : 'Accent'}
              </span>
              {([2, 3, 4] as const).map((beats) => (
                <button
                  key={beats}
                  type="button"
                  onClick={() => onUpdateSettings({ metronomeBeatsPerBar: beats })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                    beatsPerBar === beats
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {beats}/4
                </button>
              ))}
            </div>
          </div>

          {/* BPM Slider + Quick Boxing Presets */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 flex-1 min-w-[220px]">
              <span className="text-xs font-bold text-[#64748B]">BPM</span>
              <input
                type="range"
                min={60}
                max={160}
                step={2}
                value={settings.metronomeBpm}
                onChange={(e) =>
                  onUpdateSettings({
                    metronomeEnabled: true,
                    metronomeBpm: Number(e.target.value),
                  })
                }
                className="flex-1 accent-[#EF1F1F] cursor-pointer"
              />
              <span className="font-mono-tabular text-sm font-extrabold text-[#0B0D11] w-12 text-end">
                {settings.metronomeBpm}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {BPM_PRESETS.map((p) => {
                const active = settings.metronomeBpm === p.bpm;
                return (
                  <button
                    key={p.bpm}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ metronomeEnabled: true, metronomeBpm: p.bpm })
                    }
                    className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0B0D11] border-[#0B0D11] text-white'
                        : 'bg-white hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#334155]'
                    }`}
                  >
                    <span className="font-mono-tabular">{p.bpm}</span> · {isAr ? p.ar : p.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Visual Beat Step Indicator + Championship Final-30s Speed Finisher */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E2E8F0]">
            {/* Championship Final-30s Speed Finisher Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !finisherEnabled;
                  onUpdateSettings({ championshipFinisherEnabled: next });
                  if (next) {
                    audioEngine.unlock();
                    audioEngine.playFinisherSurgeCue();
                  }
                }}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  finisherEnabled
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    : 'bg-white border-[#CBD5E1] text-[#64748B] hover:text-[#0B0D11]'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${finisherEnabled ? 'text-[#EF1F1F]' : 'text-[#94A3B8]'}`} />
                <span>
                  {finisherEnabled
                    ? isAr
                      ? 'انفجار آخر 30 ثانية: مفعّل'
                      : 'Final 30s Finisher: ON'
                    : isAr
                    ? 'انفجار آخر 30 ثانية: متوقف'
                    : 'Final 30s Finisher: OFF'}
                </span>
              </button>

              {finisherEnabled && (
                <div className="flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-xl p-0.5">
                  <span className="px-2 text-[11px] font-semibold text-[#64748B]">
                    {isAr ? 'الاندفاع' : 'Surge'}
                  </span>
                  {([15, 25, 35] as const).map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onUpdateSettings({ championshipFinisherBoost: pct })}
                      className={`px-2 py-1 rounded-lg text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                        finisherBoost === pct
                          ? 'bg-[#EF1F1F] text-white'
                          : 'text-[#475569] hover:text-[#0B0D11]'
                      }`}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Visual Beat Steps + Surge Preview Readout */}
            <div className="flex items-center gap-3">
              {finisherEnabled && (
                <span className="text-[11px] font-mono-tabular font-bold text-[#B45309]">
                  {isAr
                    ? `آخر 30ث: ${settings.metronomeBpm} → ${surgePreviewBpm} BPM`
                    : `Last 30s: ${settings.metronomeBpm} → ${surgePreviewBpm} BPM`}
                </span>
              )}
              <div
                className="flex items-center gap-1"
                aria-label={isAr ? 'مؤشر نبضات الإيقاع' : 'Beat step indicator'}
              >
                {Array.from({ length: beatsPerBar }).map((_, idx) => {
                  const isLit = previewBeat === idx;
                  const isAccent = idx === 0;
                  return (
                    <span
                      key={idx}
                      className={`w-6 h-5 rounded-md border text-[10px] font-mono-tabular font-extrabold inline-flex items-center justify-center transition-colors ${
                        isLit
                          ? isAccent
                            ? 'bg-[#EF1F1F] border-[#EF1F1F] text-white'
                            : 'bg-[#0B0D11] border-[#0B0D11] text-white'
                          : isAccent
                          ? 'bg-white border-[#FECACA] text-[#B91C1C]'
                          : 'bg-white border-[#CBD5E1] text-[#64748B]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
