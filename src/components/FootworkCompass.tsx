import type { Lang, MoveId } from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';

interface FootworkCompassProps {
  lang: Lang;
  activeMove: Exclude<MoveId, 'idle'> | null;
  streak: number;
}

interface CompassNode {
  id: Exclude<MoveId, 'idle'>;
  angleDeg: number; // 0 = top (step_in), clockwise
  shortAr: string;
  shortEn: string;
}

const COMPASS_NODES: CompassNode[] = [
  { id: 'step_in', angleDeg: 0, shortAr: 'تقدم', shortEn: 'IN' },
  { id: 'pivot_right', angleDeg: 52, shortAr: 'زاوية 45° يمين', shortEn: '45° R' },
  { id: 'slip_right', angleDeg: 95, shortAr: 'انزلاق يمين', shortEn: 'SLIP R' },
  { id: 'roll_right', angleDeg: 138, shortAr: 'دحرجة يمين', shortEn: 'ROLL R' },
  { id: 'step_back', angleDeg: 180, shortAr: 'تراجع', shortEn: 'BACK' },
  { id: 'roll_left', angleDeg: 222, shortAr: 'دحرجة يسار', shortEn: 'ROLL L' },
  { id: 'slip_left', angleDeg: 265, shortAr: 'انزلاق يسار', shortEn: 'SLIP L' },
  { id: 'pivot_left', angleDeg: 308, shortAr: 'زاوية 45° يسار', shortEn: '45° L' },
];

export function FootworkCompass({ lang, activeMove, streak }: FootworkCompassProps) {
  const effectiveMove: Exclude<MoveId, 'idle'> | null =
    activeMove === 'pull_back' ? 'step_back' : activeMove;
  const activeNode = COMPASS_NODES.find((n) => n.id === effectiveMove) ?? null;

  const size = 168;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 66;
  const rInner = 34;

  const arrowRad = activeNode ? ((activeNode.angleDeg - 90) * Math.PI) / 180 : 0;
  const arrowX = cx + Math.cos(arrowRad) * (rOuter - 14);
  const arrowY = cy + Math.sin(arrowRad) * (rOuter - 14);

  return (
    <div className="bg-[#0C1017]/92 border border-white/[0.12] rounded-2xl p-2.5 flex flex-col items-center gap-1.5 shadow-2xl w-[184px]">
      <div className="w-full flex items-center justify-between px-1 text-[10px] font-bold">
        <span className="text-[#38BDF8]">
          {lang === 'ar' ? 'بوصلة الزوايا 360°' : '360° Ring Compass'}
        </span>
        <span className="font-mono-tabular text-[#F59E0B]">x{streak}</span>
      </div>

      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {/* Ring Radar Circles */}
        <circle cx={cx} cy={cy} r={rOuter} fill="rgba(15,23,42,0.75)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
        <circle cx={cx} cy={cy} r={rInner} fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
        <line x1={cx} y1={cy - rOuter} x2={cx} y2={cy + rOuter} stroke="rgba(255,255,255,0.06)" />
        <line x1={cx - rOuter} y1={cy} x2={cx + rOuter} y2={cy} stroke="rgba(255,255,255,0.06)" />

        {/* Active Vector Arrow */}
        {activeNode && (
          <>
            <line
              x1={cx}
              y1={cy}
              x2={arrowX}
              y2={arrowY}
              stroke="#EF4444"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx={arrowX} cy={arrowY} r="7" fill="#EF4444" fillOpacity="0.35" />
          </>
        )}

        {/* Directional Nodes */}
        {COMPASS_NODES.map((node) => {
          const rad = ((node.angleDeg - 90) * Math.PI) / 180;
          const x = cx + Math.cos(rad) * (rOuter - 8);
          const y = cy + Math.sin(rad) * (rOuter - 8);
          const isActive = activeNode?.id === node.id;
          return (
            <g key={node.id}>
              <circle
                cx={x}
                cy={y}
                r={isActive ? 7.5 : 4}
                fill={isActive ? '#F59E0B' : '#334155'}
                stroke={isActive ? '#FEF08A' : 'rgba(255,255,255,0.2)'}
                strokeWidth={isActive ? 1.8 : 1}
              />
            </g>
          );
        })}

        {/* Center Boxer Dot */}
        <circle cx={cx} cy={cy} r="6" fill="#10B981" stroke="#ECFDF5" strokeWidth="1.5" />
      </svg>

      <div className="text-center text-[11px] font-bold text-white truncate max-w-full px-1">
        {activeMove
          ? lang === 'ar'
            ? BOXING_MOVES[activeMove].nameAr
            : BOXING_MOVES[activeMove].nameEn
          : lang === 'ar'
          ? 'حافظ على توازنك بالوسط'
          : 'Stay centered on balls of feet'}
      </div>
    </div>
  );
}
