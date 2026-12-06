import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Crosshair, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import type { CameraTrackerState, Lang, VoiceCoachLang } from '../types/boxing';
import type { PoseModelTier } from '../engine/punchMotionModel';
import { audioEngine } from '../utils/audioEngine';

interface CameraCalibrationModalProps {
  open: boolean;
  lang: Lang;
  voiceCoachEnabled: boolean;
  voiceCoachLang: VoiceCoachLang;
  cameraState: CameraTrackerState;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onStartCamera: () => void;
  onQuickHeadCalibrate: () => void;
  onSetPoseModelTier: (tier: PoseModelTier) => void;
  onStartPersonalCalibration: () => void;
  onCancelPersonalCalibration: () => void;
  onFinishCalibrationReview: () => void;
  onClearPersonalModel: () => void;
  onClose: () => void;
}

export const CameraCalibrationModal: React.FC<CameraCalibrationModalProps> = ({
  open,
  lang,
  voiceCoachEnabled,
  voiceCoachLang,
  cameraState,
  videoRef,
  overlayCanvasRef,
  onStartCamera,
  onQuickHeadCalibrate,
  onSetPoseModelTier,
  onStartPersonalCalibration,
  onCancelPersonalCalibration,
  onFinishCalibrationReview,
  onClearPersonalModel,
  onClose,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevStepRef = useRef(cameraState.calibrationStep);
  const prevTestImpulseRef = useRef(cameraState.lastImpulseTime);
  const [testFlash, setTestFlash] = useState<{ label: string; ts: number } | null>(null);

  // Mirror the live camera video + MediaPipe skeleton onto the large modal preview canvas
  useEffect(() => {
    if (!open || !cameraState.active) return;
    let rafId = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const canvas = previewCanvasRef.current;
      const vid = videoRef.current;
      if (!canvas || !vid || vid.readyState < 2) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(vid, -canvas.width, 0, canvas.width, canvas.height);
      ctx.restore();

      const ov = overlayCanvasRef.current;
      if (ov) {
        ctx.drawImage(ov, 0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [open, cameraState.active, videoRef, overlayCanvasRef]);

  // Spoken / chime transitions between the 3 guided recording steps
  useEffect(() => {
    if (!open) {
      prevStepRef.current = 'idle';
      return;
    }
    const step = cameraState.calibrationStep;
    if (step === prevStepRef.current) return;
    prevStepRef.current = step;

    audioEngine.unlock();
    if (step === 'guard') {
      audioEngine.playSuccessChime();
      if (voiceCoachEnabled) {
        audioEngine.speak(
          'ارفع يديك لحماية وجهك وحرك رأسك بدون لكم',
          'High guard up! Move your head without punching',
          voiceCoachLang,
          true
        );
      }
    } else if (step === 'left_punch') {
      audioEngine.playSuccessChime();
      if (voiceCoachEnabled) {
        audioEngine.speak(
          'الآن سدد لكمات بيدك اليسار',
          'Now throw left hand punches',
          voiceCoachLang,
          true
        );
      }
    } else if (step === 'right_punch') {
      audioEngine.playSuccessChime();
      if (voiceCoachEnabled) {
        audioEngine.speak(
          'الآن سدد لكمات بيدك اليمين',
          'Now throw right hand punches',
          voiceCoachLang,
          true
        );
      }
    } else if (step === 'review') {
      audioEngine.playSuccessChime();
      if (voiceCoachEnabled) {
        audioEngine.speak(
          'اكتملت المعايرة! جرب الآن الدفاع واللكم',
          'Calibration complete! Test your guard and punches now',
          voiceCoachLang,
          true
        );
      }
    }
  }, [open, cameraState.calibrationStep, voiceCoachEnabled, voiceCoachLang]);

  // Live punch test feedback during review step
  useEffect(() => {
    if (!open || cameraState.calibrationStep !== 'review') return;
    if (
      cameraState.lastImpulseTime > 0 &&
      cameraState.lastImpulseTime !== prevTestImpulseRef.current
    ) {
      prevTestImpulseRef.current = cameraState.lastImpulseTime;
      audioEngine.playSoftPunchImpact(cameraState.lastImpulseSide === 'right');
      const sideLabel =
        cameraState.lastImpulseSide === 'left'
          ? lang === 'ar'
            ? 'لكمة يسار'
            : 'Left Punch'
          : lang === 'ar'
          ? 'لكمة يمين'
          : 'Right Punch';
      const typeLabel =
        cameraState.lastPunchType === 'hook'
          ? lang === 'ar'
            ? 'هوك'
            : 'Hook'
          : cameraState.lastPunchType === 'uppercut'
          ? lang === 'ar'
            ? 'أبركات'
            : 'Uppercut'
          : cameraState.lastImpulseSide === 'left'
          ? 'جاب'
          : 'كروس';
      setTestFlash({ label: `${sideLabel} · ${typeLabel}`, ts: Date.now() });
    }
  }, [
    open,
    cameraState.calibrationStep,
    cameraState.lastImpulseTime,
    cameraState.lastImpulseSide,
    cameraState.lastPunchType,
    lang,
  ]);

  useEffect(() => {
    if (!testFlash) return;
    const t = window.setTimeout(() => setTestFlash(null), 950);
    return () => clearTimeout(t);
  }, [testFlash]);

  if (!open) return null;

  const step = cameraState.calibrationStep;
  const isRecording = step === 'guard' || step === 'left_punch' || step === 'right_punch';
  const isReview = step === 'review';

  const handleClose = () => {
    if (isRecording) onCancelPersonalCalibration();
    else if (isReview) onFinishCalibrationReview();
    onClose();
  };

  const stepHeading =
    step === 'guard'
      ? lang === 'ar'
        ? '1 / 3 · الدفاع المتحرك (4 ثوانٍ)'
        : '1 / 3 · Moving High Guard (4s)'
      : step === 'left_punch'
      ? lang === 'ar'
        ? '2 / 3 · لكمات اليد اليسار (5 ثوانٍ)'
        : '2 / 3 · Left Hand Punches (5s)'
      : step === 'right_punch'
      ? lang === 'ar'
        ? '3 / 3 · لكمات اليد اليمين (5 ثوانٍ)'
        : '3 / 3 · Right Hand Punches (5s)'
      : '';

  const stepBody =
    step === 'guard'
      ? lang === 'ar'
        ? 'ارفع يديك لحماية وجهك (High Guard) وحرّك رأسك يميناً ويساراً وانخفض بدون تسديد أي لكمة.'
        : 'Keep hands glued to your face in High Guard and slip/duck your head without punching.'
      : step === 'left_punch'
      ? lang === 'ar'
        ? 'سدّد 4 إلى 5 لكمات واضحة بيدك اليسار (جاب أو هوك) بوقفتك الطبيعية بينما اليمين تحمي وجهك.'
        : 'Throw 4–5 natural left punches (jab/hook) while keeping your right hand guarding your face.'
      : step === 'right_punch'
      ? lang === 'ar'
        ? 'سدّد 4 إلى 5 لكمات واضحة بيدك اليمين (كروس أو هوك) بوقفتك الطبيعية بينما اليسار تحمي وجهك.'
        : 'Throw 4–5 natural right punches (cross/hook) while keeping your left hand guarding your face.'
      : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-lg bg-white text-[#0B0D11] rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden my-auto">
        {/* Jet-Black Header */}
        <div className="bg-[#0B0D11] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight truncate">
              {lang === 'ar' ? 'معايرة ذكاء الكاميرا الشخصي' : 'Personal Camera AI Calibration'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {cameraState.personalModelActive
                ? lang === 'ar'
                  ? `ملف حركتك الشخصي مفعّل · وضوح الفصل ${cameraState.personalModelSeparation}%`
                  : `Personal AI Profile Active · ${cameraState.personalModelSeparation}% separation`
                : lang === 'ar'
                ? 'علّم الكاميرا الفرق بين دفاعك ولكماتك خلال 15 ثانية'
                : 'Teach the camera your guard vs punches in 15 seconds'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Live Camera Stage */}
          <div className="relative w-full aspect-[4/3] bg-[#0B0D11] rounded-xl overflow-hidden border border-[#E2E8F0]">
            {cameraState.active ? (
              <>
                <canvas
                  ref={previewCanvasRef}
                  width={480}
                  height={360}
                  className="w-full h-full object-cover"
                />
                {cameraState.loadingPose && (
                  <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-white text-sm font-semibold px-4 text-center">
                    {lang === 'ar'
                      ? `جاري تحميل محرك الرؤية (${
                          cameraState.poseModelTier === 'movenet'
                            ? 'MoveNet فائق السرعة'
                            : cameraState.poseModelTier === 'full'
                            ? 'MediaPipe Full عالي الدقة'
                            : 'MediaPipe Lite السريع'
                        })...`
                      : `Loading Vision Engine (${
                          cameraState.poseModelTier === 'movenet'
                            ? 'MoveNet Lightning'
                            : cameraState.poseModelTier === 'full'
                            ? 'MediaPipe Full'
                            : 'MediaPipe Lite'
                        })...`}
                  </div>
                )}
                {isRecording && (
                  <div className="absolute inset-x-0 bottom-0 bg-black/80 px-4 py-3 text-white">
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span>{stepHeading}</span>
                      <span className="tabular-nums">
                        {Math.round(cameraState.calibrationProgress * 100)}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-transform duration-100 origin-left ${
                          step === 'guard' ? 'bg-[#38BDF8]' : 'bg-[#10B981]'
                        }`}
                        style={{
                          width: `${Math.max(4, Math.round(cameraState.calibrationProgress * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                {isReview && (
                  <div className="absolute inset-x-3 bottom-3 bg-black/85 text-white rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                    {testFlash ? (
                      <span className="text-[#34D399]">{testFlash.label}</span>
                    ) : (
                      <span className="text-[#CBD5E1]">
                        {lang === 'ar'
                          ? 'جرّب الآن: حرّك رأسك في High Guard ثم سدد لكمة للاختبار'
                          : 'Test now: slip in High Guard, then throw a punch'}
                      </span>
                    )}
                    <span className="text-[#94A3B8] tabular-nums shrink-0 ms-2">
                      {cameraState.headZone === 'center'
                        ? lang === 'ar'
                          ? 'منتصف'
                          : 'Center'
                        : cameraState.headZone}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
                <Camera className="w-8 h-8 text-[#94A3B8]" />
                <p className="text-sm font-medium text-[#CBD5E1]">
                  {lang === 'ar'
                    ? 'شغّل الكاميرا أولاً لتتمكن من معايرة حركتك الشخصية'
                    : 'Enable the camera first to run personal motion calibration'}
                </p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold cursor-pointer"
                >
                  {lang === 'ar' ? 'تشغيل الكاميرا الآن' : 'Start Camera'}
                </button>
              </div>
            )}
          </div>

          {/* 3-Tier Off-Main-Thread Vision Engine Switcher */}
          {!isRecording && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0B0D11]">
                  {lang === 'ar' ? 'محرك الرؤية (Worker + فلتر 1€)' : 'Vision Engine (Worker + 1€)'}
                </span>
                <span className="text-[#64748B] truncate">
                  {cameraState.poseModelTier === 'movenet'
                    ? lang === 'ar'
                      ? 'أسرع استجابة 50+ FPS (موصى به)'
                      : 'Ultra-fast 50+ FPS (Recommended)'
                    : cameraState.poseModelTier === 'lite'
                    ? lang === 'ar'
                      ? 'توازن ممتاز مع عمق ثلاثي الأبعاد'
                      : 'Balanced speed + 3D depth'
                    : lang === 'ar'
                    ? 'أعلى دقة للأجهزة القوية'
                    : 'Highest detail for flagship devices'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-xl">
                <button
                  type="button"
                  onClick={() => onSetPoseModelTier('movenet')}
                  className={`min-h-[40px] px-2 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraState.poseModelTier === 'movenet'
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'MoveNet الأسرع' : 'MoveNet Fast'}
                </button>
                <button
                  type="button"
                  onClick={() => onSetPoseModelTier('lite')}
                  className={`min-h-[40px] px-2 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraState.poseModelTier === 'lite'
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'MP Lite متوازن' : 'MP Lite'}
                </button>
                <button
                  type="button"
                  onClick={() => onSetPoseModelTier('full')}
                  className={`min-h-[40px] px-2 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraState.poseModelTier === 'full'
                      ? 'bg-[#0B0D11] text-white'
                      : 'text-[#475569] hover:text-[#0B0D11]'
                  }`}
                >
                  {lang === 'ar' ? 'MP Full دقيق' : 'MP Full'}
                </button>
              </div>
            </div>
          )}

          {/* Contextual Body Area */}
          {isRecording ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-sm font-bold text-[#0B0D11]">{stepHeading}</div>
                <p className="text-xs sm:text-sm text-[#334155] mt-1 leading-relaxed">{stepBody}</p>
              </div>
              <button
                type="button"
                onClick={onCancelPersonalCalibration}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0B0D11] text-sm font-bold cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء المعايرة' : 'Cancel Calibration'}
              </button>
            </div>
          ) : isReview ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#166534]">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    {cameraState.personalModelActive
                      ? lang === 'ar'
                        ? 'تم حفظ بصمتك الحركية بنجاح!'
                        : 'Personal Motion Model Saved!'
                      : lang === 'ar'
                      ? 'لم تُلتقط لكمات كافية — يُنصح بالإعادة'
                      : 'Not enough punches captured — try again'}
                  </span>
                </div>
                {cameraState.personalModelActive && (
                  <p className="text-xs text-[#15803D] tabular-nums">
                    {lang === 'ar'
                      ? `فصل الدفاع عن اللكم: ${cameraState.personalModelSeparation}% · لكمات يسار: ${cameraState.calibrationDetectedLeft} · لكمات يمين: ${cameraState.calibrationDetectedRight}`
                      : `Guard/Punch separation: ${cameraState.personalModelSeparation}% · Left: ${cameraState.calibrationDetectedLeft} · Right: ${cameraState.calibrationDetectedRight}`}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onStartPersonalCalibration}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0B0D11] text-sm font-bold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إعادة التسجيل' : 'Re-record'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFinishCalibrationReview();
                    onClose();
                  }}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] text-white text-sm font-bold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'حفظ والعودة' : 'Done'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#334155] space-y-1.5 leading-relaxed">
                <div className="font-bold text-[#0B0D11] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>
                    {lang === 'ar' ? 'كيف تعمل المعايرة الذكية (15 ثانية):' : 'How 15s Calibration Works:'}
                  </span>
                </div>
                <p>
                  {lang === 'ar'
                    ? '1) 4 ثوانٍ: تحريك الرأس في High Guard بدون لكم ليتعلم النظام حدود دفاعك.'
                    : '1) 4s: Slip/duck in High Guard without punching to learn your defense ceiling.'}
                </p>
                <p>
                  {lang === 'ar'
                    ? '2) 5 ثوانٍ: 4–5 لكمات يسار بطريقتك الطبيعية.'
                    : '2) 5s: 4–5 natural left-hand punches.'}
                </p>
                <p>
                  {lang === 'ar'
                    ? '3) 5 ثوانٍ: 4–5 لكمات يمين بطريقتك الطبيعية (ويُحفظ ملفك تلقائياً في هاتفك).'
                    : '3) 5s: 4–5 natural right-hand punches (saved locally on your device).'}
                </p>
              </div>

              <button
                type="button"
                disabled={!cameraState.active || cameraState.loadingPose}
                onClick={onStartPersonalCalibration}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0B0D11] hover:bg-[#1E293B] disabled:opacity-45 text-white text-sm font-bold cursor-pointer transition-colors"
              >
                {cameraState.personalModelActive
                  ? lang === 'ar'
                    ? 'إعادة معايرة بصمتي الحركية (15 ثانية)'
                    : 'Recalibrate Personal Profile (15s)'
                  : lang === 'ar'
                  ? 'ابدأ المعايرة الذكية (15 ثانية)'
                  : 'Start Smart Calibration (15s)'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!cameraState.active}
                  onClick={() => {
                    onQuickHeadCalibrate();
                    onClose();
                  }}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] disabled:opacity-45 text-xs font-bold text-[#0B0D11] cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{lang === 'ar' ? 'تصفير مركز الرأس فقط' : 'Quick Head Reset'}</span>
                </button>
                {cameraState.personalModelActive && (
                  <button
                    type="button"
                    onClick={onClearPersonalModel}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-xs font-bold text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'مسح الملف' : 'Clear Profile'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
