import { Flame, Play, Shield, Timer, Trophy, X } from 'lucide-react';
import type { ChallengeId, ChallengeRecords, Lang } from '../types/boxing';

interface ChallengesModalProps {
  open: boolean;
  lang: Lang;
  records: ChallengeRecords;
  activeChallenge: ChallengeId | null;
  onStartChallenge: (id: ChallengeId) => void;
  onClose: () => void;
}

export function ChallengesModal({
  open,
  lang,
  records,
  activeChallenge,
  onStartChallenge,
  onClose,
}: ChallengesModalProps) {
  if (!open) return null;

  const items: {
    id: ChallengeId;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    recordLabel: string;
    Icon: typeof Flame;
    accent: string;
  }[] = [
    {
      id: 'pyramid',
      titleAr: 'تحدي الهرم المتصاعد (1 ← 6 ← 1)',
      titleEn: 'Pyramid Combo Ladder (1 -> 6 -> 1)',
      descAr:
        'يبدأ بلكمة واحدة (1) ثم (1-2) ثم (1-2-3) ويتصاعد حتى 6 لكمات متتالية ثم يهبط للنهاية لبناء التحمل وتدفق الكومبوهات.',
      descEn:
        'Climbs from 1 punch up to 6-punch blitzes and back down to build relentless combo flow and stamina.',
      recordLabel:
        lang === 'ar'
          ? `أعلى مرحلة: ${records.pyramidBestStep} / 11`
          : `Best Step: ${records.pyramidBestStep} / 11`,
      Icon: Flame,
      accent: '#F59E0B',
    },
    {
      id: 'burnout60',
      titleAr: 'تحدي الـ 60 ثانية (أقصى عدد لكمات)',
      titleEn: '60-Second Punch-Out Burnout',
      descAr:
        'دقيقة واحدة متواصلة بأقصى سرعة ممكنة على الظل أو الكيس لتحطيم رقمك القياسي الشخصي في عدد اللكمات.',
      descEn:
        'One nonstop 60-second sprint at max tempo to shatter your personal record strike count.',
      recordLabel:
        lang === 'ar'
          ? `رقمك القياسي: ${records.burnout60BestStrikes} لكمة`
          : `Personal Record: ${records.burnout60BestStrikes} strikes`,
      Icon: Timer,
      accent: '#EF4444',
    },
    {
      id: 'ironguard',
      titleAr: 'تحدي الحارس الحديدي (دقيقتان بدون خطأ)',
      titleEn: 'Iron Guard 2-Minute Challenge',
      descAr:
        'جولة كاملة لمدة دقيقتين مع الكاميرا — حافظ على يديك مرفوعتين طوال الوقت دون أي تنبيه لهبوط الدفاع!',
      descEn:
        'Full 2-minute camera-tracked round — keep your hands high the entire time with zero guard-drop alerts!',
      recordLabel:
        lang === 'ar'
          ? `أطول صمود نظيف: ${records.ironGuardBestSec} ثانية`
          : `Best Clean Hold: ${records.ironGuardBestSec}s`,
      Icon: Shield,
      accent: '#10B981',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#0F131C] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="text-base font-bold text-white">
              {lang === 'ar' ? 'تحديات الملاكمة والأرقام القياسية' : 'Boxing Challenges & PRs'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[75dvh] overflow-y-auto">
          {items.map((item) => {
            const Icon = item.Icon;
            const isActive = activeChallenge === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  isActive
                    ? 'bg-[#1D1518] border-[#DC2626]'
                    : 'bg-[#141925] border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${item.accent}22`, color: item.accent }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-white">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </div>
                      <div className="text-[11px] font-mono-tabular font-bold text-[#F59E0B]">
                        {item.recordLabel}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onStartChallenge(item.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{lang === 'ar' ? 'ابدأ التحدي' : 'Start'}</span>
                  </button>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {lang === 'ar' ? item.descAr : item.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
