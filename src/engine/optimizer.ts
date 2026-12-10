import {
  EFFORT_META,
  EffortLevel,
  LeafCriterion,
  MainGroup,
  RubricConfig,
  SubGroup,
} from '../data/hustRubric2026';

export interface SubGroupScoreSummary {
  subGroupId: string;
  rawScore: number;
  cappedScore: number;
  maxPoints: number;
  overflow: number;
  remainingRoom: number;
  isFull: boolean;
}

export interface GroupScoreSummary {
  groupId: string;
  rawSubSum: number;
  cappedScore: number;
  maxPoints: number;
  overflow: number;
  remainingRoom: number;
  isFull: boolean;
  subGroups: Record<string, SubGroupScoreSummary>;
}

export interface ScoreEvaluation {
  totalRaw: number;
  totalCapped: number;
  totalMax: number;
  rank: RankInfo;
  groups: Record<string, GroupScoreSummary>;
}

export interface RankInfo {
  label: 'Xuất sắc' | 'Tốt' | 'Khá' | 'Trung bình' | 'Yếu';
  minScore: number;
  tone: 'excellent' | 'good' | 'fair' | 'average' | 'low';
}

export interface OptimizationConstraints {
  targetScore: number; // e.g., 80, 90, 100
  excludeGpaDependent: boolean;
  maxEffort: EffortLevel; // filter out items harder than this
}

export interface OptimizationStep {
  criterion: LeafCriterion;
  groupId: string;
  groupCode: string;
  groupShortTitle: string;
  subGroupId: string;
  subGroupCode: string;
  subGroupTitle: string;
  currentScore: number;
  suggestedTargetScore: number;
  rawGain: number;
  effectiveGain: number;
  wastedPoints: number;
  roi: number;
  reason: string;
}

export interface OptimizationResult {
  currentEvaluation: ScoreEvaluation;
  projectedEvaluation: ScoreEvaluation;
  maxPossibleWithFilters: number;
  steps: OptimizationStep[];
  saturatedGroups: MainGroup[];
  saturatedSubGroups: Array<{ group: MainGroup; subGroup: SubGroup }>;
  gapToTarget: number;
  isTargetReachable: boolean;
}

const EFFORT_RANK: Record<EffortLevel, number> = {
  quick: 1,
  medium: 2,
  hard: 3,
  longterm: 4,
};

export function getRank(score: number): RankInfo {
  if (score >= 90) return { label: 'Xuất sắc', minScore: 90, tone: 'excellent' };
  if (score >= 80) return { label: 'Tốt', minScore: 80, tone: 'good' };
  if (score >= 65) return { label: 'Khá', minScore: 65, tone: 'fair' };
  if (score >= 50) return { label: 'Trung bình', minScore: 50, tone: 'average' };
  return { label: 'Yếu', minScore: 0, tone: 'low' };
}

export function evaluateScores(
  rubric: RubricConfig,
  scores: Record<string, number>,
): ScoreEvaluation {
  const groups: Record<string, GroupScoreSummary> = {};
  let totalRaw = 0;

  for (const group of rubric.groups) {
    const subGroups: Record<string, SubGroupScoreSummary> = {};
    let rawSubSum = 0;

    for (const sub of group.subGroups) {
      let rawLeafSum = 0;
      for (const item of sub.criteria) {
        const val = Math.max(0, Math.min(item.maxPoints, scores[item.id] ?? 0));
        rawLeafSum += val;
      }
      const cappedSub = Math.min(sub.maxPoints, rawLeafSum);
      subGroups[sub.id] = {
        subGroupId: sub.id,
        rawScore: rawLeafSum,
        cappedScore: cappedSub,
        maxPoints: sub.maxPoints,
        overflow: Math.max(0, rawLeafSum - sub.maxPoints),
        remainingRoom: Math.max(0, sub.maxPoints - cappedSub),
        isFull: cappedSub >= sub.maxPoints,
      };
      rawSubSum += cappedSub;
    }

    const cappedGroup = Math.min(group.maxPoints, rawSubSum);
    groups[group.id] = {
      groupId: group.id,
      rawSubSum,
      cappedScore: cappedGroup,
      maxPoints: group.maxPoints,
      overflow: Math.max(0, rawSubSum - group.maxPoints),
      remainingRoom: Math.max(0, group.maxPoints - cappedGroup),
      isFull: cappedGroup >= group.maxPoints,
      subGroups,
    };
    totalRaw += cappedGroup;
  }

  const totalCapped = Math.min(rubric.totalMax, totalRaw);

  return {
    totalRaw,
    totalCapped,
    totalMax: rubric.totalMax,
    rank: getRank(totalCapped),
    groups,
  };
}

/**
 * Greedy marginal-ROI solver respecting 2-level hierarchical caps:
 * Level 1: leaf <= leaf.maxPoints, sum(subGroup) <= subGroup.maxPoints
 * Level 2: sum(group.subGroups) <= group.maxPoints, total <= rubric.totalMax
 */
export function optimizePlan(
  rubric: RubricConfig,
  currentScores: Record<string, number>,
  constraints: OptimizationConstraints,
): OptimizationResult {
  const currentEvaluation = evaluateScores(rubric, currentScores);
  const workingScores: Record<string, number> = { ...currentScores };
  const steps: OptimizationStep[] = [];
  const usedIds = new Set<string>();

  const maxEffortRank = EFFORT_RANK[constraints.maxEffort];

  const saturatedGroups: MainGroup[] = [];
  const saturatedSubGroups: Array<{ group: MainGroup; subGroup: SubGroup }> = [];

  for (const group of rubric.groups) {
    const gEval = currentEvaluation.groups[group.id];
    if (gEval.isFull) {
      saturatedGroups.push(group);
    } else {
      for (const sub of group.subGroups) {
        if (gEval.subGroups[sub.id].isFull) {
          saturatedSubGroups.push({ group, subGroup: sub });
        }
      }
    }
  }

  // Iteratively pick the single highest-ROI available criterion until target or max reached
  while (true) {
    const evalNow = evaluateScores(rubric, workingScores);
    if (evalNow.totalCapped >= constraints.targetScore || evalNow.totalCapped >= rubric.totalMax) {
      break;
    }

    let bestCandidate: OptimizationStep | null = null;

    for (const group of rubric.groups) {
      const gEval = evalNow.groups[group.id];
      if (gEval.remainingRoom <= 0) continue;

      for (const sub of group.subGroups) {
        const sEval = gEval.subGroups[sub.id];
        if (sEval.remainingRoom <= 0) continue;

        for (const item of sub.criteria) {
          if (usedIds.has(item.id)) continue;
          if (constraints.excludeGpaDependent && item.requiresGpa) continue;
          if (EFFORT_RANK[item.effort] > maxEffortRank) continue;

          const curVal = Math.max(0, Math.min(item.maxPoints, workingScores[item.id] ?? 0));
          const rawGain = item.maxPoints - curVal;
          if (rawGain <= 0) continue;

          // Exact marginal gain respecting both subGroup cap and group cap
          const subGain = Math.min(rawGain, sEval.remainingRoom);
          const groupGain = Math.min(subGain, gEval.remainingRoom);
          const totalGain = Math.min(groupGain, rubric.totalMax - evalNow.totalCapped);
          if (totalGain <= 0) continue;

          const effortWeight = EFFORT_META[item.effort].weight;
          const roi = totalGain / effortWeight;
          const wastedPoints = rawGain - totalGain;

          const reason =
            wastedPoints > 0
              ? `Nhận +${totalGain}đ thực tế (chạm trần ${group.code}, dư ${wastedPoints}đ)`
              : `Nhận trọn +${totalGain}đ vào ${group.code} (${sub.code})`;

          const candidate: OptimizationStep = {
            criterion: item,
            groupId: group.id,
            groupCode: group.code,
            groupShortTitle: group.shortTitle,
            subGroupId: sub.id,
            subGroupCode: sub.code,
            subGroupTitle: sub.title,
            currentScore: curVal,
            suggestedTargetScore: item.maxPoints,
            rawGain,
            effectiveGain: totalGain,
            wastedPoints,
            roi,
            reason,
          };

          if (
            !bestCandidate ||
            candidate.roi > bestCandidate.roi ||
            (candidate.roi === bestCandidate.roi &&
              candidate.effectiveGain > bestCandidate.effectiveGain)
          ) {
            bestCandidate = candidate;
          }
        }
      }
    }

    if (!bestCandidate) break;

    usedIds.add(bestCandidate.criterion.id);
    workingScores[bestCandidate.criterion.id] = bestCandidate.suggestedTargetScore;
    steps.push(bestCandidate);
  }

  const projectedEvaluation = evaluateScores(rubric, workingScores);

  // Also compute absolute max possible under current effort/GPA filters
  const maxScores = { ...currentScores };
  for (const group of rubric.groups) {
    for (const sub of group.subGroups) {
      for (const item of sub.criteria) {
        if (constraints.excludeGpaDependent && item.requiresGpa) continue;
        if (EFFORT_RANK[item.effort] > maxEffortRank) continue;
        maxScores[item.id] = item.maxPoints;
      }
    }
  }
  const maxPossibleWithFilters = evaluateScores(rubric, maxScores).totalCapped;

  const gapToTarget = Math.max(0, constraints.targetScore - currentEvaluation.totalCapped);

  return {
    currentEvaluation,
    projectedEvaluation,
    maxPossibleWithFilters,
    steps,
    saturatedGroups,
    saturatedSubGroups,
    gapToTarget,
    isTargetReachable: projectedEvaluation.totalCapped >= constraints.targetScore,
  };
}
