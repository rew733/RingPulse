import { X } from 'lucide-react';
import type { Lang } from '../types/boxing';

interface GuideModalProps {
  lang: Lang;
  open: boolean;
  onClose: () => void;
}

export function GuideModal({ lang, open, onClose }: GuideModalProps) {
  if (!open) return null;

  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'دليل استخدام RingPulse' : 'RingPulse Training Guide'}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#11151E] border border-white/12 rounded-2xl p-5 sm:p-6 text-[#E2E8F0] space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
          <h2 className="text-lg font-bold text-white">
            {isAr ? 'دليل التدريب الاحترافي — RingPulse' : 'RingPulse Pro Training Guide'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#CBD5E1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F59E0B]">
              {isAr ? '01. ترقيم اللكمات العالمي (1 إلى 6)' : '01. Universal Boxing Number System (1–6)'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-xs">
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">1</strong>
                {isAr ? 'جاب مستقيم (أمامية)' : 'Lead Jab'}
              </div>
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">2</strong>
                {isAr ? 'كروس خلفي (قوية)' : 'Rear Cross'}
              </div>
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">3</strong>
                {isAr ? 'هوك أمامي' : 'Lead Hook'}
              </div>
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">4</strong>
                {isAr ? 'هوك خلفي' : 'Rear Hook'}
              </div>
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">5</strong>
                {isAr ? 'أبركت أمامي' : 'Lead Uppercut'}
              </div>
              <div className="bg-[#0B0E13] border border-white/[0.06] rounded-lg px-3 py-2">
                <strong className="text-[#F59E0B] me-1">6</strong>
                {isAr ? 'أبركت خلفي' : 'Rear Uppercut'}
              </div>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F59E0B]">
              {isAr ? '02. أوضاع التدريب الرئيسية' : '02. Core Training Modes'}
            </h3>
            <ul className="space-y-1.5 text-[#CBD5E1] text-xs">
              <li>
                <strong className="text-white">{isAr ? 'الحلبة:' : 'Arena:'}</strong>{' '}
                {isAr
                  ? 'ملاكمة الظل مع كومبوهات متسلسلة، كفوف المدرب ثلاثية الأبعاد (اضربها مباشرة أو بالكاميرا)، والكيس الثقيل بفيزياء البندول.'
                  : 'Shadowboxing choreography, interactive 3D Focus Mitts (tap or punch via camera), and physics Heavy Bag.'}
              </li>
              <li>
                <strong className="text-white">{isAr ? 'اسبارنج AI:' : 'AI Sparring:'}</strong>{' '}
                {isAr
                  ? 'نزال حي مع عدادات طاقة لك وللخصم — راقب وميض الهجوم، تفادَ في اللحظة المناسبة، ثم رد بضربة مضادة!'
                  : 'Live HP duel against an AI opponent — watch for telegraphed strikes, evade cleanly, and punish the counter window.'}
              </li>
              <li>
                <strong className="text-white">{isAr ? 'الرأس والقدمين:' : 'Head & Footwork:'}</strong>{' '}
                {isAr
                  ? 'تمرين معزول على الانزلاق، الدحرجة، السحب للخلف، الدخول، التراجع، والدوران مع عداد سلاسل ونقاط.'
                  : 'Dedicated defensive & movement drills (Slip, Roll, Pull Back, Step In/Back, Pivot) with streaks and scoring.'}
              </li>
              <li>
                <strong className="text-white">{isAr ? 'المختبر + FBX/GLB:' : 'Combo Lab + FBX/GLB:'}</strong>{' '}
                {isAr
                  ? 'صمّم سلاسل كومبو مخصصة واعرضها بالحركة البطيئة 3D، أو استورد أي مجسم ملاكم (.fbx أو .glb) من الإعدادات.'
                  : 'Compose custom sequences with slow-motion 3D playback, or import your own .fbx / .glb fighter in Setup.'}
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F59E0B]">
              {isAr ? '03. اختصارات لوحة المفاتيح ووضع توفير البطارية' : '03. Keyboard Shortcuts & Battery Saver'}
            </h3>
            <p className="text-xs text-[#CBD5E1]">
              {isAr
                ? 'المفاتيح 1–6 للكمات · A تفادي يسار · S دحرجة/انخفاض · D تفادي يمين · W سحب للخلف · Space ضربة سريعة · H إخفاء/إظهار لوحة التحكم. يمكنك أيضاً تفعيل "وضع الصوت فقط" من الإعدادات لإيقاف الرسوميات وتوفير بطارية الهاتف أثناء التمرين السمعي.'
                : 'Keys 1–6 throw strikes · A Slip Left · S Duck/Roll · D Slip Right · W Pull Back · Space quick strike · H hides/shows controls. Enable Audio-Only Mode in Setup to pause 3D graphics and maximize phone battery.'}
            </p>
          </section>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
          >
            {isAr ? 'فهمت — إلى الحلبة' : 'Got It — Enter Ring'}
          </button>
        </div>
      </div>
    </div>
  );
}
