import { useEffect, useRef, useState } from 'react';
import { Download, Film, Play, Pause, Trash2, X } from 'lucide-react';
import type { Lang } from '../types/boxing';

interface ReplayModalProps {
  open: boolean;
  lang: Lang;
  replayUrl: string | null;
  onClose: () => void;
  onDelete: () => void;
}

export function ReplayModal({ open, lang, replayUrl, onClose, onDelete }: ReplayModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [rate, setRate] = useState<number>(0.5);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !open) return;
    v.playbackRate = rate;
  }, [rate, open, replayUrl]);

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

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0D1118] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#121722]">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Film className="w-4 h-4 text-[#38BDF8]" />
            <span>
              {lang === 'ar'
                ? 'مراجعة الأداء بالحركة البطيئة (Slow-Mo Skeleton Replay)'
                : 'Slow-Mo Form Replay (Skeleton Overlay)'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10">
            <video
              ref={videoRef}
              src={replayUrl}
              autoPlay
              loop
              playsInline
              controls
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              className="w-full h-full object-contain"
            />
            <span className="absolute top-2.5 start-2.5 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-xs font-mono-tabular font-bold text-[#F59E0B]">
              {rate}x
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : lang === 'ar' ? 'تشغيل' : 'Play'}</span>
              </button>

              {[0.25, 0.5, 0.75, 1.0].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setRate(sp)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                    rate === sp
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-white'
                      : 'bg-[#161B26] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={replayUrl}
                download={`ringpulse-replay-${Date.now()}.webm`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161B26] hover:bg-[#1E2534] border border-white/12 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{lang === 'ar' ? 'حفظ الفيديو' : 'Save Clip'}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onDelete();
                  onClose();
                }}
                className="p-1.5 rounded-lg bg-[#7F1D1D]/50 hover:bg-[#7F1D1D] text-[#FCA5A5] cursor-pointer"
                title={lang === 'ar' ? 'حذف التسجيل' : 'Delete Clip'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
