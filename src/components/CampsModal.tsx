import { Flame, Play, Shield, X } from 'lucide-react';
import type { Lang, StructuredCamp } from '../types/boxing';
import { STRUCTURED_CAMPS } from '../data/boxingData';

interface CampsModalProps {
  open: boolean;
  lang: Lang;
  activeCampId: string | null;
  onStartCamp: (camp: StructuredCamp) => void;
  onClose: () => void;
}

export function CampsModal({
  open,
  lang,
  activeCampId,
  onStartCamp,
  onClose,
}: CampsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#0D1118] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-[#121722]">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <h2 className="text-base font-bold text-white">
                {lang === 'ar'
                  ? 'المعسكرات التدريبية المنظّمة (Fight Camps)'
                  : 'Structured Multi-Round Fight Camps'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? 'حصص احترافية تبدّل تلقائياً بين الأوضاع مع تمارين لياقة نشطة أثناء الاستراحة.'
                  : 'Auto-switching rounds across modes with active conditioning drills during rest.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[75vh] overflow-y-auto">
          {STRUCTURED_CAMPS.map((camp) => {
            const totalMin = Math.round(
              camp.rounds.reduce((acc, r) => acc + r.durationSec, 0) / 60
            );
            const isActive = activeCampId === camp.id;
            return (
              <div
                key={camp.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 bg-[#121722] ${
                  isActive ? 'border-[#DC2626]' : 'border-white/[0.08]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {lang === 'ar' ? camp.nameAr : camp.nameEn}
                    </h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white/10 text-[#F59E0B] shrink-0">
                      {camp.rounds.length}R • ~{totalMin}m
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {lang === 'ar' ? camp.descAr : camp.descEn}
                  </p>
                  <div className="space-y-1 pt-1">
                    {camp.rounds.map((r, i) => (
                      <div
                        key={i}
                        className="text-[11px] text-[#CBD5E1] flex items-center justify-between gap-2 bg-[#0B0E13] rounded px-2 py-1"
                      >
                        <span className="truncate">
                          {lang === 'ar' ? r.titleAr : r.titleEn}
                        </span>
                        <span className="font-mono-tabular text-[#64748B] shrink-0">
                          {Math.floor(r.durationSec / 60)}:{String(r.durationSec % 60).padStart(2, '0')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onStartCamp(camp);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {lang === 'ar' ? 'ابدأ المعسكر الآن' : 'Launch Fight Camp'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0B0E13] flex items-center gap-2 text-[11px] text-[#94A3B8]">
          <Shield className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
          <span>
            {lang === 'ar'
              ? 'إتمام أي معسكر يمنحك +180 XP إضافية وشارة «بطل المعسكر».'
              : 'Completing any camp awards +180 bonus XP and unlocks the Camp Finisher badge.'}
          </span>
        </div>
      </div>
    </div>
  );
}
