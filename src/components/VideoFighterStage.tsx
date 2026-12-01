import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang, MoveId, MoveVideoClipInfo } from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';

interface VideoFighterStageProps {
  clips: Partial<Record<MoveId, MoveVideoClipInfo>>;
  activeMove: MoveId;
  moveNonce: number;
  targetDurationMs: number;
  tempoSpeed: number;
  syncOffsetMs?: number;
  mirrorView: boolean;
  lang: Lang;
  packName: string;
  hideOverlayBadge?: boolean;
}

function getEffectiveClipWindow(
  rawDurationSec: number,
  clip?: MoveVideoClipInfo
): { startSec: number; endSec: number; effectiveDurationSec: number; isTrimmed: boolean } {
  const safeRaw = Number.isFinite(rawDurationSec) && rawDurationSec > 0.05 ? rawDurationSec : 0;
  const startSec = Math.max(0, clip?.trimStartSec ?? 0);
  const rawEnd =
    clip?.trimEndSec !== undefined && clip.trimEndSec > startSec + 0.06
      ? safeRaw > 0
        ? Math.min(safeRaw, clip.trimEndSec)
        : clip.trimEndSec
      : safeRaw;
  const endSec = rawEnd > startSec + 0.05 ? rawEnd : safeRaw;
  const effectiveDurationSec =
    endSec > startSec + 0.05 ? endSec - startSec : safeRaw;
  const isTrimmed =
    startSec > 0.02 || (safeRaw > 0 && clip?.trimEndSec !== undefined && clip.trimEndSec < safeRaw - 0.04);
  return { startSec, endSec, effectiveDurationSec, isTrimmed };
}

/**
 * Safely applies an uncapped auto-synced playbackRate (up to HTML5 16x max)
 * so any uploaded clip (even trimmed or 2s-5s clips) always completes cleanly inside the spoken callout window.
 */
function applySyncedPlaybackRate(
  vid: HTMLVideoElement,
  effectiveDurationSec: number,
  targetDurationMs: number,
  fallbackTempo: number
): number {
  const targetSec = Math.max(0.15, (targetDurationMs / 1000) * 0.92);
  const rawRate =
    Number.isFinite(effectiveDurationSec) && effectiveDurationSec > 0.05
      ? effectiveDurationSec / targetSec
      : Math.max(0.5, fallbackTempo);

  const desiredRate = Math.min(16, Math.max(0.4, rawRate));

  const tryRates = [
    desiredRate,
    Math.min(desiredRate, 12),
    Math.min(desiredRate, 8),
    Math.min(desiredRate, 4),
    2,
  ];
  for (const r of tryRates) {
    try {
      vid.preservesPitch = false;
      vid.playbackRate = r;
      return r;
    } catch {
      // Browser/WebView rejected higher rate — fall back to next highest supported rate
    }
  }
  return 1;
}

export function VideoFighterStage({
  clips,
  activeMove,
  moveNonce,
  targetDurationMs,
  tempoSpeed,
  syncOffsetMs = 0,
  mirrorView,
  lang,
  packName,
  hideOverlayBadge = false,
}: VideoFighterStageProps) {
  const idleVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRefsMap = useRef<Partial<Record<MoveId, HTMLVideoElement | null>>>({});
  const durationsRef = useRef<Partial<Record<MoveId, number>>>({});
  const prevActiveMoveRef = useRef<MoveId | null>(null);

  const [playingActionMove, setPlayingActionMove] = useState<MoveId | null>(null);
  const [missingClipMove, setMissingClipMove] = useState<Exclude<MoveId, 'idle'> | null>(null);
  const [livePlaybackRate, setLivePlaybackRate] = useState<number>(() => Math.max(0.5, tempoSpeed));
  const [activeClipTrimmed, setActiveClipTrimmed] = useState(false);

  const idleClip = clips.idle;
  const actionClip =
    playingActionMove && playingActionMove !== 'idle' ? clips[playingActionMove] : undefined;

  // All non-idle video clips pre-mounted in DOM for 0ms instant switching (no src reload lag!)
  const preloadedVideoEntries = useMemo(
    () =>
      (Object.entries(clips) as [MoveId, MoveVideoClipInfo | undefined][]).filter(
        (entry): entry is [Exclude<MoveId, 'idle'>, MoveVideoClipInfo] =>
          entry[0] !== 'idle' && Boolean(entry[1]) && !entry[1]!.isAnimatedImage
      ),
    [clips]
  );

  // Reset cached durations when switching packs/URLs
  useEffect(() => {
    durationsRef.current = {};
  }, [clips]);

  // Keep idle stance video smoothly synced to training tempo & optional trim loop
  useEffect(() => {
    const idleVid = idleVideoRef.current;
    if (!idleVid || !idleClip || idleClip.isAnimatedImage) return;
    try {
      idleVid.playbackRate = Math.min(2.0, Math.max(0.75, tempoSpeed));
    } catch {
      // ignore
    }
    idleVid.play().catch(() => {});
  }, [idleClip, tempoSpeed]);

  // Helper to start/sync a specific video clip immediately with trim bounds
  const playSyncedMoveVideo = useCallback(
    (move: Exclude<MoveId, 'idle'>, restartToTrimStart: boolean) => {
      const vid = videoRefsMap.current[move];
      const clip = clips[move];
      if (!vid || !clip) return;

      const rawDur =
        Number.isFinite(vid.duration) && vid.duration > 0.05
          ? vid.duration
          : durationsRef.current[move] ?? 0;

      const { startSec, effectiveDurationSec, isTrimmed } = getEffectiveClipWindow(rawDur, clip);
      const applied = applySyncedPlaybackRate(vid, effectiveDurationSec, targetDurationMs, tempoSpeed);
      setLivePlaybackRate(applied);
      setActiveClipTrimmed(isTrimmed);

      if (restartToTrimStart) {
        try {
          vid.currentTime = startSec;
        } catch {
          // ignore if metadata not yet loaded
        }
      }
      vid.play().catch(() => {});
    },
    [clips, targetDurationMs, tempoSpeed]
  );

  // Trigger action clip whenever a new move fires
  useEffect(() => {
    const prevMove = prevActiveMoveRef.current;
    if (prevMove && prevMove !== 'idle' && prevMove !== activeMove) {
      const prevVid = videoRefsMap.current[prevMove];
      if (prevVid && !prevVid.paused) {
        prevVid.pause();
      }
    }
    prevActiveMoveRef.current = activeMove;

    if (activeMove === 'idle') {
      setPlayingActionMove(null);
      setMissingClipMove(null);
      setActiveClipTrimmed(false);
      return;
    }

    const targetClip = clips[activeMove];
    if (targetClip) {
      setMissingClipMove(null);
      setPlayingActionMove(activeMove);

      if (targetClip.isAnimatedImage) {
        const gifDurationMs = Math.max(220, Math.round(targetDurationMs * 0.93));
        const t = window.setTimeout(() => setPlayingActionMove(null), gifDurationMs);
        return () => window.clearTimeout(t);
      }

      playSyncedMoveVideo(activeMove, true);
    } else {
      setPlayingActionMove(null);
      setMissingClipMove(activeMove);
      const t = window.setTimeout(() => setMissingClipMove(null), 850);
      return () => window.clearTimeout(t);
    }
  }, [activeMove, moveNonce, clips, targetDurationMs, playSyncedMoveVideo]);

  // Monitor trimEndSec tightly via requestAnimationFrame while a trimmed action video is playing
  useEffect(() => {
    if (!playingActionMove || playingActionMove === 'idle') return;
    const clip = clips[playingActionMove];
    if (!clip || clip.isAnimatedImage) return;
    if (clip.trimEndSec === undefined) return;

    let rafId = 0;
    const checkBounds = () => {
      const vid = videoRefsMap.current[playingActionMove];
      if (!vid || vid.paused) return;
      const rawDur =
        Number.isFinite(vid.duration) && vid.duration > 0.05
          ? vid.duration
          : durationsRef.current[playingActionMove] ?? 0;
      const { endSec } = getEffectiveClipWindow(rawDur, clip);
      if (endSec > 0 && vid.currentTime >= endSec - 0.015) {
        vid.pause();
        setPlayingActionMove((curr) => (curr === playingActionMove ? null : curr));
        return;
      }
      rafId = window.requestAnimationFrame(checkBounds);
    };
    rafId = window.requestAnimationFrame(checkBounds);
    return () => window.cancelAnimationFrame(rafId);
  }, [playingActionMove, moveNonce, clips]);

  // If user adjusts tempo slider mid-clip, immediately re-sync active video speed
  useEffect(() => {
    if (!playingActionMove || playingActionMove === 'idle') return;
    const clip = clips[playingActionMove];
    if (!clip || clip.isAnimatedImage) return;
    playSyncedMoveVideo(playingActionMove, false);
  }, [tempoSpeed, targetDurationMs, playingActionMove, clips, playSyncedMoveVideo]);

  const hasAnyClip = Object.keys(clips).length > 0;

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-black/50">
      {/* Looping Idle Stance Video / GIF Layer */}
      {idleClip ? (
        idleClip.isAnimatedImage ? (
          <img
            src={idleClip.url}
            alt="Idle Stance"
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-75 ${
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
            preload="auto"
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-75 ${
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

      {/* Pre-mounted Zero-Latency Video Pool (trim-aware + auto-synced playbackRate to speech!) */}
      {preloadedVideoEntries.map(([moveId, clip]) => {
        const isVisible = playingActionMove === moveId;
        return (
          <video
            key={`${moveId}-${clip.url}`}
            ref={(el) => {
              videoRefsMap.current[moveId] = el;
            }}
            src={clip.url}
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              const vid = e.currentTarget;
              if (Number.isFinite(vid.duration) && vid.duration > 0.05) {
                durationsRef.current[moveId] = vid.duration;
                if (playingActionMove === moveId) {
                  const { startSec, effectiveDurationSec, isTrimmed } = getEffectiveClipWindow(
                    vid.duration,
                    clip
                  );
                  const applied = applySyncedPlaybackRate(
                    vid,
                    effectiveDurationSec,
                    targetDurationMs,
                    tempoSpeed
                  );
                  setLivePlaybackRate(applied);
                  setActiveClipTrimmed(isTrimmed);
                  if (startSec > 0 && vid.currentTime < startSec) {
                    try {
                      vid.currentTime = startSec;
                    } catch {
                      // ignore
                    }
                  }
                }
              }
            }}
            onEnded={() => {
              setPlayingActionMove((curr) => (curr === moveId ? null : curr));
            }}
            className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
              mirrorView ? 'scale-x-[-1]' : ''
            } ${isVisible ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
          />
        );
      })}

      {/* Animated Image (GIF / WebP) Active Layer */}
      {actionClip && actionClip.isAnimatedImage && (
        <img
          key={`${playingActionMove}-${moveNonce}`}
          src={actionClip.url}
          alt={actionClip.fileName}
          className={`absolute inset-0 w-full h-full object-contain z-10 ${
            mirrorView ? 'scale-x-[-1]' : ''
          }`}
        />
      )}

      {/* Subtle callout if a specific move slot doesn't have a clip uploaded yet */}
      {missingClipMove && !hideOverlayBadge && (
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

      {/* Auto-Synced Speed & Trim Indicator (hidden during active full-screen round) */}
      {!hideOverlayBadge && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-2.5 py-1 rounded-md bg-black/75 border border-white/10 text-[11px] text-[#CBD5E1] font-mono-tabular whitespace-nowrap">
          {packName} · {livePlaybackRate.toFixed(2)}x
          {activeClipTrimmed && (
            <span className="text-[#38BDF8]"> · {lang === 'ar' ? 'مقصوص' : 'Trim'}</span>
          )}
          {syncOffsetMs !== 0 && (
            <span className="text-[#F59E0B]">
              {' '}
              · {syncOffsetMs > 0 ? `+${syncOffsetMs}` : syncOffsetMs}ms
            </span>
          )}
          {' · '}
          <span className="text-[#10B981]">
            {lang === 'ar' ? 'تزامن تلقائي' : 'Auto-Sync'}
          </span>
        </div>
      )}
    </div>
  );
}
