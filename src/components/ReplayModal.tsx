import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  FlipHorizontal2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../types/boxing';

interface ReplayModalProps {
  open: boolean;
  lang: Lang;
  replayUrl: string | null;
  onClose: () => void;
  onDelete?: () => void;
  titleOverride?: { ar: string; en: string };
}

interface FormCheckItem {
  id: string;
  ar: string;
  en: string;
}

const SELF_REVIEW_CHECKS: FormCheckItem[] = [
  {
    id: 'guard',
    ar: 'اليد الحامية ثابتة عند الوجنة والذقن مخفي',
    en: 'Non-punching hand stays glued to cheek, chin tucked',
  },
  {
    id: 'rotation',
    ar: 'دوران الورك والكتف الكامل مع كل لكمة مستقيمة أو هوك',
    en: 'Full hip & shoulder torque behind straights and hooks',
  },
  {
    id: 'retraction',
    ar: 'عودة اللكمة بنفس المسار السريع دون هبوط المرفق',
    en: 'Crisp punch retraction along the same line without dropping elbow',
  },
  {
    id: 'headmove',
    ar: 'خروج الرأس عن خط المنتصف بعد نهاية الكومبو',
    en: 'Head moves off the centerline immediately after combos',
  },
];

function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.0';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function ReplayModal({
  open,
  lang,
  replayUrl,
  onClose,
  onDelete,
  titleOverride,
}: ReplayModalProps) {
  const isAr = lang === 'ar';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [rate, setRate] = useState<number>(0.5);
  const [playing, setPlaying] = useState(true);
  const [mirrored, setMirrored] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !open) return;
    v.playbackRate = rate;
  }, [rate, open, replayUrl]);

  useEffect(() => {
    if (!open) return;
    setLoopA(null);
    setLoopB(null);
    setCurrentTime(0);
    setCheckedIds([]);
  }, [open, replayUrl]);

  if (!open || !replayUrl) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const stepFrame = (deltaSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    setPlaying(false);
    const maxDur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 999;
    const next = Math.max(0, Math.min(maxDur, v.currentTime + deltaSec));
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    setCurrentTime(t);
    if (loopA !== null && loopB !== null && loopB > loopA + 0.15 && t >= loopB) {
      v.currentTime = loopA;
    }
  };

  const handleSeek = (nextSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  const handleToggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 1;
  const loopActive = loopA !== null && loopB !== null && loopB > loopA + 0.15;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#0B0D11] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.08] bg-[#121722]">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Film className="w-4 h-4 text-[#EF1F1F]" />
            <span>
              {titleOverride
                ? isAr
                  ? titleOverride.ar
                  : titleOverride.en
                : isAr
                ? 'استوديو المراجعة البطيئة (0.25x / 0.5x)'
                : 'Slow-Mo Self-Review Studio (0.25x / 0.5x)'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Video Stage */}
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10">
            <video
              ref={videoRef}
              src={replayUrl}
              autoPlay
              loop
              playsInline
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                v.playbackRate = rate;
                setDuration(Number.isFinite(v.duration) ? v.duration : 0);
              }}
              onTimeUpdate={handleTimeUpdate}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              className={`w-full h-full object-contain transition-transform ${
                mirrored ? '-scale-x-100' : ''
              }`}
            />
            <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-black/80 border border-white/15 text-xs font-mono-tabular font-bold text-[#F59E0B]">
                {rate}x
              </span>
              {loopActive && (
                <span className="px-2 py-0.5 rounded bg-[#059669]/90 text-[11px] font-mono-tabular font-bold text-white">
                  A–B
                </span>
              )}
              {mirrored && (
                <span className="px-2 py-0.5 rounded bg-[#0284C7]/90 text-[11px] font-bold text-white">
                  {isAr ? 'معكوس' : 'Mirrored'}
                </span>
              )}
            </div>
            <div className="absolute bottom-2.5 end-2.5 px-2 py-0.5 rounded bg-black/80 border border-white/10 text-[11px] font-mono-tabular text-white/90">
              {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
            </div>
          </div>

          {/* Precision Timeline Scrubber with A-B Loop Highlight */}
          <div className="space-y-1.5">
            <div className="relative h-6 flex items-center">
              {loopActive && (
                <div
                  className="absolute h-2 rounded-full bg-[#10B981]/50 pointer-events-none"
                  style={{
                    left: `${Math.min(100, (loopA / safeDuration) * 100)}%`,
                    width: `${Math.min(100, ((loopB - loopA) / safeDuration) * 100)}%`,
                  }}
                />
              )}
              <input
                type="range"
                min={0}
                max={safeDuration}
                step={0.02}
                value={Math.min(currentTime, safeDuration)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label={isAr ? 'شريط التوقيت' : 'Timeline scrubber'}
                className="w-full accent-[#EF1F1F] cursor-pointer relative z-10"
              />
            </div>

            {/* Playback Speed, Frame-Step & A-B Loop Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF1F1F] hover:bg-[#DC2626] text-xs font-bold text-white cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {playing
                      ? isAr
                        ? 'إيقاف'
                        : 'Pause'
                      : isAr
                      ? 'تشغيل'
                      : 'Play'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => stepFrame(-0.04)}
                  title={isAr ? 'إطار للخلف' : 'Previous Frame'}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? '-إطار' : '-1f'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => stepFrame(0.04)}
                  title={isAr ? 'إطار للأمام' : 'Next Frame'}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? '+إطار' : '+1f'}</span>
                </button>

                {[0.25, 0.5, 0.75, 1.0].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setRate(sp)}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                      rate === sp
                        ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-white'
                        : 'bg-[#161B26] border-white/10 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    mirrored
                      ? 'bg-[#0284C7]/25 border-[#38BDF8] text-white'
                      : 'bg-[#161B26] border-white/10 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'عكس' : 'Mirror'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (loopA === null) {
                      setLoopA(currentTime);
                    } else if (loopB === null && currentTime > loopA + 0.15) {
                      setLoopB(currentTime);
                      handleSeek(loopA);
                    } else {
                      setLoopA(null);
                      setLoopB(null);
                    }
                  }}
                  className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    loopActive
                      ? 'bg-[#059669]/25 border-[#10B981] text-[#6EE7B7]'
                      : loopA !== null
                      ? 'bg-[#D97706]/25 border-[#F59E0B] text-[#FDE68A]'
                      : 'bg-[#161B26] border-white/10 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>
                    {loopA === null
                      ? isAr
                        ? 'تكرار A'
                        : 'Set A'
                      : loopB === null
                      ? isAr
                        ? 'إنهاء B'
                        : 'Set B'
                      : isAr
                      ? 'إلغاء A-B'
                      : 'Clear A-B'}
                  </span>
                </button>

                <a
                  href={replayUrl}
                  download={`ringpulse-slowmo-${Date.now()}.webm`}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-white"
                >
                  <Download className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{isAr ? 'حفظ' : 'Save'}</span>
                </a>

                {onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete();
                      onClose();
                    }}
                    className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg bg-[#7F1D1D]/50 hover:bg-[#7F1D1D] text-[#FCA5A5] cursor-pointer"
                    title={isAr ? 'حذف التسجيل' : 'Delete Clip'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Boxer Technique Self-Review Checklist */}
          <div className="rounded-xl bg-[#121722] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-white">
                {isAr ? 'قائمة الفحص الفني الذاتي (قيّم لقطتك)' : 'Technical Self-Review Checklist'}
              </h3>
              <span className="text-xs font-mono-tabular font-bold text-[#10B981]">
                {checkedIds.length}/{SELF_REVIEW_CHECKS.length}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SELF_REVIEW_CHECKS.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleToggleCheck(item.id)}
                    className={`min-h-[42px] flex items-center gap-2 px-3 py-2 rounded-xl border text-start text-xs font-semibold transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#059669]/20 border-[#10B981] text-white'
                        : 'bg-[#0B0D11] border-white/10 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        checked ? 'text-[#10B981]' : 'text-white/25'
                      }`}
                    />
                    <span className="leading-snug">{isAr ? item.ar : item.en}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
