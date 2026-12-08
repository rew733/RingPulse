import type {
  FighterStyleId,
  MoveId,
  SparringArchetype,
  SparringRange,
  StructuredCamp,
} from '../types/boxing';

export type LegendId = Exclude<FighterStyleId, 'balanced'>;

export interface LegendSignatureCombo {
  id: string;
  nameAr: string;
  nameEn: string;
  noteAr: string;
  noteEn: string;
  moves: Exclude<MoveId, 'idle'>[];
}

export interface LegendBlueprint {
  id: LegendId;
  nameAr: string;
  nameEn: string;
  nicknameAr: string;
  nicknameEn: string;
  styleTitleAr: string;
  styleTitleEn: string;
  accentHex: string;
  preferredRange: SparringRange;
  sparringArchetype: SparringArchetype;
  recommendedTempo: number;
  dnaAr: string;
  dnaEn: string;
  keyRulesAr: [string, string, string];
  keyRulesEn: [string, string, string];
  signatureCombos: LegendSignatureCombo[];
  camp: StructuredCamp;
}

export const LEGEND_BLUEPRINTS: Record<LegendId, LegendBlueprint> = {
  tyson: {
    id: 'tyson',
    nameAr: 'مايك تايسون',
    nameEn: 'Mike Tyson',
    nicknameAr: 'أسلوب Peek-a-Boo المتفجر',
    nicknameEn: 'Explosive Peek-a-Boo',
    styleTitleAr: 'البندول والاقتحام القريب',
    styleTitleEn: 'Pendulum & Inside Power',
    accentHex: '#DC2626',
    preferredRange: 'close',
    sparringArchetype: 'pressure',
    recommendedTempo: 1.1,
    dnaAr:
      'إغلاق المسافة بحركة رأس بندولية مستمرة (انزلاق يمين ويسار ودحرجة)، ثم تفجير هوك للجسم يتبعه أبركت وهوك للرأس بنفس اليد.',
    dnaEn:
      'Close distance with constant pendulum head movement (slips & rolls), then detonate vicious body hooks followed by uppercuts and lead hooks.',
    keyRulesAr: [
      'ابقِ القفازين ملتصقين بالوجنتين ولا تتحرك بخط مستقيم أبداً.',
      'كل انزلاق للرأس يشحن الورك والقدم لإطلاق هوك أو أبركت فوري.',
      'اضرب الكبد أولاً لتخفيض حراسة الخصم ثم اصعد مباشرة للذقن.',
    ],
    keyRulesEn: [
      'Keep gloves glued to cheekbones and never advance on a straight centerline.',
      'Every head slip loads the hip to fire an immediate hook or uppercut.',
      'Rip the body first to drop their guard, then explode upstairs to the chin.',
    ],
    signatureCombos: [
      {
        id: 'tyson-body-uppercut',
        nameAr: 'قاضية كاس دي إيماتو (جسم ← أبركت)',
        nameEn: "D'Amato Signature (Body -> Uppercut)",
        noteAr: 'انزلاق مزدوج للاقتراب ثم هوك للكبد وأبركت خلفي خاطف',
        noteEn: 'Double slip entry into liver rip and explosive rear uppercut',
        moves: ['slip_left', 'slip_right', 'body_left', 'rear_uppercut'],
      },
      {
        id: 'tyson-roll-flurry',
        nameAr: 'دحرجة البندول والانفجار الثلاثي',
        nameEn: 'Pendulum Roll 3-2-3 Blitz',
        noteAr: 'انخفض تحت هوك الخصم واصعد بكومبو هوك-كروس-هوك',
        noteEn: 'Roll beneath the hook and rise firing hook-cross-hook',
        moves: ['roll_left', 'lead_hook', 'cross', 'lead_hook'],
      },
      {
        id: 'tyson-level-shift',
        nameAr: 'تغيير المستوى باليد اليسرى (جسم ← رأس)',
        nameEn: 'Double Left Hook Level Shift',
        noteAr: 'ادخل بجاب، انزلق، ثم هوك مزدوج باليد الأمامية (كبد ثم ذقن)',
        noteEn: 'Step in with jab, slip, then double lead hook body-to-head',
        moves: ['step_in', 'jab', 'slip_left', 'body_left', 'lead_hook'],
      },
    ],
    camp: {
      id: 'legend-camp-tyson',
      nameAr: 'برنامج تايسون (Peek-a-Boo — 4 جولات)',
      nameEn: 'Tyson Peek-a-Boo Blueprint (4 Rounds)',
      descAr: 'حركة رأس بندولية ← الكيس القريب ← كفوف الانفجار ← اسبارنج ضغط قريب',
      descEn: 'Pendulum head movement -> Inside heavy bag -> Power mitts -> Close pressure sparring',
      level: 'pro',
      rounds: [
        {
          mode: 'headfoot',
          titleAr: 'الجولة 1 (تايسون): بندول الرأس والاقتحام',
          titleEn: 'Round 1 (Tyson): Pendulum Head Movement',
          durationSec: 120,
          restDrillAr: 'استراحة نشطة: 15 عدة سكوات سريع لتنشيط الساقين',
          restDrillEn: 'Active Rest: 15 crisp bodyweight squats for leg spring',
        },
        {
          mode: 'heavybag',
          titleAr: 'الجولة 2 (تايسون): تكسير الجسم والأبركت على الكيس',
          titleEn: 'Round 2 (Tyson): Heavy Bag Body & Uppercut Rips',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: هز الأكتاف والتنفس القتالي العميق',
          restDrillEn: 'Active Rest: Shake shoulders & combat recovery breaths',
          heavyBagPhase: 'power',
        },
        {
          mode: 'mitts',
          titleAr: 'الجولة 3 (تايسون): كفوف سرعة Peek-a-Boo',
          titleEn: 'Round 3 (Tyson): Peek-a-Boo Focus Mitts',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: استعد لاسبارنج المسافة القريبة!',
          restDrillEn: 'Active Rest: Lock in for close-range sparring!',
        },
        {
          mode: 'sparring',
          titleAr: 'الجولة 4 (تايسون): اسبارنج ضغط عن قرب',
          titleEn: 'Round 4 (Tyson): Close-Range Pressure Sparring',
          durationSec: 150,
          restDrillAr: 'أنهيت برنامج تايسون! تمديد للظهر والكتفين',
          restDrillEn: 'Tyson Blueprint complete! Stretch back & shoulders',
        },
      ],
    },
  },

  mayweather: {
    id: 'mayweather',
    nameAr: 'فلويد مايويذر',
    nameEn: 'Floyd Mayweather',
    nicknameAr: 'دفاع Philly Shell وسحب الكاونتر',
    nicknameEn: 'Philly Shell & Pull Counter',
    styleTitleAr: 'القنص والتحكم بالمسافة البعيدة',
    styleTitleEn: 'Surgical Defense & Pull Counter',
    accentHex: '#0284C7',
    preferredRange: 'long',
    sparringArchetype: 'outboxer',
    recommendedTempo: 0.96,
    dnaAr:
      'الهدوء الجراحي وإدارة المسافة البعيدة بجاب حاد للرأس والجسم، ثم استدراج الخصم وسحب الرأس سنتيمترات للخلف للرد بكروس مضاد صاعق.',
    dnaEn:
      'Surgical composure and outside range mastery with sharp jabs to head and body, baiting attacks to pull back inches and fire a razor pull-counter cross.',
    keyRulesAr: [
      'اضرب ولا تُضرب: اخرج فوراً بخطوة تراجع أو دوران بعد كل لمسة.',
      'اسحب الجذع العلوي للخلف مع ثبات القدم الأمامية لإطلاق كروس الكاونتر.',
      'استخدم تشيك هوك مع دوران يمين لإيقاف أي خصم يندفع للأمام.',
    ],
    keyRulesEn: [
      'Hit and do not get hit: exit immediately via step-back or pivot after scoring.',
      'Pull the upper torso back with a planted lead foot to fire the pull-counter cross.',
      'Use the check hook + right pivot to shut down aggressive rushes.',
    ],
    signatureCombos: [
      {
        id: 'mayweather-pull-counter',
        nameAr: 'سحب الكاونتر الشهير (Pull → 2 → Exit)',
        nameEn: 'Signature Pull-Counter (Pull -> 2 -> Exit)',
        noteAr: 'سحب خاطف للخلف، كروس مضاد مستقيم، ثم خروج فوري من المدى',
        noteEn: 'Bait the jab, pull back, snap the straight cross, and step out clean',
        moves: ['pull_back', 'cross', 'step_back'],
      },
      {
        id: 'mayweather-body-jab-trap',
        nameAr: 'فخ جاب الجسم والكروس المضاد',
        nameEn: 'Body Jab Trap & Pull Cross',
        noteAr: 'جاب للرأس ← كروس للجسم ← سحب للخلف ← كروس قناص',
        noteEn: 'Head jab -> body cross -> pull back -> sniper cross',
        moves: ['jab', 'body_right', 'pull_back', 'cross'],
      },
      {
        id: 'mayweather-check-hook',
        nameAr: 'تشيك هوك مع دوران يمين (Check Hook)',
        nameEn: 'Check Hook Pivot Escape',
        noteAr: 'جاب لقياس المسافة ثم هوك أمامي مع دوران سريع يميناً',
        noteEn: 'Range-finding jab into check lead hook and right pivot exit',
        moves: ['jab', 'lead_hook', 'pivot_right', 'step_back'],
      },
    ],
    camp: {
      id: 'legend-camp-mayweather',
      nameAr: 'برنامج مايويذر (Pull Counter — 4 جولات)',
      nameEn: 'Mayweather Pull-Counter Blueprint (4 Rounds)',
      descAr: 'تفادي ورد عصا ← ملاكمة ظل بعيدة ← كفوف القنص ← اسبارنج تقني بعيد',
      descEn: 'Sticks evade & counter -> Long-range shadow -> Sniper mitts -> Out-boxer sparring',
      level: 'pro',
      rounds: [
        {
          mode: 'counter',
          titleAr: 'الجولة 1 (مايويذر): سحب وكاونتر ضد العصا',
          titleEn: 'Round 1 (Mayweather): Sticks Pull & Counter Clinic',
          durationSec: 120,
          restDrillAr: 'استراحة نشطة: تنفس هادئ ومراجعة توازن الوقفة',
          restDrillEn: 'Active Rest: Calm breathing & stance balance check',
        },
        {
          mode: 'shadow',
          titleAr: 'الجولة 2 (مايويذر): إدارة المسافة البعيدة وجاب الجسم',
          titleEn: 'Round 2 (Mayweather): Outside Range & Body Jab Flow',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: إرخاء الكتفين والتركيز البصري',
          restDrillEn: 'Active Rest: Relax shoulders & lock visual focus',
        },
        {
          mode: 'mitts',
          titleAr: 'الجولة 3 (مايويذر): كفوف السرعة الجراحية',
          titleEn: 'Round 3 (Mayweather): Surgical Pad Work',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: استعد لاسبارنج التحكم بالمسافة!',
          restDrillEn: 'Active Rest: Ready for range-control sparring!',
        },
        {
          mode: 'sparring',
          titleAr: 'الجولة 4 (مايويذر): اسبارنج المسافة البعيدة والقنص',
          titleEn: 'Round 4 (Mayweather): Long-Range Out-Boxer Sparring',
          durationSec: 150,
          restDrillAr: 'أنهيت برنامج مايويذر! تهدئة وتمديد خفيف',
          restDrillEn: 'Mayweather Blueprint complete! Light stretch & cooldown',
        },
      ],
    },
  },

  lomachenko: {
    id: 'lomachenko',
    nameAr: 'فاسيلي لوماتشينكو',
    nameEn: 'Vasyl Lomachenko',
    nicknameAr: 'زوايا الماتريكس (The Matrix)',
    nicknameEn: 'The Matrix Angles',
    styleTitleAr: 'كسر الزوايا والالتفاف الجانبي',
    styleTitleEn: 'Blind-Side Pivots & Rhythm',
    accentHex: '#7C3AED',
    preferredRange: 'mid',
    sparringArchetype: 'counter',
    recommendedTempo: 1.08,
    dnaAr:
      'إشغال بصر الخصم بجابات خفيفة متتالية ثم خطوة التفاف خاطفة (Pivot) إلى جانبه الأعمى لضربه من زاوية لا يستطيع الرد منها.',
    dnaEn:
      'Blind the opponent with touch jabs, then pivot rapidly onto their blind side to unload clean multi-punch angles while they are still turning.',
    keyRulesAr: [
      'استخدم 1-1 الخفيفة لحجب الرؤية لا لإحداث الضرر، ثم انكسر جانبياً.',
      'ثبّت القدم الأمامية وأدر الخلفية 90 درجة فور نهاية الكومبو.',
      'نوّع سرعة اللكمات: لمسات خفيفة متبوعة بضربة حاسمة من الزاوية الجديدة.',
    ],
    keyRulesEn: [
      'Use light touch jabs to blind their vision, then step off the centerline.',
      'Anchor the lead foot and swing 90 degrees immediately after finishing.',
      'Vary rhythm: light decoy touches followed by a sharp angle finisher.',
    ],
    signatureCombos: [
      {
        id: 'loma-matrix-pivot',
        nameAr: 'التفاف الماتريكس للزاوية العمياء',
        nameEn: 'Matrix Blind-Side Pivot (1-1-PL-2-3)',
        noteAr: 'جاب مزدوج للتعمية ثم دوران يسار وكروس وهوك من الجانب',
        noteEn: 'Double touch jab, pivot left off centerline, unload cross-hook',
        moves: ['jab', 'jab', 'pivot_left', 'cross', 'lead_hook'],
      },
      {
        id: 'loma-step-angle-liver',
        nameAr: 'دخول وانزلاق والتفاف لضرب الكبد',
        nameEn: 'Step-In Angle Shift to Liver',
        noteAr: 'دخول سريع + جاب + انزلاق يسار + دوران + هوك جسم وكروس',
        noteEn: 'Step in, jab, slip left, pivot, rip body hook and cross',
        moves: ['step_in', 'jab', 'slip_left', 'pivot_left', 'body_left', 'cross'],
      },
      {
        id: 'loma-rhythm-exit',
        nameAr: 'سلسلة الإيقاع المتدفق مع خروج زاوية',
        nameEn: 'Rhythmic Flurry & Right Angle Exit',
        noteAr: '1-2 ثم دوران يمين وهوك وكروس وتراجع خاطف',
        noteEn: '1-2 into right pivot, hook-cross, and instant exit',
        moves: ['jab', 'cross', 'pivot_right', 'lead_hook', 'cross', 'step_back'],
      },
    ],
    camp: {
      id: 'legend-camp-lomachenko',
      nameAr: 'برنامج لوماتشينكو (The Matrix — 4 جولات)',
      nameEn: 'Lomachenko Matrix Blueprint (4 Rounds)',
      descAr: 'حركة قدمين وزوايا ← الكرة المزدوجة ← كفوف الزوايا ← اسبارنج إيقاعي',
      descEn: 'Matrix footwork -> Double-end rhythm -> Angle mitts -> Mid-range sparring',
      level: 'pro',
      rounds: [
        {
          mode: 'headfoot',
          titleAr: 'الجولة 1 (لوماتشينكو): زوايا القدمين والدوران السريع',
          titleEn: 'Round 1 (Lomachenko): Matrix Footwork & Pivots',
          durationSec: 120,
          restDrillAr: 'استراحة نشطة: قفز خفيف على أمشاط القدمين 20 ثانية',
          restDrillEn: 'Active Rest: 20s light bounce on balls of feet',
        },
        {
          mode: 'doubleend',
          titleAr: 'الجولة 2 (لوماتشينكو): إيقاع ودقة الكرة المزدوجة',
          titleEn: 'Round 2 (Lomachenko): Double-End Rhythm & Timing',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: تنفس منتظم وتحضير اليدين للسرعة',
          restDrillEn: 'Active Rest: Smooth breathing & loose hands',
        },
        {
          mode: 'mitts',
          titleAr: 'الجولة 3 (لوماتشينكو): كفوف تبديل الزوايا',
          titleEn: 'Round 3 (Lomachenko): Angle-Shift Focus Mitts',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: استعد لاختبار الزوايا في الاسبارنج!',
          restDrillEn: 'Active Rest: Ready to steal angles in sparring!',
        },
        {
          mode: 'sparring',
          titleAr: 'الجولة 4 (لوماتشينكو): اسبارنج الزوايا والسرعة',
          titleEn: 'Round 4 (Lomachenko): Matrix Angles Sparring',
          durationSec: 150,
          restDrillAr: 'أنهيت برنامج لوماتشينكو! تمديد الكاحلين والساقين',
          restDrillEn: 'Lomachenko Blueprint complete! Stretch calves & ankles',
        },
      ],
    },
  },

  canelo: {
    id: 'canelo',
    nameAr: 'كانيلو ألفاريز',
    nameEn: 'Canelo Álvarez',
    nicknameAr: 'تمزيق الجسم والانزلاق القاتل',
    nicknameEn: 'Body Rip & Pocket Counter',
    styleTitleAr: 'حراسة صلبة، تمويه وكبد ساحق',
    styleTitleEn: 'High Guard, Slips & Liver Rips',
    accentHex: '#D97706',
    preferredRange: 'mid',
    sparringArchetype: 'counter',
    recommendedTempo: 0.98,
    dnaAr:
      'الضغط الهادئ المتزن بحراسة عالية صلبة، تفادي اللكمات بحركة جذع دقيقة في المسافة المتوسطة، ثم معاقبة الخصم بضربات كبد ساحقة وهوك للرأس.',
    dnaEn:
      'Measured high-guard pressure, slipping punches cleanly inside the pocket with minimal wasted motion, then punishing with crushing body rips and uppercuts.',
    keyRulesAr: [
      'لا تستعجل: امتصّ إيقاع الخصم وانزلق في آخر لحظة داخل المسافة المتوسطة.',
      'استثمر في ضربات الجسم (3B / 2B) مبكراً لإبطاء حركة قدمي الخصم.',
      'موّه للرأس باليد الأمامية ثم اهبط فوراً بالركبتين لتمزيق الكبد.',
    ],
    keyRulesEn: [
      'Stay patient: read rhythm and slip at the last split-second in the mid pocket.',
      'Invest in heavy body shots (3B / 2B) early to drain opponent footwork.',
      'Feint upstairs then drop your knees cleanly to rip the floating ribs.',
    ],
    signatureCombos: [
      {
        id: 'canelo-slip-liver-hook',
        nameAr: 'انزلاق الكاونتر وتمزيق الكبد (SL → 3B → 3)',
        nameEn: 'Pocket Slip to Liver & Head (SL -> 3B -> 3)',
        noteAr: 'انزلاق يسار ثم هوك ساحق للكبد يتبعه هوك يسار للذقن',
        noteEn: 'Slip left, dig brutal lead body hook, snap left hook upstairs',
        moves: ['slip_left', 'body_left', 'lead_hook'],
      },
      {
        id: 'canelo-high-guard-trap',
        nameAr: 'فخ المسافة المتوسطة (كروس ← جسم ← أبركت)',
        nameEn: 'Mid-Pocket Trap (SR -> 2 -> 3B -> 6)',
        noteAr: 'انزلاق يمين ← كروس ثقيل ← هوك جسم ← أبركت خلفي',
        noteEn: 'Slip right into heavy cross, body hook, and rear uppercut',
        moves: ['slip_right', 'cross', 'body_left', 'rear_uppercut'],
      },
      {
        id: 'canelo-body-roll-counter',
        nameAr: 'كسر الحراسة ثم الدحرجة والرد',
        nameEn: 'Guard Breaker & Roll Counter',
        noteAr: 'جاب ← كروس للجسم ← دحرجة تحت الرد ← هوك وكروس',
        noteEn: 'Jab, body cross, roll under the return hook, fire hook-cross',
        moves: ['jab', 'body_right', 'roll_left', 'lead_hook', 'cross'],
      },
    ],
    camp: {
      id: 'legend-camp-canelo',
      nameAr: 'برنامج كانيلو (Body Rip — 4 جولات)',
      nameEn: 'Canelo Body-Rip Blueprint (4 Rounds)',
      descAr: 'كيس متأرجح وانزلاق ← تكسير الجسم على الكيس ← كفوف الكاونتر ← اسبارنج الجيب المتوسط',
      descEn: 'Slip bag pocket -> Heavy bag body rips -> Counter mitts -> Mid-pocket sparring',
      level: 'pro',
      rounds: [
        {
          mode: 'slipbag',
          titleAr: 'الجولة 1 (كانيلو): انزلاق هادئ وكاونتر بالكيس المتأرجح',
          titleEn: 'Round 1 (Canelo): Calm Slip Bag & Counter',
          durationSec: 120,
          restDrillAr: 'استراحة نشطة: شد البطن (بلانك 20 ثانية) لتقوية الجذع',
          restDrillEn: 'Active Rest: 20s tight core plank for pocket torque',
        },
        {
          mode: 'heavybag',
          titleAr: 'الجولة 2 (كانيلو): تمزيق الجسم والكبد على الكيس',
          titleEn: 'Round 2 (Canelo): Heavy Bag Liver & Body Rips',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: تنفس عميق وحافظ على هدوء النبض',
          restDrillEn: 'Active Rest: Deep inhales, keep heart rate composed',
          heavyBagPhase: 'power',
        },
        {
          mode: 'counter',
          titleAr: 'الجولة 3 (كانيلو): تفادي العصا ورد الكاونتر الثقيل',
          titleEn: 'Round 3 (Canelo): Evade & Heavy Counter Clinic',
          durationSec: 150,
          restDrillAr: 'استراحة نشطة: استعد لاسبارنج المسافة المتوسطة!',
          restDrillEn: 'Active Rest: Lock in for mid-pocket sparring!',
        },
        {
          mode: 'sparring',
          titleAr: 'الجولة 4 (كانيلو): اسبارنج الجيب المتوسط وكسر الحراسة',
          titleEn: 'Round 4 (Canelo): Mid-Pocket Counter Sparring',
          durationSec: 150,
          restDrillAr: 'أنهيت برنامج كانيلو! تمديد الجذع والأكتاف',
          restDrillEn: 'Canelo Blueprint complete! Stretch obliques & shoulders',
        },
      ],
    },
  },
};

export const LEGEND_BLUEPRINT_LIST: LegendBlueprint[] = [
  LEGEND_BLUEPRINTS.tyson,
  LEGEND_BLUEPRINTS.mayweather,
  LEGEND_BLUEPRINTS.lomachenko,
  LEGEND_BLUEPRINTS.canelo,
];
