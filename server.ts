import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeText(val: unknown, maxLen = 400): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  // 1. AI Corner Coach Between Rounds (Sparring & Multi-Round Sessions)
  app.post('/api/ai/corner-coach', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini API key is not configured on the server.',
      });
    }

    try {
      const body = req.body ?? {};
      const roundNumber = clampNum(body.roundNumber, 1, 20, 1);
      const archetype = sanitizeText(body.archetype, 40) || 'outboxer';
      const playerHits = clampNum(body.playerHits, 0, 999, 0);
      const oppHits = clampNum(body.oppHits, 0, 999, 0);
      const blocks = clampNum(body.blocks, 0, 999, 0);
      const dodges = clampNum(body.dodges, 0, 999, 0);
      const guardDrops = clampNum(body.guardDrops, 0, 999, 0);
      const playerRoundScore = clampNum(body.playerRoundScore, 7, 10, 10);
      const oppRoundScore = clampNum(body.oppRoundScore, 7, 10, 9);
      const topDodgeHabit = sanitizeText(body.topDodgeHabit, 32) || 'balanced';
      const topPunchHabit = sanitizeText(body.topPunchHabit, 32) || 'balanced';
      const feintsFallen = clampNum(body.feintsFallen, 0, 99, 0);

      const prompt = `You are a world-class boxing corner coach speaking between Round ${roundNumber} and Round ${roundNumber + 1} of a live sparring match.
Opponent style: ${archetype}.
Round ${roundNumber} stats:
- Player clean hits landed: ${playerHits}
- Opponent clean hits landed: ${oppHits}
- Player guard blocks: ${blocks}
- Player clean slips/rolls: ${dodges}
- Guard drops detected by camera: ${guardDrops}
- Player fell for opponent feints: ${feintsFallen}
- Judges round score: Player ${playerRoundScore} - Opponent ${oppRoundScore}
- Player most repeated dodge: ${topDodgeHabit}
- Player most repeated punch: ${topPunchHabit}

Give crisp, authentic corner-coach advice (max 2 short punchy sentences per field, ready to be spoken aloud by TTS) in BOTH natural Arabic and English, plus how the AI opponent should tactically adjust next round.`;

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adviceAr: { type: Type.STRING, description: 'Punchy Arabic corner advice (1-2 short sentences).' },
              adviceEn: { type: Type.STRING, description: 'Punchy English corner advice (1-2 short sentences).' },
              drillFocusAr: { type: Type.STRING, description: 'Short 4-7 word Arabic focus cue for next round.' },
              drillFocusEn: { type: Type.STRING, description: 'Short 4-7 word English focus cue for next round.' },
              aiAdjustmentAr: { type: Type.STRING, description: 'Short Arabic note on how opponent adapts next round.' },
              aiAdjustmentEn: { type: Type.STRING, description: 'Short English note on how opponent adapts next round.' },
              nextAggressionDelta: {
                type: Type.NUMBER,
                description: 'Adjustment to opponent pressure between -0.15 and 0.25.',
              },
            },
            required: [
              'adviceAr',
              'adviceEn',
              'drillFocusAr',
              'drillFocusEn',
              'aiAdjustmentAr',
              'aiAdjustmentEn',
              'nextAggressionDelta',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ source: 'gemini', data: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI corner coach request failed';
      console.error('[AI Corner Coach Error]', message);
      return res.status(502).json({ error: 'GEMINI_UPSTREAM_ERROR', message });
    }
  });

  // 2. Deep AI Post-Workout Session Analysis
  app.post('/api/ai/session-analysis', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini API key is not configured on the server.',
      });
    }

    try {
      const body = req.body ?? {};
      const mode = sanitizeText(body.mode, 32) || 'sparring';
      const durationSec = clampNum(body.durationSec, 10, 7200, 180);
      const strikes = clampNum(body.strikes, 0, 5000, 0);
      const dodges = clampNum(body.dodges, 0, 2000, 0);
      const hitsTaken = clampNum(body.hitsTaken, 0, 1000, 0);
      const accuracy = clampNum(body.accuracy, 0, 100, 80);
      const guardDrops = clampNum(body.guardDrops, 0, 200, 0);
      const bestReactionMs = body.bestReactionMs ? clampNum(body.bestReactionMs, 50, 3000, 400) : null;
      const caloriesKcal = clampNum(body.caloriesKcal, 0, 3000, 120);
      const punchBreakdown = body.punchBreakdown ?? {};
      const recentAvgStrikes = clampNum(body.recentAvgStrikes, 0, 5000, 0);

      const prompt = `You are an elite boxing performance analyst reviewing a completed training session.
Mode: ${mode}
Duration: ${durationSec}s
Total Strikes: ${strikes} (Recent average strikes: ${recentAvgStrikes})
Dodges: ${dodges}, Hits Taken: ${hitsTaken}, Defense Accuracy: ${accuracy}%
Guard Drops: ${guardDrops}, Best Reaction: ${bestReactionMs ? `${bestReactionMs}ms` : 'N/A'}
Calories: ${caloriesKcal} kcal
Punch Breakdown: Jab ${clampNum(punchBreakdown.jab, 0, 999, 0)}, Cross ${clampNum(punchBreakdown.cross, 0, 999, 0)}, Hooks ${clampNum(punchBreakdown.hook, 0, 999, 0)}, Uppercuts ${clampNum(punchBreakdown.uppercut, 0, 999, 0)}, Body ${clampNum(punchBreakdown.body, 0, 999, 0)}.

Return a concise, motivating, technically accurate boxing breakdown in BOTH Arabic and English.`;

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headlineAr: { type: Type.STRING },
              headlineEn: { type: Type.STRING },
              strengthAr: { type: Type.STRING },
              strengthEn: { type: Type.STRING },
              fixAr: { type: Type.STRING },
              fixEn: { type: Type.STRING },
              nextDrillAr: { type: Type.STRING },
              nextDrillEn: { type: Type.STRING },
            },
            required: [
              'headlineAr',
              'headlineEn',
              'strengthAr',
              'strengthEn',
              'fixAr',
              'fixEn',
              'nextDrillAr',
              'nextDrillEn',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ source: 'gemini', data: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI session analysis failed';
      console.error('[AI Session Analysis Error]', message);
      return res.status(502).json({ error: 'GEMINI_UPSTREAM_ERROR', message });
    }
  });

  // 3. AI Custom Boxing Workout Generator
  app.post('/api/ai/generate-workout', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini API key is not configured on the server.',
      });
    }

    try {
      const body = req.body ?? {};
      const goalPrompt = sanitizeText(body.goalPrompt, 360);
      if (!goalPrompt) {
        return res.status(400).json({ error: 'INVALID_INPUT', message: 'Please enter a training goal.' });
      }
      const minutes = clampNum(body.minutes, 6, 45, 15);
      const level = sanitizeText(body.level, 20) || 'intermediate';
      const stance = sanitizeText(body.stance, 20) || 'orthodox';

      const validModes = [
        'conditioning',
        'shadow',
        'mitts',
        'heavybag',
        'cobra',
        'doubleend',
        'speedbag',
        'slipbag',
        'sticks',
        'timingrope',
        'counter',
        'tactics',
        'reaction',
        'sparring',
        'headfoot',
        'combos',
      ];

      const roundCount = Math.max(3, Math.min(7, Math.round(minutes / 3.5)));

      const prompt = `You are a championship boxing head coach designing a tailored ${roundCount}-round boxing session (total ~${minutes} minutes) for a ${level} ${stance} boxer.
User's specific goal/request: "${goalPrompt}"

Allowed round modes (MUST use ONLY values from this exact list): ${validModes.join(', ')}.
Design a logical progression (warm-up -> technical/drill rounds -> intense sparring/finisher). Every round durationSec must be between 90 and 180 seconds. Provide bilingual Arabic & English titles and active rest drills.`;

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nameAr: { type: Type.STRING },
              nameEn: { type: Type.STRING },
              descAr: { type: Type.STRING },
              descEn: { type: Type.STRING },
              level: { type: Type.STRING },
              rounds: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    mode: { type: Type.STRING },
                    titleAr: { type: Type.STRING },
                    titleEn: { type: Type.STRING },
                    durationSec: { type: Type.INTEGER },
                    restDrillAr: { type: Type.STRING },
                    restDrillEn: { type: Type.STRING },
                  },
                  required: ['mode', 'titleAr', 'titleEn', 'durationSec', 'restDrillAr', 'restDrillEn'],
                },
              },
            },
            required: ['nameAr', 'nameEn', 'descAr', 'descEn', 'level', 'rounds'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const validSet = new Set(validModes);
      const safeRounds = Array.isArray(parsed.rounds)
        ? parsed.rounds.slice(0, 8).map((r: Record<string, unknown>, idx: number) => {
            const rawMode = String(r.mode || 'shadow');
            const mode = validSet.has(rawMode) ? rawMode : idx === 0 ? 'conditioning' : 'shadow';
            return {
              mode,
              titleAr: sanitizeText(r.titleAr, 90) || `جولة ${idx + 1}`,
              titleEn: sanitizeText(r.titleEn, 90) || `Round ${idx + 1}`,
              durationSec: clampNum(r.durationSec, 90, 210, 150),
              restDrillAr: sanitizeText(r.restDrillAr, 120) || 'تنفس عميق وحركة أكتاف',
              restDrillEn: sanitizeText(r.restDrillEn, 120) || 'Deep breathing & shoulder rolls',
            };
          })
        : [];

      const safeLevel =
        parsed.level === 'beginner' || parsed.level === 'pro' ? parsed.level : 'intermediate';

      return res.json({
        source: 'gemini',
        data: {
          id: `ai-camp-${Date.now()}`,
          nameAr: sanitizeText(parsed.nameAr, 90) || 'خطة تدريب مخصصة AI',
          nameEn: sanitizeText(parsed.nameEn, 90) || 'AI Custom Boxing Plan',
          descAr: sanitizeText(parsed.descAr, 180) || 'خطة مولّدة بالذكاء الاصطناعي حسب هدفك.',
          descEn: sanitizeText(parsed.descEn, 180) || 'AI-tailored boxing session for your goal.',
          level: safeLevel,
          rounds: safeRounds,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI workout generation failed';
      console.error('[AI Generate Workout Error]', message);
      return res.status(502).json({ error: 'GEMINI_UPSTREAM_ERROR', message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[RingPulse] Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('[RingPulse] Failed to start server:', err);
  process.exit(1);
});
