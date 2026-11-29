import { useEffect, useRef, useState } from 'react';
import type { Lang, MoveId, MoveVideoClipInfo } from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';

interface VideoFighterStageProps {
  clips: Partial<Record<MoveId, MoveVideoClipInfo>>;
  activeMove: MoveId;
  moveNonce: number;
  tempoSpeed: number;
  mirrorView: boolean;
  lang: Lang;
  packName: string;
}

export function VideoFighterStage({
  clips,
  activeMove,
  moveNonce,
  tempoSpeed,
  mirrorView,
  lang,
  packName,
}: VideoFighterStageProps) {
  const idleVideoRef = useRef<HTMLVideoElement | null>(null);
  const actionVideoRef = useRef<HTMLVideoElement | null>(null);

  const [playingActionMove, setPlayingActionMove] = useState<MoveId | null>(null);
  const [missingClipMove, setMissingClipMove] = useState<Exclude<MoveId, 'idle'> | null>(null);

  const idleClip = clips.idle;
  const actionClip = playingActionMove && playingActionMove !== 'idle' ? clips[playingActionMove] : undefined;

  // Keep adaptive playbackRate synced on both video elements
  const adaptiveRate = Math.min(2.2, Math.max(0.45, tempoSpeed));

  useEffect(() => {
    if (idleVideoRef.current) {
      idleVideoRef.current.playbackRate = Math.min(1.5, Math.max(0.75, adaptiveRate));
    }
    if (actionVideoRef.current) {
      actionVideoRef.current.playbackRate = adaptiveRate;
    }
  }, [adaptiveRate]);

  // Trigger action clip whenever a new move fires
  useEffect(() => {
    if (activeMove === 'idle') {
      setPlayingActionMove(null);
      setMissingClipMove(null);
      return;
    }

    const targetClip = clips[activeMove];
    if (targetClip) {
      setMissingClipMove(null);
      setPlayingActionMove(activeMove);

      if (targetClip.isAnimatedImage) {
        // GIF / WebP has no onEnded event — return to IDLE cleanly in sync with training tempo
        const gifDurationMs = Math.max(460, Math.round(780 / adaptiveRate));
        const t = window.setTimeout(() => setPlayingActionMove(null), gifDurationMs);
        return () => window.clearTimeout(t);
      }

      // Force restart from 0 when same video move repeats (e.g., Double Jab 1-1-2)
      const vid = actionVideoRef.current;
      if (vid && vid.src === targetClip.url) {
        vid.currentTime = 0;
        vid.playbackRate = adaptiveRate;
        vid.play().catch(() => {});
      }
    } else {
      setPlayingActionMove(null);
      setMissingClipMove(activeMove);
      const t = window.setTimeout(() => setMissingClipMove(null), 900);
      return () => window.clearTimeout(t);
    }
  }, [activeMove, moveNonce, clips, adaptiveRate]);

  // Play action video once src mounts (video clips only)
  useEffect(() => {
    const vid = actionVideoRef.current;
    if (!vid || !actionClip || actionClip.isAnimatedImage) return;
    vid.currentTime = 0;
    vid.playbackRate = adaptiveRate;
    vid.play().catch(() => {});
  }, [actionClip, moveNonce, adaptiveRate]);

  // Ensure idle video keeps looping smoothly (video clips only)
  useEffect(() => {
    const idleVid = idleVideoRef.current;
    if (!idleVid || !idleClip || idleClip.isAnimatedImage) return;
    idleVid.play().catch(() => {});
  }, [idleClip]);

  const hasAnyClip = Object.keys(clips).length > 0;

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-black/50">
      {/* Looping Idle Stance Video / GIF Layer */}
      {idleClip ? (
        idleClip.isAnimatedImage ? (
          <img
            src={idleClip.url}
            alt="Idle Stance"
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-100 ${
              mirrorView ? 'scale-x-[-1]' : ''
            } ${actionClip ? 'opacity-0' : 'opacity-100'}`}
          />
        ) : (
          <video
            ref={idleVideoRef}
            src={idleClip.url}
            autoPlay
            loop
            muted
            playsInline
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-100 ${
              mirrorView ? 'scale-x-[-1]' : ''
            } ${actionClip ? 'opacity-0' : 'opacity-100'}`}
          />
        )
      ) : (
        <div className="text-center px-6 py-4 rounded-xl bg-[#0C1017]/90 border border-white/10 max-w-sm">
          <div className="text-sm font-bold text-white">{packName}</div>
          <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
            {hasAnyClip
              ? lang === 'ar'
                ? 'أضف فيديو أو GIF للوقفة القتالية (IDLE) من تبويب «الملاكم» ليبقى الملاكم ظاهراً بين اللكمات.'
                : 'Upload an IDLE stance video or GIF in the Fighter Studio so your boxer holds stance between moves.'
              : lang === 'ar'
              ? 'هذه الحزمة فارغة حالياً — افتح تبويب «الملاكم» لرفع فيديوهات أو ملفات GIF لكل حركة ولكمة.'
              : 'This fighter pack has no clips yet — open Fighter Studio to upload videos or GIFs per move.'}
          </p>
        </div>
      )}

      {/* Active Move Video / GIF Layer */}
      {actionClip &&
        (actionClip.isAnimatedImage ? (
          <img
            key={`${playingActionMove}-${moveNonce}`}
            src={actionClip.url}
            alt={actionClip.fileName}
            className={`absolute inset-0 w-full h-full object-contain ${
              mirrorView ? 'scale-x-[-1]' : ''
            }`}
          />
        ) : (
          <video
            ref={actionVideoRef}
            src={actionClip.url}
            autoPlay
            muted
            playsInline
            onEnded={() => setPlayingActionMove(null)}
            className={`absolute inset-0 w-full h-full object-contain ${
              mirrorView ? 'scale-x-[-1]' : ''
            }`}
          />
        ))}

      {/* Subtle callout if a specific move slot doesn't have a clip uploaded yet */}
      {missingClipMove && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#0C1017]/92 border border-[#F59E0B]/40 text-center">
          <div className="text-sm font-bold text-[#F59E0B]">
            {BOXING_MOVES[missingClipMove].code} ·{' '}
            {lang === 'ar'
              ? BOXING_MOVES[missingClipMove].nameAr
              : BOXING_MOVES[missingClipMove].nameEn}
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            {lang === 'ar'
              ? 'لم يُرفع فيديو لهذه الحركة بعد'
              : 'No clip uploaded for this move yet'}
          </div>
        </div>
      )}

      {/* Adaptive speed indicator */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-2.5 py-1 rounded-md bg-black/65 border border-white/10 text-[11px] text-[#CBD5E1] font-mono-tabular">
        {packName} · {adaptiveRate.toFixed(2)}x
      </div>
    </div>
  );
}
