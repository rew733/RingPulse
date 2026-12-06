export type PoseModelTier = 'movenet' | 'lite' | 'full';

export type CalibrationStep =
  | 'idle'
  | 'ready'
  | 'guard'
  | 'left_punch'
  | 'right_punch'
  | 'review';

export interface ArmFrameSample {
  t: number;
  faceDist2D: number;
  armExt2D: number;
  elbow2D: number;
  forearmUp2D: number;
  handZoom: number;
  reach3D: number;
  elbow3D: number;
  fromNoseVel2D: number;
  relSpeed2D: number;
  headSyncRatio: number;
}

export interface PersonalMotionModel {
  version: 1;
  createdAt: number;
  guardSampleCount: number;
  leftPunchCount: number;
  rightPunchCount: number;
  separationScore: number; // 0..100 honest statistical separation
  guardMean: number[];
  guardStd: number[];
  guardP98: number[];
  guardPrototypes: number[][];
  leftPunchMean: number[];
  leftPunchPrototypes: number[][];
  rightPunchMean: number[];
  rightPunchPrototypes: number[][];
}

export interface TemporalClassificationResult {
  isPunch: boolean;
  probability: number;
  inGuardEnvelope: boolean;
  dGuard: number;
  dPunch: number;
}

const MODEL_STORAGE_KEY = 'ringpulse_personal_motion_model_v1';
const TIER_STORAGE_KEY = 'ringpulse_pose_model_tier_v1';

export const TEMPORAL_WINDOW_SIZE = 6;
export const FEATURE_DIM = 14;

// Emphasizes real 2D face separation, forearm unfolding, bare-hand lens zoom,
// and headSyncRatio (hands moving away from nose vs moving WITH nose in High Guard)
const FEATURE_WEIGHTS: readonly number[] = [
  1.30, // [0] curFaceDist
  1.35, // [1] maxFaceDist
  1.50, // [2] deltaFaceDist
  1.00, // [3] curArmExt
  1.10, // [4] maxArmExt
  1.20, // [5] deltaArmExt
  1.25, // [6] maxElbow2DNorm
  1.25, // [7] deltaElbow2DNorm
  1.35, // [8] forearmDrop
  1.35, // [9] maxHandZoom
  1.25, // [10] deltaHandZoom
  0.85, // [11] maxReach3D
  1.45, // [12] topVelFromNose
  1.65, // [13] topHeadSync
];

// Minimum floor for per-feature std so constant resting features never divide by ~0
const MIN_STD: readonly number[] = [
  0.07, 0.07, 0.06, 0.07, 0.07, 0.06, 0.08, 0.07, 0.06, 0.08, 0.07, 0.08, 0.16, 0.16,
];

export function loadPoseModelTier(): PoseModelTier {
  try {
    const raw = localStorage.getItem(TIER_STORAGE_KEY);
    if (raw === 'movenet' || raw === 'lite' || raw === 'full') return raw;
  } catch {
    // ignore
  }
  return 'movenet';
}

export function savePoseModelTier(tier: PoseModelTier): void {
  try {
    localStorage.setItem(TIER_STORAGE_KEY, tier);
  } catch {
    // ignore
  }
}

export function loadPersonalMotionModel(): PersonalMotionModel | null {
  try {
    const raw = localStorage.getItem(MODEL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersonalMotionModel;
    if (
      parsed &&
      parsed.version === 1 &&
      Array.isArray(parsed.guardMean) &&
      parsed.guardMean.length === FEATURE_DIM &&
      Array.isArray(parsed.guardP98) &&
      parsed.guardP98.length === FEATURE_DIM &&
      Array.isArray(parsed.leftPunchPrototypes) &&
      parsed.leftPunchPrototypes.length > 0 &&
      Array.isArray(parsed.rightPunchPrototypes) &&
      parsed.rightPunchPrototypes.length > 0
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function savePersonalMotionModel(model: PersonalMotionModel): void {
  try {
    localStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(model));
  } catch {
    // ignore
  }
}

export function clearPersonalMotionModel(): void {
  try {
    localStorage.removeItem(MODEL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Extracts a 14-dimensional Temporal Motion Vector from the rolling 10-frame (~300ms) arm buffer.
 * Captures the FULL motion arc (separation delta, elbow unfolding, forearm drop, bare-hand zoom,
 * and head-sync independence) instead of reacting to single-frame landmark jitter.
 */
export function buildTemporalFeatureVector(buf: ArmFrameSample[]): number[] | null {
  if (buf.length < 3) return null;
  const last = buf[buf.length - 1];

  let minFace = Infinity;
  let maxFace = -Infinity;
  let minArm = Infinity;
  let maxArm = -Infinity;
  let minElbow = Infinity;
  let maxElbow = -Infinity;
  let maxForearmUp = -Infinity;
  let minZoom = Infinity;
  let maxZoom = -Infinity;
  let maxReach3D = -Infinity;

  let topVel1 = 0;
  let topVel2 = 0;
  let topSync1 = 0;
  let topSync2 = 0;

  for (let i = 0; i < buf.length; i++) {
    const s = buf[i];
    if (s.faceDist2D < minFace) minFace = s.faceDist2D;
    if (s.faceDist2D > maxFace) maxFace = s.faceDist2D;
    if (s.armExt2D < minArm) minArm = s.armExt2D;
    if (s.armExt2D > maxArm) maxArm = s.armExt2D;
    if (s.elbow2D < minElbow) minElbow = s.elbow2D;
    if (s.elbow2D > maxElbow) maxElbow = s.elbow2D;
    if (s.forearmUp2D > maxForearmUp) maxForearmUp = s.forearmUp2D;
    if (s.handZoom < minZoom) minZoom = s.handZoom;
    if (s.handZoom > maxZoom) maxZoom = s.handZoom;
    if (s.reach3D > maxReach3D) maxReach3D = s.reach3D;

    if (s.fromNoseVel2D >= topVel1) {
      topVel2 = topVel1;
      topVel1 = s.fromNoseVel2D;
    } else if (s.fromNoseVel2D > topVel2) {
      topVel2 = s.fromNoseVel2D;
    }

    if (s.headSyncRatio >= topSync1) {
      topSync2 = topSync1;
      topSync1 = s.headSyncRatio;
    } else if (s.headSyncRatio > topSync2) {
      topSync2 = s.headSyncRatio;
    }
  }

  return [
    last.faceDist2D,
    maxFace,
    Math.max(0, maxFace - minFace),
    last.armExt2D,
    maxArm,
    Math.max(0, maxArm - minArm),
    Math.max(0, Math.min(1.2, (maxElbow - 60) / 120)),
    Math.max(0, (maxElbow - minElbow) / 120),
    Math.max(0, maxForearmUp - last.forearmUp2D),
    maxZoom,
    Math.max(0, maxZoom - minZoom),
    maxReach3D,
    Math.min(2.5, (topVel1 + topVel2) * 0.5 / 4.0),
    Math.min(2.5, (topSync1 + topSync2) * 0.5 / 4.0),
  ];
}

function weightedDist(a: number[], b: number[], std: number[]): number {
  let sumSq = 0;
  let wSum = 0;
  for (let i = 0; i < FEATURE_DIM; i++) {
    const w = FEATURE_WEIGHTS[i];
    const diff = (a[i] - b[i]) / Math.max(MIN_STD[i], std[i]);
    sumSq += w * diff * diff;
    wSum += w;
  }
  return Math.sqrt(sumSq / wSum);
}

function computeStats(vectors: number[][]): {
  mean: number[];
  std: number[];
  p98: number[];
} {
  const n = Math.max(1, vectors.length);
  const mean = new Array<number>(FEATURE_DIM).fill(0);
  const std = new Array<number>(FEATURE_DIM).fill(0);
  const p98 = new Array<number>(FEATURE_DIM).fill(0);

  for (let i = 0; i < vectors.length; i++) {
    const v = vectors[i];
    for (let d = 0; d < FEATURE_DIM; d++) mean[d] += v[d];
  }
  for (let d = 0; d < FEATURE_DIM; d++) mean[d] /= n;

  for (let i = 0; i < vectors.length; i++) {
    const v = vectors[i];
    for (let d = 0; d < FEATURE_DIM; d++) {
      const diff = v[d] - mean[d];
      std[d] += diff * diff;
    }
  }
  for (let d = 0; d < FEATURE_DIM; d++) {
    std[d] = Math.max(MIN_STD[d], Math.sqrt(std[d] / n));
  }

  for (let d = 0; d < FEATURE_DIM; d++) {
    const col = vectors.map((v) => v[d]).sort((a, b) => a - b);
    const idx = Math.min(col.length - 1, Math.floor(col.length * 0.98));
    p98[d] = col[idx] ?? mean[d];
  }

  return { mean, std, p98 };
}

/**
 * Selects up to `maxCount` diverse prototype vectors via farthest-point sampling
 * so the saved model stays tiny in localStorage while preserving varied stances & punch angles.
 */
function selectDiversePrototypes(
  vectors: number[][],
  std: number[],
  maxCount: number
): number[][] {
  if (vectors.length <= maxCount) return vectors.map((v) => v.slice());
  const selected: number[][] = [vectors[0].slice()];
  const used = new Set<number>([0]);

  while (selected.length < maxCount) {
    let bestIdx = -1;
    let bestMinDist = -1;
    for (let i = 0; i < vectors.length; i++) {
      if (used.has(i)) continue;
      let minDist = Infinity;
      for (let j = 0; j < selected.length; j++) {
        const d = weightedDist(vectors[i], selected[j], std);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    used.add(bestIdx);
    selected.push(vectors[bestIdx].slice());
  }

  return selected;
}

/**
 * Scores how strongly a raw recorded window stands out ABOVE the user's moving High Guard.
 * Used during calibration to isolate the actual punch apexes from resting frames between punches.
 */
function punchSalienceAboveGuard(v: number[], guardMean: number[], guardStd: number[]): number {
  let score = 0;
  let wSum = 0;
  for (let d = 0; d < FEATURE_DIM; d++) {
    // Only count POSITIVE excursions above the guard mean along punch axes
    const z = Math.max(0, (v[d] - guardMean[d]) / Math.max(MIN_STD[d], guardStd[d]));
    score += FEATURE_WEIGHTS[d] * Math.min(4.5, z);
    wSum += FEATURE_WEIGHTS[d];
  }
  return score / wSum;
}

function extractPunchPeakWindows(
  rawWindows: number[][],
  guardMean: number[],
  guardStd: number[]
): { peaks: number[][]; estimatedPunches: number } {
  if (rawWindows.length === 0) return { peaks: [], estimatedPunches: 0 };

  const scores = rawWindows.map((w) => punchSalienceAboveGuard(w, guardMean, guardStd));
  const sorted = [...scores].sort((a, b) => a - b);
  const p70 = sorted[Math.floor(sorted.length * 0.70)] ?? 0.6;
  const peakFloor = Math.max(0.52, p70 * 0.92);

  // Local maxima with minimum separation of 5 frames (~180ms)
  const localPeakIndices: number[] = [];
  for (let i = 1; i < scores.length - 1; i++) {
    if (
      scores[i] >= peakFloor &&
      scores[i] >= scores[i - 1] &&
      scores[i] >= scores[i + 1]
    ) {
      if (
        localPeakIndices.length === 0 ||
        i - localPeakIndices[localPeakIndices.length - 1] >= 5
      ) {
        localPeakIndices.push(i);
      } else if (scores[i] > scores[localPeakIndices[localPeakIndices.length - 1]]) {
        localPeakIndices[localPeakIndices.length - 1] = i;
      }
    }
  }

  // Gather peak frames + their immediate top neighbors for robust temporal coverage
  const candidateVectors: number[][] = [];
  for (const idx of localPeakIndices) {
    candidateVectors.push(rawWindows[idx]);
    if (idx > 0 && scores[idx - 1] >= peakFloor * 0.85) {
      candidateVectors.push(rawWindows[idx - 1]);
    }
    if (idx + 1 < rawWindows.length && scores[idx + 1] >= peakFloor * 0.85) {
      candidateVectors.push(rawWindows[idx + 1]);
    }
  }

  // Fallback if peaks were broad plateaus: take top 20% highest-salience frames
  if (candidateVectors.length < 4) {
    const indexed = scores.map((s, idx) => ({ s, idx })).sort((a, b) => b.s - a.s);
    const take = Math.min(12, Math.max(4, Math.floor(rawWindows.length * 0.22)));
    for (let i = 0; i < take && i < indexed.length; i++) {
      if (indexed[i].s > 0.32) {
        candidateVectors.push(rawWindows[indexed[i].idx]);
      }
    }
  }

  const prototypes = selectDiversePrototypes(candidateVectors, guardStd, 16);
  return {
    peaks: prototypes,
    estimatedPunches: Math.max(localPeakIndices.length, candidateVectors.length > 0 ? 1 : 0),
  };
}

/**
 * Trains the user's personalized on-device Temporal Motion Model from the 15-second calibration recording.
 */
export function trainPersonalMotionModel(
  guardWindows: number[][],
  leftRawWindows: number[][],
  rightRawWindows: number[][]
): PersonalMotionModel | null {
  if (guardWindows.length < 12 || leftRawWindows.length < 8 || rightRawWindows.length < 8) {
    return null;
  }

  const guardStats = computeStats(guardWindows);
  const guardPrototypes = selectDiversePrototypes(guardWindows, guardStats.std, 20);

  const leftExtracted = extractPunchPeakWindows(leftRawWindows, guardStats.mean, guardStats.std);
  const rightExtracted = extractPunchPeakWindows(rightRawWindows, guardStats.mean, guardStats.std);

  if (leftExtracted.peaks.length === 0 || rightExtracted.peaks.length === 0) {
    return null;
  }

  const leftStats = computeStats(leftExtracted.peaks);
  const rightStats = computeStats(rightExtracted.peaks);

  // Measure real statistical separation between learned punch prototypes and moving High Guard
  let sepSum = 0;
  let sepCount = 0;
  const checkSide = (prototypes: number[][], mean: number[]) => {
    for (const p of prototypes) {
      const dG = weightedDist(p, guardStats.mean, guardStats.std);
      const dP = weightedDist(p, mean, guardStats.std);
      const ratio = dG / Math.max(0.05, dG + dP);
      sepSum += ratio;
      sepCount += 1;
    }
  };
  checkSide(leftExtracted.peaks, leftStats.mean);
  checkSide(rightExtracted.peaks, rightStats.mean);

  // Map raw ratio (~0.5..0.95) honestly into a 0..100 separation clarity score
  const avgRatio = sepCount > 0 ? sepSum / sepCount : 0.5;
  const separationScore = Math.round(
    Math.max(15, Math.min(99, ((avgRatio - 0.45) / 0.45) * 100))
  );

  return {
    version: 1,
    createdAt: Date.now(),
    guardSampleCount: guardWindows.length,
    leftPunchCount: leftExtracted.estimatedPunches,
    rightPunchCount: rightExtracted.estimatedPunches,
    separationScore,
    guardMean: guardStats.mean,
    guardStd: guardStats.std,
    guardP98: guardStats.p98,
    guardPrototypes,
    leftPunchMean: leftStats.mean,
    leftPunchPrototypes: leftExtracted.peaks,
    rightPunchMean: rightStats.mean,
    rightPunchPrototypes: rightExtracted.peaks,
  };
}

function nearestKMeanDist(
  x: number[],
  prototypes: number[][],
  std: number[],
  k = 3
): number {
  if (prototypes.length === 0) return 99;
  const dists: number[] = new Array(prototypes.length);
  for (let i = 0; i < prototypes.length; i++) {
    dists[i] = weightedDist(x, prototypes[i], std);
  }
  dists.sort((a, b) => a - b);
  const take = Math.min(k, dists.length);
  let sum = 0;
  for (let i = 0; i < take; i++) sum += dists[i];
  return sum / take;
}

/**
 * Classifies a live 14D temporal window against the user's learned moving-guard & punch clusters.
 * Enforces an empirical ceiling derived from the user's OWN recorded High-Guard slips/ducks!
 */
export function classifyTemporalWindow(
  model: PersonalMotionModel,
  side: 'left' | 'right',
  x: number[],
  headMovingFast: boolean
): TemporalClassificationResult {
  const std = model.guardStd;
  const p98 = model.guardP98;

  // Empirical Moving-Guard Envelope Gate:
  // At least ONE real physical punch axis must exceed THIS user's recorded moving-guard p98 ceiling!
  const faceBreak =
    x[0] > Math.max(0.56, p98[0] + 0.07) && x[2] > Math.max(0.11, p98[2] * 0.80);
  const elbowBreak =
    x[6] > Math.max(0.28, p98[6] + 0.11) && x[1] > Math.max(0.54, p98[1] + 0.04);
  const lensBreak =
    x[9] > Math.max(1.24, p98[9] + 0.08) &&
    x[8] > Math.max(0.07, p98[8] + 0.03) &&
    x[11] > 0.65;
  const velocityIndependentOfHead =
    x[13] > Math.max(0.22, p98[13] * 0.85) || lensBreak;

  const punchMean = side === 'left' ? model.leftPunchMean : model.rightPunchMean;
  const punchPrototypes =
    side === 'left' ? model.leftPunchPrototypes : model.rightPunchPrototypes;

  const dGuard =
    0.45 * weightedDist(x, model.guardMean, std) +
    0.55 * nearestKMeanDist(x, model.guardPrototypes, std, 3);
  const dPunch =
    0.40 * weightedDist(x, punchMean, std) +
    0.60 * nearestKMeanDist(x, punchPrototypes, std, 3);

  const exceedsGuardCeiling = (faceBreak || elbowBreak || lensBreak) && velocityIndependentOfHead;
  if (!exceedsGuardCeiling) {
    return {
      isPunch: false,
      probability: 0.08,
      inGuardEnvelope: true,
      dGuard,
      dPunch,
    };
  }

  // Margin-biased logistic probability favoring guard when head is whipping rapidly
  const marginBias = headMovingFast ? 0.38 : 0.14;
  const logit = (dGuard - dPunch - marginBias) * 1.45;
  const probability = 1 / (1 + Math.exp(-Math.max(-8, Math.min(8, logit))));

  // Also ensure the sample isn't far off in outer-space noise (must resemble user's punches)
  const threshold = headMovingFast ? 0.72 : 0.62;
  const isPunch = probability >= threshold && dPunch < Math.max(2.35, dGuard * 0.94);

  return {
    isPunch,
    probability,
    inGuardEnvelope: false,
    dGuard,
    dPunch,
  };
}
