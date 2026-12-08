export type AudioCoachIntensity = 'steady' | 'sharp' | 'war';
export type AudioCoachFocus = 'all' | 'combos' | 'defense';

export interface AudioReactionCue {
  id: string;
  category: 'combo' | 'defense' | 'footwork' | 'flurry';
  code: string;
  speakAr: string;
  speakEn: string;
  titleAr: string;
  titleEn: string;
  urgent?: boolean;
}

export const AUDIO_INTENSITY_CONFIG: Record<
  AudioCoachIntensity,
  {
    nameAr: string;
    nameEn: string;
    minGapMs: number;
    maxGapMs: number;
    flurryScale: number;
  }
> = {
  steady: {
    nameAr: 'هادئ',
    nameEn: 'Steady',
    minGapMs: 2500,
    maxGapMs: 4200,
    flurryScale: 0.72,
  },
  sharp: {
    nameAr: 'متوازن',
    nameEn: 'Sharp',
    minGapMs: 1650,
    maxGapMs: 3000,
    flurryScale: 0.68,
  },
  war: {
    nameAr: 'ناري',
    nameEn: 'War',
    minGapMs: 1050,
    maxGapMs: 2050,
    flurryScale: 0.65,
  },
};

export const AUDIO_REACTION_CUES: AudioReactionCue[] = [
  // Crisp Corner-Style Punch Combos
  {
    id: 'c_1',
    category: 'combo',
    code: '1',
    speakAr: 'جاب!',
    speakEn: 'Jab!',
    titleAr: '1 — جاب سريع',
    titleEn: '1 — Snap Jab',
  },
  {
    id: 'c_11',
    category: 'combo',
    code: '1-1',
    speakAr: 'جاب مزدوج!',
    speakEn: 'Double jab!',
    titleAr: '1-1 — جاب مزدوج',
    titleEn: '1-1 — Double Jab',
  },
  {
    id: 'c_12',
    category: 'combo',
    code: '1-2',
    speakAr: 'واحد اثنين!',
    speakEn: 'One, two!',
    titleAr: '1-2 — جاب كروس',
    titleEn: '1-2 — Jab Cross',
  },
  {
    id: 'c_112',
    category: 'combo',
    code: '1-1-2',
    speakAr: 'واحد واحد اثنين!',
    speakEn: 'One, one, two!',
    titleAr: '1-1-2 — جابين وكروس',
    titleEn: '1-1-2 — Double Jab Cross',
  },
  {
    id: 'c_123',
    category: 'combo',
    code: '1-2-3',
    speakAr: 'واحد اثنين ثلاثة!',
    speakEn: 'One, two, three!',
    titleAr: '1-2-3 — جاب كروس هوك',
    titleEn: '1-2-3 — Jab Cross Hook',
  },
  {
    id: 'c_232',
    category: 'combo',
    code: '2-3-2',
    speakAr: 'اثنين ثلاثة اثنين!',
    speakEn: 'Two, three, two!',
    titleAr: '2-3-2 — كروس هوك كروس',
    titleEn: '2-3-2 — Cross Hook Cross',
  },
  {
    id: 'c_1232',
    category: 'combo',
    code: '1-2-3-2',
    speakAr: 'واحد اثنين ثلاثة اثنين!',
    speakEn: 'One, two, three, two!',
    titleAr: '1-2-3-2 — رباعية سريعة',
    titleEn: '1-2-3-2 — 4-Punch Combo',
  },
  {
    id: 'c_1252',
    category: 'combo',
    code: '1-2-5-2',
    speakAr: 'واحد اثنين خمسة اثنين!',
    speakEn: 'One, two, five, two!',
    titleAr: '1-2-5-2 — مستقيمات وأبركت',
    titleEn: '1-2-5-2 — Straight Uppercut Cross',
  },
  {
    id: 'c_3b3',
    category: 'combo',
    code: '3B-3',
    speakAr: 'ثلاثة جسم، ثلاثة رأس!',
    speakEn: 'Body hook, head hook!',
    titleAr: '3 جسم - 3 رأس',
    titleEn: 'Body Hook — Head Hook',
  },
  {
    id: 'c_123b',
    category: 'combo',
    code: '1-2-3B',
    speakAr: 'واحد اثنين، هوك جسم!',
    speakEn: 'One, two, liver shot!',
    titleAr: '1-2 — هوك جسم',
    titleEn: '1-2 — Liver Shot',
  },
  {
    id: 'c_632',
    category: 'combo',
    code: '6-3-2',
    speakAr: 'ستة ثلاثة اثنين!',
    speakEn: 'Six, three, two!',
    titleAr: '6-3-2 — أبركت هوك كروس',
    titleEn: '6-3-2 — Uppercut Hook Cross',
  },

  // Sudden Defense + Immediate Counter (Bas Rutten / Ringside Reaction)
  {
    id: 'd_slipl_2',
    category: 'defense',
    code: 'SLIP L → 2',
    speakAr: 'انزلق يسار، كروس!',
    speakEn: 'Slip left, cross!',
    titleAr: 'انزلاق يسار ← كروس فوري',
    titleEn: 'Slip Left → Cross Counter',
    urgent: true,
  },
  {
    id: 'd_slipr_32',
    category: 'defense',
    code: 'SLIP R → 3-2',
    speakAr: 'انزلق يمين، ثلاثة اثنين!',
    speakEn: 'Slip right, three two!',
    titleAr: 'انزلاق يمين ← هوك كروس',
    titleEn: 'Slip Right → Hook Cross',
    urgent: true,
  },
  {
    id: 'd_roll_3',
    category: 'defense',
    code: 'ROLL → 3-2',
    speakAr: 'دحرجة، ثلاثة اثنين!',
    speakEn: 'Roll under, three two!',
    titleAr: 'دحرجة سفلية ← 3-2',
    titleEn: 'Roll Under → 3-2 Counter',
    urgent: true,
  },
  {
    id: 'd_pull_2',
    category: 'defense',
    code: 'PULL → 2',
    speakAr: 'اسحب للخلف، كروس!',
    speakEn: 'Pull back, two!',
    titleAr: 'سحب للخلف ← كاونتر كروس',
    titleEn: 'Pull Counter → Cross',
    urgent: true,
  },
  {
    id: 'd_guard_23',
    category: 'defense',
    code: 'BLOCK → 2-3',
    speakAr: 'ارفع الجارد، اثنين ثلاثة!',
    speakEn: 'High guard, two three!',
    titleAr: 'جارد عالي ← 2-3',
    titleEn: 'High Guard → 2-3',
    urgent: true,
  },
  {
    id: 'd_roll_52',
    category: 'defense',
    code: 'DUCK → 5-2',
    speakAr: 'انخفض، خمسة اثنين!',
    speakEn: 'Duck, five two!',
    titleAr: 'انخفاض ← أبركت كروس',
    titleEn: 'Duck → Uppercut Cross',
    urgent: true,
  },

  // Footwork & Ring Angle Shifts
  {
    id: 'f_pivl',
    category: 'footwork',
    code: 'PIVOT L → 1-2',
    speakAr: 'دوران يسار، واحد اثنين!',
    speakEn: 'Pivot left, one two!',
    titleAr: 'دوران يسار ← 1-2',
    titleEn: 'Pivot Left → 1-2',
  },
  {
    id: 'f_pivr',
    category: 'footwork',
    code: 'PIVOT R → 2-3',
    speakAr: 'دوران يمين، اثنين ثلاثة!',
    speakEn: 'Pivot right, two three!',
    titleAr: 'دوران يمين ← 2-3',
    titleEn: 'Pivot Right → 2-3',
  },
  {
    id: 'f_stepout',
    category: 'footwork',
    code: '1-2 → OUT',
    speakAr: 'واحد اثنين واخرج!',
    speakEn: 'One two, step out!',
    titleAr: '1-2 ثم خطوة للخلف',
    titleEn: '1-2 then Step Out',
  },
  {
    id: 'f_stepin',
    category: 'footwork',
    code: 'IN → 3B-4B',
    speakAr: 'ادخل، جسم جسم واهرب!',
    speakEn: 'Step in, body body, out!',
    titleAr: 'دخول ← جسم جسم وخروج',
    titleEn: 'Step In → Body-Body Exit',
  },

  // Last-30s Championship Flurry Calls
  {
    id: 'fl_1212',
    category: 'flurry',
    code: '1-2-1-2!',
    speakAr: 'سريع، واحد اثنين واحد اثنين!',
    speakEn: 'Fast, one two one two!',
    titleAr: 'انفجار مستقيمات سريعة!',
    titleEn: 'Fast Straight Flurry!',
    urgent: true,
  },
  {
    id: 'fl_shoeshine',
    category: 'flurry',
    code: '5-6-5-6!',
    speakAr: 'أبركت متتالي، لا تتوقف!',
    speakEn: 'Shoe-shine uppercuts, go!',
    titleAr: 'سلسلة أبركت متتالية!',
    titleEn: 'Uppercut Flurry!',
    urgent: true,
  },
  {
    id: 'fl_power',
    category: 'flurry',
    code: '2-3-2-3!',
    speakAr: 'قوة! اثنين ثلاثة اثنين ثلاثة!',
    speakEn: 'Power! Two three two three!',
    titleAr: 'قوة قصوى 2-3-2-3!',
    titleEn: 'Max Power 2-3-2-3!',
    urgent: true,
  },
  {
    id: 'fl_nonstop',
    category: 'flurry',
    code: 'NON-STOP!',
    speakAr: 'ارفع السرعة، لا تتوقف!',
    speakEn: 'Pick it up, non-stop!',
    titleAr: 'أقصى سرعة حتى الجرس!',
    titleEn: 'Empty the Tank!',
    urgent: true,
  },
];

export function pickNextAudioCue(
  focus: AudioCoachFocus,
  isFinal30: boolean,
  lastId: string
): AudioReactionCue {
  const pool = AUDIO_REACTION_CUES.filter((c) => {
    if (isFinal30 && c.category === 'flurry') return true;
    if (!isFinal30 && c.category === 'flurry') return false;
    if (focus === 'combos') return c.category === 'combo';
    if (focus === 'defense') return c.category === 'defense' || c.category === 'footwork';
    return true;
  });

  // In final 30s, bias 45% toward high-urgency flurry cues
  const filtered =
    isFinal30 && Math.random() < 0.45
      ? AUDIO_REACTION_CUES.filter((c) => c.category === 'flurry')
      : pool;

  const candidates = filtered.filter((c) => c.id !== lastId);
  const finalPool = candidates.length > 0 ? candidates : AUDIO_REACTION_CUES;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}
