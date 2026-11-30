import type {
  CampRoundSpec,
  ProgramDaySpec,
  ProgramProgressMap,
  StructuredCamp,
  TrainingProgram,
} from '../types/boxing';

const PROGRAM_PROGRESS_KEY = 'ringpulse_programs_progress_v1';

interface DayTemplate {
  titleAr: string;
  titleEn: string;
  focusAr: string;
  focusEn: string;
  rounds: CampRoundSpec[];
}

function buildDays(totalDays: number, templates: DayTemplate[]): ProgramDaySpec[] {
  const days: ProgramDaySpec[] = [];
  for (let i = 0; i < totalDays; i++) {
    const tpl = templates[i % templates.length];
    const weekIdx = Math.floor(i / 7);
    const durationBonus = weekIdx * 15;
    const scaledRounds: CampRoundSpec[] = tpl.rounds.map((r) => ({
      ...r,
      durationSec: Math.min(240, r.durationSec + durationBonus),
    }));
    const totalSec =
      scaledRounds.reduce((acc, r) => acc + r.durationSec, 0) +
      Math.max(0, scaledRounds.length - 1) * 35;

    days.push({
      day: i + 1,
      titleAr: tpl.titleAr,
      titleEn: tpl.titleEn,
      focusAr: tpl.focusAr,
      focusEn: tpl.focusEn,
      estimatedMin: Math.max(4, Math.round(totalSec / 60)),
      rounds: scaledRounds,
    });
  }
  return days;
}

export const TRAINING_PROGRAMS: TrainingProgram[] = [
  {
    id: 'foundations-14',
    titleAr: 'أساسيات الملاكمة المتكاملة',
    titleEn: '14-Day Boxing Foundations',
    subtitleAr: 'بناء الوقفة، الجاب، الكروس، الجارد العالي، وتناسق القدمين تدريجياً',
    subtitleEn: 'Master stance, crisp 1-2 mechanics, high guard discipline, and footwork.',
    level: 'beginner',
    totalDays: 14,
    accentHex: '#10B981',
    days: buildDays(14, [
      {
        titleAr: 'الوقفة والجاب المستقيم',
        titleEn: 'Stance & Crisp Jab',
        focusAr: 'ملاكمة ظل + كفوف أساسية',
        focusEn: 'Shadowboxing + Fundamental Mitts',
        rounds: [
          {
            mode: 'conditioning',
            titleAr: 'الجولة 1: إحماء خفيف',
            titleEn: 'Round 1: Warm-up Bounce',
            durationSec: 120,
            restDrillAr: 'أرح كتفيك وتنفس بعمق',
            restDrillEn: 'Shake out shoulders and breathe deep',
          },
          {
            mode: 'shadow',
            titleAr: 'الجولة 2: أساسيات 1-2',
            titleEn: 'Round 2: 1-2 Mechanics',
            durationSec: 120,
            restDrillAr: 'حافظ على الذقن منخفضاً واليدين عالياً',
            restDrillEn: 'Keep chin tucked and hands high',
          },
          {
            mode: 'mitts',
            titleAr: 'الجولة 3: إيقاع الكفوف',
            titleEn: 'Round 3: Basic Focus Mitts',
            durationSec: 120,
            restDrillAr: 'تمدد سريع للذراعين',
            restDrillEn: 'Quick arm stretch',
          },
        ],
      },
      {
        titleAr: 'الكومبو الثلاثي والانزلاق',
        titleEn: '1-2-3 & Head Slips',
        focusAr: 'كومبوهات + حركة الرأس',
        focusEn: 'Combos + Head Movement',
        rounds: [
          {
            mode: 'shadow',
            titleAr: 'الجولة 1: كومبو 1-2-3',
            titleEn: 'Round 1: 1-2-3 Flow',
            durationSec: 120,
            restDrillAr: '20 ثانية وثب خفيف',
            restDrillEn: '20s light boxer bounce',
          },
          {
            mode: 'headfoot',
            titleAr: 'الجولة 2: انزلاق وخطوات',
            titleEn: 'Round 2: Slips & Footwork',
            durationSec: 120,
            restDrillAr: 'شهيق عميق واسترخاء الرقبة',
            restDrillEn: 'Deep breath & neck release',
          },
          {
            mode: 'mitts',
            titleAr: 'الجولة 3: تطبيق على الكف',
            titleEn: 'Round 3: Pad Application',
            durationSec: 120,
            restDrillAr: 'أحسنت — جولة نهائية نظيفة',
            restDrillEn: 'Great form — clean finish',
          },
        ],
      },
      {
        titleAr: 'قوة الكيس وحماية الوجه',
        titleEn: 'Heavy Bag & Guard Discipline',
        focusAr: 'الكيس الثقيل + عصا التفادي',
        focusEn: 'Heavy Bag + Stick Defense',
        rounds: [
          {
            mode: 'heavybag',
            titleAr: 'الجولة 1: كيس ثقيل — قوة',
            titleEn: 'Round 1: Heavy Bag Power',
            durationSec: 120,
            restDrillAr: 'ارفع يديك فوراً بعد كل لكمة',
            restDrillEn: 'Snap hands right back to guard',
            heavyBagPhase: 'power',
          },
          {
            mode: 'sticks',
            titleAr: 'الجولة 2: تفادي العصا البطيئة',
            titleEn: 'Round 2: Controlled Stick Slips',
            durationSec: 120,
            restDrillAr: '15 ثانية قرفصاء خفيفة',
            restDrillEn: '15s bodyweight squats',
          },
          {
            mode: 'shadow',
            titleAr: 'الجولة 3: ظل حر منظم',
            titleEn: 'Round 3: Free Structured Shadow',
            durationSec: 120,
            restDrillAr: 'تنفس استشفائي بطيء',
            restDrillEn: 'Slow recovery breathing',
          },
        ],
      },
      {
        titleAr: 'رد الفعل وكيس الكوبرا',
        titleEn: 'Reflex & Cobra Timing',
        focusAr: 'كوبرا + رد فعل + كفوف',
        focusEn: 'Cobra Bag + Reaction + Mitts',
        rounds: [
          {
            mode: 'cobra',
            titleAr: 'الجولة 1: كيس الكوبرا',
            titleEn: 'Round 1: Cobra Snap Rhythm',
            durationSec: 120,
            restDrillAr: 'حافظ على عينيك على الهدف',
            restDrillEn: 'Keep eyes locked on the target',
          },
          {
            mode: 'reaction',
            titleAr: 'الجولة 2: انفجار رد الفعل',
            titleEn: 'Round 2: Reaction Burst',
            durationSec: 90,
            restDrillAr: 'استرخِ لسرعة استجابة أعلى',
            restDrillEn: 'Stay loose for faster bursts',
          },
          {
            mode: 'mitts',
            titleAr: 'الجولة 3: كفوف الإيقاع',
            titleEn: 'Round 3: Rhythm Pad Work',
            durationSec: 120,
            restDrillAr: 'انتهيت! تهدئة وتمدد',
            restDrillEn: 'Done! Cool down & stretch',
          },
        ],
      },
    ]),
  },
  {
    id: 'fatburn-hiit-21',
    titleAr: 'حرق الدهون ولياقة الملاكم',
    titleEn: '21-Day Fight Conditioning & Burn',
    subtitleAr: 'مزيج عالي الكثافة من نط الحبل، تاباتا HIIT، وعواصف الكيس الثقيل',
    subtitleEn: 'High-calorie metabolic boxing combining jump rope, Tabata HIIT & bag volume.',
    level: 'intermediate',
    totalDays: 21,
    accentHex: '#F59E0B',
    days: buildDays(21, [
      {
        titleAr: 'إشعال الحرق — حبل وكيس',
        titleEn: 'Metabolic Ignition — Rope & Bag',
        focusAr: 'لياقة وحبل + كيس سرعة + كفوف',
        focusEn: 'Jump Rope + Speed Bag + Mitts',
        rounds: [
          {
            mode: 'conditioning',
            titleAr: 'الجولة 1: إحماء حبل وتاباتا',
            titleEn: 'Round 1: Jump Rope & HIIT',
            durationSec: 150,
            restDrillAr: '10 ضغط سريع خلال الراحة',
            restDrillEn: '10 fast push-ups during rest',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 2: عاصفة سرعة على الكيس',
            titleEn: 'Round 2: Heavy Bag Speed',
            durationSec: 150,
            restDrillAr: '20 ثانية ركبتان عاليتان',
            restDrillEn: '20s high knees in place',
            heavyBagPhase: 'speed',
          },
          {
            mode: 'mitts',
            titleAr: 'الجولة 3: كفوف متواصلة',
            titleEn: 'Round 3: Nonstop Pad Flurry',
            durationSec: 150,
            restDrillAr: '20 ثانية بلانك ثابت',
            restDrillEn: '20s solid plank hold',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 4: حرق نهائي (Burnout)',
            titleEn: 'Round 4: Bag Burnout Finish',
            durationSec: 120,
            restDrillAr: 'تنفس عميق وتهدئة',
            restDrillEn: 'Deep recovery breathing',
            heavyBagPhase: 'burnout',
          },
        ],
      },
      {
        titleAr: 'تحمّل الجولات والسرعة',
        titleEn: 'Round Endurance & Volume',
        focusAr: 'ملاكمة ظل + كوبرا + تاباتا',
        focusEn: 'Shadow Volume + Cobra + HIIT',
        rounds: [
          {
            mode: 'shadow',
            titleAr: 'الجولة 1: ظل عالي الإيقاع',
            titleEn: 'Round 1: High-Pace Shadow',
            durationSec: 150,
            restDrillAr: '15 قرفصاء انفجارية',
            restDrillEn: '15 explosive squats',
          },
          {
            mode: 'cobra',
            titleAr: 'الجولة 2: إيقاع كوبرا سريع',
            titleEn: 'Round 2: Rapid Cobra Snap',
            durationSec: 150,
            restDrillAr: '20 ثانية ظل جاب سريع',
            restDrillEn: '20s speed jabs',
          },
          {
            mode: 'conditioning',
            titleAr: 'الجولة 3: انفجار تاباتا',
            titleEn: 'Round 3: Tabata Burn',
            durationSec: 150,
            restDrillAr: 'تنفس 4-4-4',
            restDrillEn: '4-4-4 boxer breath',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 4: كثافة اللكمات',
            titleEn: 'Round 4: Bag Volume Blitz',
            durationSec: 150,
            restDrillAr: 'تمدد الأكتاف والظهر',
            restDrillEn: 'Shoulder & upper back stretch',
            heavyBagPhase: 'volume',
          },
        ],
      },
      {
        titleAr: 'انفجار رد الفعل وحرق السعرات',
        titleEn: 'Explosive Reflex Cardio',
        focusAr: 'رد فعل + تكتيك + كيس ثقيل',
        focusEn: 'Reaction + Tactics + Heavy Bag',
        rounds: [
          {
            mode: 'reaction',
            titleAr: 'الجولة 1: رد فعل انفجاري',
            titleEn: 'Round 1: Reaction Explosions',
            durationSec: 120,
            restDrillAr: '15 تسلق جبل سريع',
            restDrillEn: '15 mountain climbers',
          },
          {
            mode: 'tactics',
            titleAr: 'الجولة 2: قرارات سريعة تحت الضغط',
            titleEn: 'Round 2: High-Tempo Tactics',
            durationSec: 150,
            restDrillAr: 'حافظ على خفة القدمين',
            restDrillEn: 'Stay bouncy on toes',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 3: قوة + حرق',
            titleEn: 'Round 3: Power & Burnout',
            durationSec: 150,
            restDrillAr: 'ارفع ذراعيك وتنفس بعمق',
            restDrillEn: 'Hands overhead, deep breath',
            heavyBagPhase: 'burnout',
          },
        ],
      },
    ]),
  },
  {
    id: 'defense-counter-14',
    titleAr: 'الدفاع، الزوايا والكاونتر',
    titleEn: '14-Day Slick Defense & Counter',
    subtitleAr: 'إتقان تفادي العصي، زوايا لوماشينكو، والكاونتر الصاعق في الاسبارنج',
    subtitleEn: 'Build elite head movement, sharp angles, stick evasions, and crisp counters.',
    level: 'pro',
    totalDays: 14,
    accentHex: '#38BDF8',
    days: buildDays(14, [
      {
        titleAr: 'عصي التفادي والكاونتر',
        titleEn: 'Stick Evasion & Counter',
        focusAr: 'حركة الرأس + عصا + كاونتر',
        focusEn: 'Head Movement + Sticks + Counter',
        rounds: [
          {
            mode: 'headfoot',
            titleAr: 'الجولة 1: بوصلة الزوايا 360°',
            titleEn: 'Round 1: 360° Angles & Slips',
            durationSec: 150,
            restDrillAr: 'تخيل خصماً أمامك وصحح توازنك',
            restDrillEn: 'Visualize opponent & check balance',
          },
          {
            mode: 'sticks',
            titleAr: 'الجولة 2: تفادي موجات العصا',
            titleEn: 'Round 2: Multi-Strike Stick Waves',
            durationSec: 150,
            restDrillAr: 'أبقِ مرفقيك ملتصقين بالأضلاع',
            restDrillEn: 'Keep elbows tucked tight to ribs',
          },
          {
            mode: 'counter',
            titleAr: 'الجولة 3: تفادي ثم كاونتر فوري',
            titleEn: 'Round 3: Slip-and-Rip Counters',
            durationSec: 150,
            restDrillAr: 'شهيق عميق واستعد للاسبارنج',
            restDrillEn: 'Deep breath, prep for sparring',
          },
          {
            mode: 'sparring',
            titleAr: 'الجولة 4: اسبارنج حي AI',
            titleEn: 'Round 4: Live AI Sparring',
            durationSec: 150,
            restDrillAr: 'تهدئة وإرخاء الكتفين',
            restDrillEn: 'Cooldown & shoulder release',
          },
        ],
      },
      {
        titleAr: 'خدع التكتيك وكوبرا الدفاع',
        titleEn: 'Feint Reads & Cobra Slips',
        focusAr: 'تكتيك + كوبرا + اسبارنج',
        focusEn: 'Tactics + Cobra + Sparring',
        rounds: [
          {
            mode: 'tactics',
            titleAr: 'الجولة 1: كشف الخدع البصرية',
            titleEn: 'Round 1: Visual Feint Reads',
            durationSec: 150,
            restDrillAr: 'لا تتسرع قبل الإشارة الخضراء',
            restDrillEn: 'Stay patient, read the color clean',
          },
          {
            mode: 'cobra',
            titleAr: 'الجولة 2: تفادي ارتداد الكوبرا',
            titleEn: 'Round 2: Cobra Rebound Slips',
            durationSec: 150,
            restDrillAr: 'حافظ على ذقنك محمياً بالكتف',
            restDrillEn: 'Protect chin behind lead shoulder',
          },
          {
            mode: 'sparring',
            titleAr: 'الجولة 3: اسبارنج ذكي',
            titleEn: 'Round 3: Tactical AI Sparring',
            durationSec: 180,
            restDrillAr: 'أداء تكتيكي ممتاز!',
            restDrillEn: 'Sharp tactical work!',
          },
        ],
      },
    ]),
  },
  {
    id: 'pro-camp-30',
    titleAr: 'معسكر البطل الشامل (30 يوماً)',
    titleEn: '30-Day Championship Fight Camp',
    subtitleAr: 'برنامج احترافي كامل من 5 جولات يومياً: إحماء، كفوف، كيس ثقيل، كاونتر واسبارنج',
    subtitleEn: 'Full 5-round daily championship camp combining every boxing pillar.',
    level: 'pro',
    totalDays: 30,
    accentHex: '#DC2626',
    days: buildDays(30, [
      {
        titleAr: 'معركة 5 جولات كاملة',
        titleEn: 'Full 5-Round Title Simulation',
        focusAr: 'حبل + كفوف + كيس + كاونتر + اسبارنج',
        focusEn: 'Rope + Mitts + Bag + Counter + Spar',
        rounds: [
          {
            mode: 'conditioning',
            titleAr: 'الجولة 1: إحماء البطل (حبل)',
            titleEn: 'Round 1: Champion Rope Warm-up',
            durationSec: 150,
            restDrillAr: '15 ثانية حركات رأس سريعة',
            restDrillEn: '15s sharp head movement',
          },
          {
            mode: 'mitts',
            titleAr: 'الجولة 2: كفوف الكومبو المتقدم',
            titleEn: 'Round 2: Pro Pad Combos',
            durationSec: 180,
            restDrillAr: '10 بيربيز قتالي',
            restDrillEn: '10 combat burpees',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 3: كيس ثقيل — قوة وسرعة',
            titleEn: 'Round 3: Heavy Bag Power/Speed',
            durationSec: 180,
            restDrillAr: 'تنفس عميق وتثبيت الجارد',
            restDrillEn: 'Deep breath & lock guard high',
            heavyBagPhase: 'power',
          },
          {
            mode: 'counter',
            titleAr: 'الجولة 4: تفادي وكاونتر قاتل',
            titleEn: 'Round 4: Counter-Punching Mastery',
            durationSec: 180,
            restDrillAr: 'استعد لجولة الحسم الأخيرة',
            restDrillEn: 'Lock in for the championship round',
          },
          {
            mode: 'sparring',
            titleAr: 'الجولة 5: جولة اللقب (اسبارنج AI)',
            titleEn: 'Round 5: Title Round AI Sparring',
            durationSec: 180,
            restDrillAr: 'بطل حقيقي! تمدد وتهدئة كاملة',
            restDrillEn: 'True champion! Full cooldown stretch',
          },
        ],
      },
      {
        titleAr: 'يوم السرعة والحدة العصبية',
        titleEn: 'Speed, Reflex & Ring IQ Day',
        focusAr: 'ظل + كوبرا + رد فعل + تكتيك + كيس حرق',
        focusEn: 'Shadow + Cobra + Reflex + Tactics + Bag',
        rounds: [
          {
            mode: 'shadow',
            titleAr: 'الجولة 1: ملاكمة ظل إيقاعية',
            titleEn: 'Round 1: Tempo Shadowboxing',
            durationSec: 180,
            restDrillAr: '20 ثانية تبديل قدمين',
            restDrillEn: '20s boxer foot shuffle',
          },
          {
            mode: 'cobra',
            titleAr: 'الجولة 2: سرعة الكوبرا',
            titleEn: 'Round 2: Cobra Reflex Speed',
            durationSec: 150,
            restDrillAr: 'أرخِ الكتفين وتنفس',
            restDrillEn: 'Drop shoulders & breathe',
          },
          {
            mode: 'reaction',
            titleAr: 'الجولة 3: انفجار BlazePod',
            titleEn: 'Round 3: BlazePod Bursts',
            durationSec: 120,
            restDrillAr: 'ركز على أسرع زمن رد فعل',
            restDrillEn: 'Aim for sub-350ms reaction',
          },
          {
            mode: 'tactics',
            titleAr: 'الجولة 4: قراءة الخدع التكتيكية',
            titleEn: 'Round 4: Tactical Feint IQ',
            durationSec: 150,
            restDrillAr: 'استعد لجولة الحرق النهائية',
            restDrillEn: 'Ready for the final burnout',
          },
          {
            mode: 'heavybag',
            titleAr: 'الجولة 5: حرق الكيس النهائي',
            titleEn: 'Round 5: Championship Bag Burnout',
            durationSec: 150,
            restDrillAr: 'أنهيت اليوم بنجاح!',
            restDrillEn: 'Day conquered!',
            heavyBagPhase: 'burnout',
          },
        ],
      },
    ]),
  },
];

export function loadProgramProgress(): ProgramProgressMap {
  try {
    const raw = localStorage.getItem(PROGRAM_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveProgramProgress(map: ProgramProgressMap): void {
  try {
    localStorage.setItem(PROGRAM_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota
  }
}

export function markProgramDayCompleted(
  current: ProgramProgressMap,
  programId: string,
  dayNumber: number
): ProgramProgressMap {
  const prevDays = current[programId] ?? [];
  if (prevDays.includes(dayNumber)) return current;
  const next: ProgramProgressMap = {
    ...current,
    [programId]: [...prevDays, dayNumber].sort((a, b) => a - b),
  };
  saveProgramProgress(next);
  return next;
}

export function getNextProgramDay(program: TrainingProgram, progress: ProgramProgressMap): number {
  const done = new Set(progress[program.id] ?? []);
  for (let d = 1; d <= program.totalDays; d++) {
    if (!done.has(d)) return d;
  }
  return program.totalDays;
}

export function buildCampFromProgramDay(
  program: TrainingProgram,
  daySpec: ProgramDaySpec
): StructuredCamp {
  return {
    id: `prog-${program.id}-d${daySpec.day}`,
    nameAr: `${program.titleAr} — اليوم ${daySpec.day}`,
    nameEn: `${program.titleEn} — Day ${daySpec.day}`,
    descAr: daySpec.focusAr,
    descEn: daySpec.focusEn,
    level: program.level,
    rounds: daySpec.rounds,
  };
}

export function getSuggestedResumeProgram(
  progress: ProgramProgressMap
): { program: TrainingProgram; nextDay: ProgramDaySpec; completedCount: number } | null {
  for (const program of TRAINING_PROGRAMS) {
    const done = progress[program.id] ?? [];
    if (done.length > 0 && done.length < program.totalDays) {
      const nextNum = getNextProgramDay(program, progress);
      const nextDay = program.days.find((d) => d.day === nextNum) ?? program.days[0];
      return { program, nextDay, completedCount: done.length };
    }
  }
  return null;
}
