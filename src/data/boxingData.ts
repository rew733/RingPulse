import logoImg from '../assets/images/ringpulse_gloves_icon_1796242845188.jpg';
import cameraGuideImg from '../assets/images/guide_camera_stance_1795936251613.jpg';
import championshipImg from '../assets/images/arena_championship_ring_1795936247993.jpg';
import darkGymImg from '../assets/images/arena_dark_gym_1795936250495.jpg';
import sunriseImg from '../assets/images/arena_sunrise_studio_1795936252826.jpg';
import type {
  ArenaTheme,
  BoxingMove,
  ComboDefinition,
  FighterStyleId,
  HeavyBagPhase,
  MoveId,
  StickAttackType,
  StructuredCamp,
  TacticsSignalType,
} from '../types/boxing';

export const BRAND_ASSETS = {
  logo: logoImg,
  cameraGuide: cameraGuideImg,
  arenas: {
    championship: {
      id: 'championship' as ArenaTheme,
      nameAr: 'حلبة البطولة',
      nameEn: 'Championship Ring',
      subtitleAr: 'إضاءة استادات احترافية وضباب درامي',
      subtitleEn: 'Overhead stadium beams & fight-night focus',
      image: championshipImg,
      fogColor: 0x070a0f,
      keyColor: 0xfff3e0,
      rimColor: 0xdc2626,
      hemiSky: 0x94a3b8,
      hemiGround: 0x18181b,
    },
    darkgym: {
      id: 'darkgym' as ArenaTheme,
      nameAr: 'نادي الملاكمة المظلم',
      nameEn: 'Underground Gym',
      subtitleAr: 'جدران طوب وإضاءة تنغستن دافئة',
      subtitleEn: 'Raw weathered brick & tungsten pendant glow',
      image: darkGymImg,
      fogColor: 0x0c0907,
      keyColor: 0xffd194,
      rimColor: 0xea580c,
      hemiSky: 0x78716c,
      hemiGround: 0x1c1917,
    },
    sunrise: {
      id: 'sunrise' as ArenaTheme,
      nameAr: 'استوديو الشروق',
      nameEn: 'Sunrise Studio',
      subtitleAr: 'إطلالة بانورامية وضوء صباحي ذهبي',
      subtitleEn: 'Golden-hour skyline & architectural slate floor',
      image: sunriseImg,
      fogColor: 0x131110,
      keyColor: 0xffe4b5,
      rimColor: 0xf59e0b,
      hemiSky: 0xfde68a,
      hemiGround: 0x27272a,
    },
  },
};

export const BOXING_MOVES: Record<Exclude<MoveId, 'idle'>, BoxingMove> = {
  jab: {
    id: 'jab',
    code: '1',
    nameAr: 'جاب مستقيم',
    nameEn: 'Jab',
    category: 'punch',
    durationMs: 420,
    tipAr: 'مد الذراع الأمامية بخط مستقيم مع تدوير القبضة وإبقاء اليد الخلفية لحماية الذقن.',
    tipEn: 'Snap the lead fist straight out, rotate knuckles over, and keep your rear hand glued to your jaw.',
    keyHint: '1',
  },
  cross: {
    id: 'cross',
    code: '2',
    nameAr: 'كروس خلفي',
    nameEn: 'Cross',
    category: 'punch',
    durationMs: 490,
    tipAr: 'أدر القدم الخلفية والورك بالكامل لتوليد قوة متفجرة على خط الوسط.',
    tipEn: 'Pivot your rear foot and drive your hip through to deliver maximum centerline power.',
    keyHint: '2',
  },
  lead_hook: {
    id: 'lead_hook',
    code: '3',
    nameAr: 'هوك أمامي',
    nameEn: 'Lead Hook',
    category: 'punch',
    durationMs: 520,
    tipAr: 'ارفع المرفق بمستوى الكتف بزاوية 90 درجة وأدر القدم الأمامية أثناء اللكمة.',
    tipEn: 'Keep the elbow tight at 90 degrees, pivot the lead foot, and whip through the target.',
    keyHint: '3',
  },
  rear_hook: {
    id: 'rear_hook',
    code: '4',
    nameAr: 'هوك خلفي',
    nameEn: 'Rear Hook',
    category: 'punch',
    durationMs: 540,
    tipAr: 'انقل وزنك للأمام مع التفاف الجذع بقوة واحمِ وجهك باليد الأمامية.',
    tipEn: 'Transfer weight forward with tight torso rotation while maintaining lead-hand guard.',
    keyHint: '4',
  },
  lead_uppercut: {
    id: 'lead_uppercut',
    code: '5',
    nameAr: 'أبركت أمامي',
    nameEn: 'Lead Uppercut',
    category: 'punch',
    durationMs: 540,
    tipAr: 'اهبط قليلاً بالركبتين ثم ادفع للأعلى نحو الذقن بزاوية صاعدة قصيرة.',
    tipEn: 'Dip slightly into the lead leg and drive upward through the chin without dropping your hand too low.',
    keyHint: '5',
  },
  rear_uppercut: {
    id: 'rear_uppercut',
    code: '6',
    nameAr: 'أبركت خلفي',
    nameEn: 'Rear Uppercut',
    category: 'punch',
    durationMs: 560,
    tipAr: 'اضغط بالقدم الخلفية وادفع الورك للأمام لرفع الكتف والقبضة بقوة عمودية.',
    tipEn: 'Drive from the rear ball of your foot, lifting the hip and snapping vertically through the guard.',
    keyHint: '6',
  },
  body_left: {
    id: 'body_left',
    code: '3B',
    nameAr: 'هوك جسم أمامي',
    nameEn: 'Lead Body Hook',
    category: 'body',
    durationMs: 540,
    tipAr: 'اخفض مستواك من الركبتين لا من الظهر، ووجّه الضربة للأضلاع والكبد.',
    tipEn: 'Change levels with your knees, not your waist, digging cleanly into the floating ribs.',
  },
  body_right: {
    id: 'body_right',
    code: '2B',
    nameAr: 'كروس جسم خلفي',
    nameEn: 'Rear Body Cross',
    category: 'body',
    durationMs: 520,
    tipAr: 'انزل بمستوى الورك مع توجيه الرأس خارج خط الهجوم المضاد.',
    tipEn: 'Drop your level cleanly and slip your head slightly offline while driving into the solar plexus.',
  },
  slip_left: {
    id: 'slip_left',
    code: 'SL',
    nameAr: 'انزلاق يسار',
    nameEn: 'Slip Left',
    category: 'defense',
    durationMs: 460,
    tipAr: 'أدر الكتف الأيمن للأمام وأخرج الرأس سنتيمترات عن خط اللكمة المستقيمة.',
    tipEn: 'Rotate the right shoulder forward to take your head just outside the incoming punch line.',
    keyHint: 'A',
  },
  slip_right: {
    id: 'slip_right',
    code: 'SR',
    nameAr: 'انزلاق يمين',
    nameEn: 'Slip Right',
    category: 'defense',
    durationMs: 460,
    tipAr: 'حوّل الوزن للقدم الخلفية لتكون جاهزاً فوراً لرد الكروس أو الهوك.',
    tipEn: 'Load your rear hip smoothly so you stay coiled for an instant cross counter.',
    keyHint: 'D',
  },
  roll_left: {
    id: 'roll_left',
    code: 'RL',
    nameAr: 'دحرجة يسار',
    nameEn: 'Roll Left',
    category: 'defense',
    durationMs: 580,
    tipAr: 'ارسم حرف U بركبتيك وأبقِ عينيك على الخصم والقفازين مرفوعين.',
    tipEn: 'Trace a compact U-shape with your knees while keeping eyes forward and hands high.',
    keyHint: 'S',
  },
  roll_right: {
    id: 'roll_right',
    code: 'RR',
    nameAr: 'دحرجة يمين',
    nameEn: 'Roll Right',
    category: 'defense',
    durationMs: 580,
    tipAr: 'انحنِ تحت الهوك القادم واصعد بزاوية مهيأة لرد الهجوم فوراً.',
    tipEn: 'Dip cleanly beneath the hook and rise loaded on the rear leg for a sharp counter.',
  },
  pull_back: {
    id: 'pull_back',
    code: 'PB',
    nameAr: 'سحب للخلف',
    nameEn: 'Pull Back',
    category: 'defense',
    durationMs: 480,
    tipAr: 'اسحب الجذع العلوي للخلف مع ثبات القدم الأمامية لإفشال اللكمة والرد بكروس.',
    tipEn: 'Lean back from the hips while staying balanced to make the shot miss by inches.',
    keyHint: 'W',
  },
  step_in: {
    id: 'step_in',
    code: 'SI',
    nameAr: 'خطوة دخول',
    nameEn: 'Step In',
    category: 'footwork',
    durationMs: 460,
    tipAr: 'تقدم بالقدم الأمامية أولاً ثم الخلفية مع الحفاظ على عرض الوقفة وتوازن الذقن.',
    tipEn: 'Drive off the rear foot and advance smoothly without crossing your feet.',
  },
  step_back: {
    id: 'step_back',
    code: 'SB',
    nameAr: 'خطوة تراجع',
    nameEn: 'Step Back',
    category: 'footwork',
    durationMs: 460,
    tipAr: 'ارجع بالقدم الخلفية أولاً لتخرج من مدى الخصم مع جاهزية الرد الفوري.',
    tipEn: 'Push off the lead foot first to exit range while keeping your base ready to fire.',
  },
  pivot_left: {
    id: 'pivot_left',
    code: 'PL',
    nameAr: 'دوران يسار',
    nameEn: 'Pivot Left',
    category: 'footwork',
    durationMs: 520,
    tipAr: 'ثبّت مشط القدم الأمامية وأدر القدم الخلفية لفتح زاوية هجوم جديدة.',
    tipEn: 'Anchor on the ball of your lead foot and swing your rear foot to cut a fresh angle.',
  },
  pivot_right: {
    id: 'pivot_right',
    code: 'PR',
    nameAr: 'دوران يمين',
    nameEn: 'Pivot Right',
    category: 'footwork',
    durationMs: 520,
    tipAr: 'اخرج من ضغط الزاوية بدوران سريع مع إبقاء الدفاع مغلقاً.',
    tipEn: 'Exit pressure cleanly with a tight check pivot while keeping your guard sealed.',
  },
};

export const MOVE_LIST: BoxingMove[] = Object.values(BOXING_MOVES);

/** All 18 clip slots for the Custom Video Fighter Studio (Idle + 17 moves) */
export const ALL_FIGHTER_SLOTS: {
  id: MoveId;
  code: string;
  nameAr: string;
  nameEn: string;
  group: 'stance' | 'punch' | 'body' | 'defense' | 'footwork';
}[] = [
  {
    id: 'idle',
    code: 'IDLE',
    nameAr: 'الوقفة القتالية (ثابت)',
    nameEn: 'Fighting Stance (Idle)',
    group: 'stance',
  },
  ...MOVE_LIST.map((m) => ({
    id: m.id as MoveId,
    code: m.code,
    nameAr: m.nameAr,
    nameEn: m.nameEn,
    group: m.category,
  })),
];

export const HEAD_DRILL_MOVES: Exclude<MoveId, 'idle'>[] = [
  'slip_left',
  'slip_right',
  'roll_left',
  'pull_back',
];

export const FOOT_DRILL_MOVES: Exclude<MoveId, 'idle'>[] = [
  'step_in',
  'step_back',
  'pivot_left',
  'pivot_right',
];

export const STICK_ATTACK_CATALOG: Record<
  StickAttackType,
  {
    nameAr: string;
    nameEn: string;
    dodgeAr: string;
    dodgeEn: string;
    speakDodgeAr: string;
    speakStrikeAr: string;
    speakStrikeEn: string;
    requiredDodge: 'slip_right' | 'slip_left' | 'roll_left' | 'pull_back';
    counterMove: Exclude<MoveId, 'idle'>;
    counterSide: 'left' | 'right';
  }
> = {
  jab: {
    nameAr: 'عصا جاب مستقيمة',
    nameEn: 'Jab Stick Thrust',
    dodgeAr: 'انزلق يمين (Slip R)',
    dodgeEn: 'Slip Right',
    speakDodgeAr: 'انزلاق يمين',
    speakStrikeAr: 'جاب',
    speakStrikeEn: 'Jab',
    requiredDodge: 'slip_right',
    counterMove: 'cross',
    counterSide: 'right',
  },
  cross: {
    nameAr: 'عصا كروس قوية',
    nameEn: 'Cross Stick Thrust',
    dodgeAr: 'انزلق يسار (Slip L)',
    dodgeEn: 'Slip Left',
    speakDodgeAr: 'انزلاق يسار',
    speakStrikeAr: 'كروس',
    speakStrikeEn: 'Cross',
    requiredDodge: 'slip_left',
    counterMove: 'lead_hook',
    counterSide: 'left',
  },
  lead_hook: {
    nameAr: 'عصا هوك أمامي',
    nameEn: 'Lead Hook Sweep',
    dodgeAr: 'انحنِ وتدحرج تحتها (Roll)',
    dodgeEn: 'Roll Under',
    speakDodgeAr: 'دحرجة',
    speakStrikeAr: 'هوك أمامي',
    speakStrikeEn: 'Left Hook',
    requiredDodge: 'roll_left',
    counterMove: 'cross',
    counterSide: 'right',
  },
  rear_hook: {
    nameAr: 'عصا هوك خلفي',
    nameEn: 'Rear Hook Sweep',
    dodgeAr: 'انحنِ وتدحرج تحتها (Roll)',
    dodgeEn: 'Roll Under',
    speakDodgeAr: 'دحرجة',
    speakStrikeAr: 'هوك خلفي',
    speakStrikeEn: 'Right Hook',
    requiredDodge: 'roll_left',
    counterMove: 'lead_hook',
    counterSide: 'left',
  },
  uppercut: {
    nameAr: 'عصا أبركت صاعدة',
    nameEn: 'Uppercut Stick Rise',
    dodgeAr: 'اسحب للخلف (Pull Back)',
    dodgeEn: 'Pull Back',
    speakDodgeAr: 'سحب للخلف',
    speakStrikeAr: 'أبركت',
    speakStrikeEn: 'Uppercut',
    requiredDodge: 'pull_back',
    counterMove: 'cross',
    counterSide: 'right',
  },
};

export const TACTICS_SIGNALS: Record<
  TacticsSignalType,
  {
    labelAr: string;
    labelEn: string;
    hintAr: string;
    hintEn: string;
    speakAr: string;
    speakEn: string;
    tone: 'green' | 'red' | 'yellow';
  }
> = {
  green_left: {
    labelAr: 'أخضر — اضرب الكف اليسار (1)',
    labelEn: 'GREEN — Hit Left Mitt (1)',
    hintAr: 'اضرب جاب / يسار فوراً!',
    hintEn: 'Snap left punch immediately!',
    speakAr: 'يسار، جاب',
    speakEn: 'Left, Jab',
    tone: 'green',
  },
  green_right: {
    labelAr: 'أخضر — اضرب الكف اليمين (2)',
    labelEn: 'GREEN — Hit Right Mitt (2)',
    hintAr: 'اضرب كروس / يمين فوراً!',
    hintEn: 'Fire right cross immediately!',
    speakAr: 'يمين، كروس',
    speakEn: 'Right, Cross',
    tone: 'green',
  },
  red_evade: {
    labelAr: 'أحمر — خدعة! تفادَ (Slip / Roll)',
    labelEn: 'RED — Feint! Evade Now',
    hintAr: 'لا تضرب — حرّك رأسك يميناً أو يساراً أو انحنِ!',
    hintEn: 'Do not punch — slip or roll out of the line!',
    speakAr: 'خدعة، تفادَ',
    speakEn: 'Feint, Evade',
    tone: 'red',
  },
  yellow_back: {
    labelAr: 'أصفر — تراجع للخلف (Pull / Step Back)',
    labelEn: 'YELLOW — Pull / Step Back',
    hintAr: 'اسحب جذعك أو تراجع خطوة للخلف!',
    hintEn: 'Pull back or step out of range!',
    speakAr: 'تراجع للخلف',
    speakEn: 'Pull Back',
    tone: 'yellow',
  },
};

export const HEAVY_BAG_PHASES: Record<
  HeavyBagPhase,
  {
    nameAr: string;
    nameEn: string;
    cueAr: string;
    cueEn: string;
    accentHex: string;
    accentNum: number;
    tempoMultiplier: number;
    combos: Exclude<MoveId, 'idle'>[][];
  }
> = {
  power: {
    nameAr: 'مرحلة القوة المتفجرة',
    nameEn: 'Power Phase',
    cueAr: 'أطلق كل لكمة بدوران ورك كامل وتنفس قوي عند الارتطام',
    cueEn: 'Sit down on every shot with full hip rotation and sharp exhale',
    accentHex: '#DC2626',
    accentNum: 0xdc2626,
    tempoMultiplier: 0.9,
    combos: [
      ['jab', 'cross', 'lead_hook'],
      ['cross', 'body_left', 'cross'],
      ['jab', 'rear_uppercut', 'lead_hook'],
    ],
  },
  speed: {
    nameAr: 'مرحلة السرعة الخاطفة',
    nameEn: 'Speed Flurry',
    cueAr: 'لكمات مستقيمة سريعة متصلة مع ارتداد فوري للذقن',
    cueEn: 'Snap rapid straight combinations with immediate retraction to guard',
    accentHex: '#F59E0B',
    accentNum: 0xf59e0b,
    tempoMultiplier: 1.25,
    combos: [
      ['jab', 'jab', 'cross'],
      ['jab', 'cross', 'jab', 'cross'],
      ['jab', 'cross', 'lead_hook', 'cross'],
    ],
  },
  volume: {
    nameAr: 'مرحلة الضغط المستمر',
    nameEn: 'Volume Work',
    cueAr: 'تنويع مستمر بين الرأس والجسم مع تغيير الزوايا',
    cueEn: 'Maintain steady workrate alternating high-low targets and angles',
    accentHex: '#38BDF8',
    accentNum: 0x38bdf8,
    tempoMultiplier: 1.05,
    combos: [
      ['jab', 'body_right', 'lead_hook', 'cross'],
      ['lead_hook', 'body_left', 'rear_uppercut', 'cross'],
      ['jab', 'cross', 'body_left', 'lead_hook'],
    ],
  },
  burnout: {
    nameAr: 'مرحلة الإنهاك الأخيرة',
    nameEn: 'Final Burnout',
    cueAr: 'أقصى سرعة وكثافة حتى رنين جرس النهاية!',
    cueEn: 'All-out high-tempo combinations until the final bell!',
    accentHex: '#EF4444',
    accentNum: 0xef4444,
    tempoMultiplier: 1.38,
    combos: [
      ['jab', 'cross', 'jab', 'cross', 'lead_hook', 'cross'],
      ['lead_uppercut', 'rear_uppercut', 'lead_hook', 'rear_hook'],
    ],
  },
};

type RawCombo = [string, string, 'beginner' | 'intermediate' | 'pro', Exclude<MoveId, 'idle'>[]];

const RAW_70_COMBOS: RawCombo[] = [
  ['#1 جاب - كروس - تراجع', '#1 Jab - Cross - Step Back', 'beginner', ['jab', 'cross', 'step_back']],
  ['#2 الأساس الذهبي 1-2', '#2 Classic 1-2 Straight', 'beginner', ['jab', 'cross']],
  ['#3 دبل جاب وكروس 1-1-2', '#3 Double Jab Cross', 'beginner', ['jab', 'jab', 'cross']],
  ['#4 الثلاثية الكلاسيكية 1-2-3', '#4 Classic 1-2-3 Hook', 'beginner', ['jab', 'cross', 'lead_hook']],
  ['#5 الرباعية السريعة 1-2-3-2', '#5 Four-Piece 1-2-3-2', 'beginner', ['jab', 'cross', 'lead_hook', 'cross']],
  ['#6 دخول سريع 1-2 وخروج', '#6 Step-In 1-2 Exit', 'beginner', ['step_in', 'jab', 'cross', 'step_back']],
  ['#7 جاب مزدوج وتراجع', '#7 Double Jab Exit', 'beginner', ['jab', 'jab', 'step_back']],
  ['#8 جاب - هوك أمامي 1-3', '#8 Jab Lead Hook 1-3', 'beginner', ['jab', 'lead_hook']],
  ['#9 جاب - هوك - كروس 1-3-2', '#9 Jab Hook Cross 1-3-2', 'beginner', ['jab', 'lead_hook', 'cross']],
  ['#10 ثلاثية الجاب والكروس 1-1-2-3', '#10 Triple Lead 1-1-2-3', 'beginner', ['jab', 'jab', 'cross', 'lead_hook']],
  ['#11 كروس - هوك - كروس 2-3-2', '#11 Power 2-3-2', 'beginner', ['cross', 'lead_hook', 'cross']],
  ['#12 جاب للرأس وكروس للجسم', '#12 High Jab Body Cross', 'beginner', ['jab', 'body_right']],
  ['#13 جاب - كروس - جسم 1-2-3B', '#13 1-2 Lead Body Hook', 'beginner', ['jab', 'cross', 'body_left']],
  ['#14 جاب - انزلاق يمين - كروس', '#14 Jab Slip R Cross', 'beginner', ['jab', 'slip_right', 'cross']],
  ['#15 جاب - كروس - انزلاق يسار', '#15 1-2 Slip Left', 'beginner', ['jab', 'cross', 'slip_left']],
  ['#16 دخول جاب ودوران يسار', '#16 Step-In Jab Pivot L', 'beginner', ['step_in', 'jab', 'pivot_left']],
  ['#17 جاب - أبركت خلفي 1-6', '#17 Jab Rear Uppercut', 'beginner', ['jab', 'rear_uppercut']],
  ['#18 جاب - كروس - أبركت 1-2-5', '#18 1-2 Lead Uppercut', 'beginner', ['jab', 'cross', 'lead_uppercut']],
  ['#19 كروس - هوك أمامي 2-3', '#19 Cross Lead Hook', 'beginner', ['cross', 'lead_hook']],
  ['#20 هوك أمامي - كروس 3-2', '#20 Lead Hook Cross', 'beginner', ['lead_hook', 'cross']],
  ['#21 جاب - تراجع - كروس', '#21 Jab Step-Back Cross', 'beginner', ['jab', 'step_back', 'cross']],
  ['#22 جاب - كروس - دحرجة يسار', '#22 1-2 Roll Left', 'beginner', ['jab', 'cross', 'roll_left']],
  ['#23 جاب - كروس - دحرجة يمين', '#23 1-2 Roll Right', 'beginner', ['jab', 'cross', 'roll_right']],
  ['#24 تفادي يسار ورد بكروس', '#24 Slip Left Cross Counter', 'intermediate', ['slip_left', 'cross', 'lead_hook']],
  ['#25 تفادي يمين ورد 2-3-2', '#25 Slip Right 2-3-2', 'intermediate', ['slip_right', 'cross', 'lead_hook', 'cross']],
  ['#26 تغيير مستوى جسم-رأس', '#26 Body-to-Head Mix', 'intermediate', ['jab', 'body_right', 'lead_hook', 'roll_left']],
  ['#27 ضربة الكبد الكلاسيكية', '#27 Liver Shot Special', 'intermediate', ['jab', 'cross', 'body_left', 'rear_hook']],
  ['#28 سلسلة الأبركت 1-6-3-2', '#28 Uppercut Chain 1-6-3-2', 'intermediate', ['jab', 'rear_uppercut', 'lead_hook', 'cross']],
  ['#29 دحرجة يسار ورد 3-2-دوران', '#29 Roll L 3-2 Pivot', 'intermediate', ['roll_left', 'lead_hook', 'cross', 'pivot_left']],
  ['#30 دحرجة يمين ورد 2-3-2', '#30 Roll R 2-3-2', 'intermediate', ['roll_right', 'cross', 'lead_hook', 'cross']],
  ['#31 فخ الهوك جسم ثم رأس', '#31 Double Hook Low-High', 'intermediate', ['jab', 'body_left', 'lead_hook', 'cross']],
  ['#32 سحب للخلف ورد كروس 2-3', '#32 Pull Counter 2-3', 'intermediate', ['pull_back', 'cross', 'lead_hook']],
  ['#33 دبل جاب - أبركت خلفي - هوك', '#33 Double Jab 6-3', 'intermediate', ['jab', 'jab', 'rear_uppercut', 'lead_hook']],
  ['#34 جاب - كروس - هوك - دوران', '#34 1-2-3 Pivot Left', 'intermediate', ['jab', 'cross', 'lead_hook', 'pivot_left']],
  ['#35 دخول - 1-2-3B - تراجع', '#35 Step-In 1-2 Body Exit', 'intermediate', ['step_in', 'jab', 'cross', 'body_left', 'step_back']],
  ['#36 جاب - انزلاق - جسم - رأس', '#36 Jab Slip Body Head', 'intermediate', ['jab', 'slip_left', 'body_left', 'lead_hook']],
  ['#37 كروس - أبركت أمامي - كروس', '#37 Cross 5-2 Trap', 'intermediate', ['cross', 'lead_uppercut', 'cross']],
  ['#38 هوك أمامي - هوك خلفي - جسم', '#38 Dual Hooks to Body', 'intermediate', ['lead_hook', 'rear_hook', 'body_left']],
  ['#39 جاب - هوك خلفي - هوك أمامي', '#39 1-4-3 Angle Strike', 'intermediate', ['jab', 'rear_hook', 'lead_hook']],
  ['#40 أبركت مزدوج وهوك 5-6-3', '#40 Double Uppercut Hook', 'intermediate', ['lead_uppercut', 'rear_uppercut', 'lead_hook']],
  ['#41 جاب جسم - كروس رأس - هوك', '#41 Low-High 3B-2-3', 'intermediate', ['body_left', 'cross', 'lead_hook']],
  ['#42 كروس جسم - هوك رأس - كروس', '#42 Body Cross Hook Cross', 'intermediate', ['body_right', 'lead_hook', 'cross']],
  ['#43 دبل جاب - تفادي - أبركت', '#43 Double Jab Slip Upper', 'intermediate', ['jab', 'jab', 'slip_right', 'rear_uppercut']],
  ['#44 جاب - كروس - سحب - كروس', '#44 1-2 Pull Back Cross', 'intermediate', ['jab', 'cross', 'pull_back', 'cross']],
  ['#45 هوك إيقاف ودوران يمين', '#45 Check Hook Pivot Right', 'intermediate', ['step_back', 'lead_hook', 'pivot_right']],
  ['#46 سلسلة 1-2-1-2 السريعة', '#46 Rapid 1-2-1-2 Flurry', 'intermediate', ['jab', 'cross', 'jab', 'cross']],
  ['#47 جاب - هوك - أبركت خلفي', '#47 1-3-6 Inside Combo', 'intermediate', ['jab', 'lead_hook', 'rear_uppercut']],
  ['#48 انزلاق يمين - أبركت - هوك', '#48 Slip R 6-3 Counter', 'intermediate', ['slip_right', 'rear_uppercut', 'lead_hook']],
  ['#49 انزلاق يسار - أبركت - كروس', '#49 Slip L 5-2 Counter', 'intermediate', ['slip_left', 'lead_uppercut', 'cross']],
  ['#50 سحب ورد احترافي وزاوية', '#50 Pull Counter & Pivot', 'pro', ['jab', 'pull_back', 'cross', 'lead_hook', 'pivot_left']],
  ['#51 هجوم بيكابو المتتابع', '#51 Peek-a-Boo Flurry', 'pro', ['slip_left', 'body_left', 'lead_uppercut', 'cross', 'lead_hook', 'roll_right']],
  ['#52 مناورة الملاكم الخارجي', '#52 Out-Boxer Angle Clinic', 'pro', ['jab', 'cross', 'slip_left', 'jab', 'pivot_left', 'cross']],
  ['#53 هوك إيقاف وهجمة مرتدة', '#53 Check Hook Counter', 'pro', ['step_back', 'lead_hook', 'pivot_right', 'cross', 'lead_hook']],
  ['#54 عاصفة البطولة السداسية', '#54 Championship Six-Piece', 'pro', ['jab', 'cross', 'lead_uppercut', 'rear_hook', 'body_left', 'cross']],
  ['#55 كسر الدفاع بالـ 1-2-5-4', '#55 Guard Breaker 1-2-5-4', 'pro', ['jab', 'cross', 'lead_uppercut', 'rear_hook']],
  ['#56 ضغط الزاوية جسم-جسم-رأس', '#56 Corner Pressure Body-Head', 'pro', ['step_in', 'body_left', 'body_right', 'lead_hook', 'cross']],
  ['#57 خدعة جاب ودحرجة وكونتر', '#57 Jab Roll Rip Counter', 'pro', ['jab', 'roll_left', 'lead_hook', 'cross', 'lead_hook']],
  ['#58 كمين الكاونتر المزدوج', '#58 Double Counter Ambush', 'pro', ['slip_right', 'cross', 'roll_left', 'lead_hook', 'rear_uppercut']],
  ['#59 تنويع مايك تايسون القريب', '#59 Inside Peek-a-Boo Hook', 'pro', ['slip_right', 'body_right', 'rear_uppercut', 'lead_hook', 'roll_left']],
  ['#60 فن المسافة لـ مايويذر', '#60 Pull-Counter Precision', 'pro', ['jab', 'body_right', 'pull_back', 'cross', 'pivot_right']],
  ['#61 موجة الكبد والذقن 1-2-3B-5-2', '#61 Liver-Chin Wave', 'pro', ['jab', 'cross', 'body_left', 'lead_uppercut', 'cross']],
  ['#62 دوران لوماتشينكو الهجومي', '#62 Angle Shift Flurry', 'pro', ['jab', 'jab', 'pivot_left', 'lead_hook', 'cross', 'lead_hook']],
  ['#63 السداسية المستقيمة السريعة', '#63 Six-Punch Speed Blitz', 'pro', ['jab', 'cross', 'jab', 'cross', 'lead_hook', 'cross']],
  ['#64 دخول وخروج تكتيكي كامل', '#64 Full In-Out Tactical', 'pro', ['step_in', 'jab', 'cross', 'lead_hook', 'step_back', 'cross']],
  ['#65 تفادي مزدوج وانفجار 3-6-3', '#65 Double Slip 3-6-3', 'pro', ['slip_left', 'slip_right', 'lead_hook', 'rear_uppercut', 'lead_hook']],
  ['#66 هجمة الكيس الثقيل الشاملة', '#66 Heavy Bag Crusher', 'pro', ['jab', 'cross', 'body_left', 'rear_hook', 'lead_uppercut', 'cross']],
  ['#67 ثلاثية الأبركت والهوك القريبة', '#67 Pocket Uppercut Storm', 'pro', ['lead_uppercut', 'rear_uppercut', 'lead_hook', 'rear_hook', 'roll_right']],
  ['#68 كمين الخطوة والدوران', '#68 Step-Trap Pivot Combo', 'pro', ['step_in', 'body_right', 'lead_hook', 'pivot_left', 'cross', 'step_back']],
  ['#69 فنش الجولة القاتل', '#69 Round Finisher Blitz', 'pro', ['jab', 'cross', 'lead_hook', 'rear_hook', 'lead_uppercut', 'cross']],
  ['#70 كومبو الأبطال الشامل', '#70 Grand Champion Sequence', 'pro', ['step_in', 'jab', 'cross', 'slip_right', 'body_left', 'lead_hook', 'pivot_left', 'cross']],
];

export const PRESET_COMBOS: ComboDefinition[] = RAW_70_COMBOS.map(
  ([nameAr, nameEn, level, moves], index) => ({
    id: `combo-${index + 1}`,
    nameAr,
    nameEn,
    level,
    moves,
  })
);

export const FIGHTER_STYLE_PROFILES: Record<
  FighterStyleId,
  {
    id: FighterStyleId;
    nameAr: string;
    nameEn: string;
    taglineAr: string;
    taglineEn: string;
    tempoMultiplier: number;
    signatureMoves: Exclude<MoveId, 'idle'>[];
  }
> = {
  balanced: {
    id: 'balanced',
    nameAr: 'متوازن (كلاسيكي)',
    nameEn: 'Balanced Pro',
    taglineAr: 'تنوع شامل بين اللكمات والدفاع وحركة القدمين',
    taglineEn: 'Full mix of punches, defense, and footwork',
    tempoMultiplier: 1.0,
    signatureMoves: [],
  },
  tyson: {
    id: 'tyson',
    nameAr: 'أسلوب تايسون (Peek-a-Boo)',
    nameEn: 'Tyson (Peek-a-Boo)',
    taglineAr: 'دحرجة وانزلاق متواصل مع هوك وجسم وأبركت متفجر',
    taglineEn: 'Explosive slips, rolls, body rips, hooks & uppercuts',
    tempoMultiplier: 1.12,
    signatureMoves: ['slip_left', 'slip_right', 'roll_left', 'roll_right', 'body_left', 'lead_uppercut', 'rear_uppercut', 'lead_hook'],
  },
  mayweather: {
    id: 'mayweather',
    nameAr: 'أسلوب مايويذر (Counter & Pull)',
    nameEn: 'Mayweather (Philly Shell)',
    taglineAr: 'سحب للخلف، جاب حاد، كروس مضاد وهوك إيقاف دقيق',
    taglineEn: 'Sharp jabs, pull-counters, check hooks & surgical timing',
    tempoMultiplier: 0.96,
    signatureMoves: ['pull_back', 'jab', 'cross', 'step_back', 'lead_hook', 'pivot_right'],
  },
  lomachenko: {
    id: 'lomachenko',
    nameAr: 'أسلوب لوماتشينكو (Angles & Pivots)',
    nameEn: 'Lomachenko (Angles)',
    taglineAr: 'دخول وخروج سريع، دوران زوايا وسلاسل إيقاعية متدفقة',
    taglineEn: 'Matrix pivots, step-ins, angle shifts & rhythmic flurries',
    tempoMultiplier: 1.08,
    signatureMoves: ['pivot_left', 'pivot_right', 'step_in', 'step_back', 'slip_left', 'jab'],
  },
  canelo: {
    id: 'canelo',
    nameAr: 'أسلوب كانيلو (Body Rip & Counter)',
    nameEn: 'Canelo (Body Rip & Counter)',
    taglineAr: 'انزلاق هادئ تحت الضغط، ضربات كبد ساحقة وهوك وكاونتر دقيق',
    taglineEn: 'Calm pocket slips, crushing liver hooks & surgical counters',
    tempoMultiplier: 0.98,
    signatureMoves: ['slip_left', 'slip_right', 'roll_left', 'body_left', 'body_right', 'lead_hook', 'rear_uppercut'],
  },
};

export function getCombosForStyle(
  combos: ComboDefinition[],
  style: FighterStyleId
): ComboDefinition[] {
  if (style === 'balanced') return combos;
  const sig = FIGHTER_STYLE_PROFILES[style].signatureMoves;
  const filtered = combos.filter((c) => c.moves.some((m) => sig.includes(m)));
  return filtered.length >= 6 ? filtered : combos;
}

export const STRUCTURED_CAMPS: StructuredCamp[] = [
  {
    id: 'camp-pro-5r',
    nameAr: 'معسكر النزال الكامل (5 جولات)',
    nameEn: 'Pro Fight Camp (5 Rounds)',
    descAr: 'يتدرج تلقائياً من الإحماء وحركة الرأس ← الكفوف ← العصا ← الكاونتر ← حرق الكيس الثقيل',
    descEn: 'Auto-progresses: Footwork Warmup -> Focus Mitts -> Sticks -> Counter -> Heavy Bag Burnout',
    level: 'pro',
    rounds: [
      {
        mode: 'headfoot',
        titleAr: 'الجولة 1: إحماء الرأس والقدمين',
        titleEn: 'Round 1: Head & Footwork Warmup',
        durationSec: 120,
        restDrillAr: 'استراحة نشطة: 20 ثانية قفز حبل خفيف أو جري في المكان',
        restDrillEn: 'Active Rest: 20s light jump rope or bounce in place',
      },
      {
        mode: 'mitts',
        titleAr: 'الجولة 2: كفوف السرعة والتوقيت',
        titleEn: 'Round 2: Focus Mitts Precision',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 15 عدة ضغط (Push-ups) أو بلانك',
        restDrillEn: 'Active Rest: 15 push-ups or 20s high plank',
      },
      {
        mode: 'sticks',
        titleAr: 'الجولة 3: عصا المدرب ورد الفعل',
        titleEn: 'Round 3: Sparring Sticks Reflex',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 20 ثانية شادو جاب سريع ورفع الركبتين',
        restDrillEn: 'Active Rest: 20s fast shadow jabs & high knees',
      },
      {
        mode: 'counter',
        titleAr: 'الجولة 4: تفادي ورد كاونتر فوري',
        titleEn: 'Round 4: Evade & Counter Clinic',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: تنفس عميق وهز الأكتاف قبل جولة الإنهاء',
        restDrillEn: 'Active Rest: Deep recovery breathing before burnout round',
      },
      {
        mode: 'heavybag',
        titleAr: 'الجولة 5: إنهاء حارق على الكيس الثقيل',
        titleEn: 'Round 5: Heavy Bag Burnout Finisher',
        durationSec: 180,
        restDrillAr: 'انتهى المعسكر! تمديد وإرخاء للذراعين والكتفين',
        restDrillEn: 'Camp complete! Stretch shoulders & cool down',
        heavyBagPhase: 'burnout',
      },
    ],
  },
  {
    id: 'camp-reflex-4r',
    nameAr: 'معسكر رد الفعل والدفاع (4 جولات)',
    nameEn: 'Defense & Counter Specialist (4 Rounds)',
    descAr: 'تركيز مكثف على العصا والخداع التكتيكي بالألوان والاسبارنج الحي ضد الذكاء الاصطناعي',
    descEn: 'Laser focus on Sticks, Tactics Feint colors, Counter mitts & Live AI Sparring',
    level: 'intermediate',
    rounds: [
      {
        mode: 'headfoot',
        titleAr: 'الجولة 1: رشاقة حركة الرأس',
        titleEn: 'Round 1: Slip & Roll Mastery',
        durationSec: 120,
        restDrillAr: 'استراحة نشطة: 20 ثانية قرفصاء سريعة (Squats)',
        restDrillEn: 'Active Rest: 20s bodyweight squats',
      },
      {
        mode: 'tactics',
        titleAr: 'الجولة 2: تكتيك الخداع البصري بالألوان',
        titleEn: 'Round 2: Color Feint & Decision',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 20 ثانية حركة قدمين دائرية',
        restDrillEn: 'Active Rest: 20s lateral footwork pivots',
      },
      {
        mode: 'counter',
        titleAr: 'الجولة 3: عصا + كف الكاونتر',
        titleEn: 'Round 3: Stick & Counter Mitt',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: تنفس بطيء وتركيز ذهني للاسبارنج',
        restDrillEn: 'Active Rest: Calm breathing before AI Sparring',
      },
      {
        mode: 'sparring',
        titleAr: 'الجولة 4: اسبارنج حي ضد الخصم AI',
        titleEn: 'Round 4: Live AI Sparring Bout',
        durationSec: 180,
        restDrillAr: 'أحسنت يا بطل! انتهى معسكر الدفاع',
        restDrillEn: 'Great fight! Defense camp complete',
      },
    ],
  },
  {
    id: 'camp-bag-4r',
    nameAr: 'معسكر حرق الكيس الثقيل (4 جولات)',
    nameEn: 'Heavy Bag Power & Burnout (4 Rounds)',
    descAr: 'مثالي للكيس الثقيل مع التبديل التلقائي بين القوة والسرعة والكثافة والحرق',
    descEn: 'Dedicated Heavy Bag progression across Power, Speed, Volume & Burnout',
    level: 'intermediate',
    rounds: [
      {
        mode: 'heavybag',
        titleAr: 'الجولة 1: قوة الارتطام والتقنية',
        titleEn: 'Round 1: Heavy Power Shots',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 20 ثانية بلانك (Plank)',
        restDrillEn: 'Active Rest: 20s core plank',
        heavyBagPhase: 'power',
      },
      {
        mode: 'heavybag',
        titleAr: 'الجولة 2: انفجار السرعة الخاطفة',
        titleEn: 'Round 2: Rapid Speed Flurries',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 20 ثانية قفز حبل أو جري بالمكان',
        restDrillEn: 'Active Rest: 20s jump rope',
        heavyBagPhase: 'speed',
      },
      {
        mode: 'heavybag',
        titleAr: 'الجولة 3: كثافة اللكمات المستمرة',
        titleEn: 'Round 3: Non-Stop Volume Pressure',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 15 عدة بطن أو تنفس عميق',
        restDrillEn: 'Active Rest: 15 crunches or recovery breaths',
        heavyBagPhase: 'volume',
      },
      {
        mode: 'heavybag',
        titleAr: 'الجولة 4: الحرق النهائي بلا توقف',
        titleEn: 'Round 4: Final All-Out Burnout',
        durationSec: 180,
        restDrillAr: 'اكتمل معسكر الكيس الثقيل!',
        restDrillEn: 'Heavy Bag camp complete!',
        heavyBagPhase: 'burnout',
      },
    ],
  },
  {
    id: 'camp-express-3r',
    nameAr: 'جلسة الشادو السريعة (10 دقائق)',
    nameEn: '10-Min Shadowboxing Express (3 Rounds)',
    descAr: 'حصة مركزة سريعة بدون أدوات في أي مكان: شادو بوكس + كومبوهات + اسبارنج خفيف',
    descEn: 'Zero-equipment express workout: Shadowboxing, Combos & AI Sparring',
    level: 'beginner',
    rounds: [
      {
        mode: 'shadow',
        titleAr: 'الجولة 1: ملاكمة ظل وإيقاع',
        titleEn: 'Round 1: Shadowboxing Rhythm',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 20 ثانية تفادي يمين ويسار سريع',
        restDrillEn: 'Active Rest: 20s continuous slips left & right',
      },
      {
        mode: 'combos',
        titleAr: 'الجولة 2: سلاسل الكومبو التكتيكية',
        titleEn: 'Round 2: Pro Combo Flows',
        durationSec: 150,
        restDrillAr: 'استراحة نشطة: 15 عدة قرفصاء سريعة',
        restDrillEn: 'Active Rest: 15 fast squats',
      },
      {
        mode: 'sparring',
        titleAr: 'الجولة 3: تحدي الاسبارنج الختامي',
        titleEn: 'Round 3: Final Sparring Challenge',
        durationSec: 150,
        restDrillAr: 'جلسة ممتازة! شارك بطاقة أدائك الآن',
        restDrillEn: 'Awesome session! Check your Fighter Card',
      },
    ],
  },
];
