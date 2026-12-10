import { HustEvent, buildCriterionLookup } from '../data/events2026';
import { LeafCriterion, MainGroup, RubricConfig, SubGroup } from '../data/hustRubric2026';
import { ScoreEvaluation, evaluateScores } from './optimizer';

export interface EventAssignment {
  event: HustEvent;
  assignedCriterion: LeafCriterion | null;
  subGroup: SubGroup | null;
  group: MainGroup | null;
  awardedPoints: number;
  effectiveContribution: number;
  alternativeCount: number;
  status: 'assigned' | 'redundant' | 'unmatched';
  note: string;
}

export interface NextEventRecommendation {
  event: HustEvent;
  marginalGain: number;
  projectedTotal: number;
  bestCriterion: LeafCriterion;
  group: MainGroup;
  subGroup: SubGroup;
}

export interface EventOptimizationResult {
  evaluation: ScoreEvaluation;
  scoresByCriterion: Record<string, number>;
  assignments: EventAssignment[];
  usedCount: number;
  redundantCount: number;
  isExactOptimal: boolean;
  recommendations: NextEventRecommendation[];
}

/**
 * Globally optimal Event -> Criterion assignment respecting:
 * 1. Each event can be assigned to AT MOST ONE of its eligible criteria.
 * 2. Two-level hierarchical caps: leaf <= leafMax, sum(subGroup) <= subCap, sum(group) <= groupCap, total <= 100.
 */
export function optimizeEventAssignment(
  rubric: RubricConfig,
  allEvents: HustEvent[],
  selectedEventIds: number[],
  extraManualScores: Record<string, number> = {},
): EventOptimizationResult {
  const { byId } = buildCriterionLookup(rubric);
  const eventMap = new Map<number, HustEvent>();
  for (const ev of allEvents) eventMap.set(ev.id, ev);

  const selectedEvents: HustEvent[] = [];
  const seenIds = new Set<number>();
  for (const id of selectedEventIds) {
    if (seenIds.has(id)) continue;
    const ev = eventMap.get(id);
    if (ev) {
      seenIds.add(id);
      selectedEvents.push(ev);
    }
  }

  // Start with any manual non-event scores (e.g., auto GPA)
  const baseScores: Record<string, number> = { ...extraManualScores };
  const fixedAssignment = new Map<number, string | null>();
  const multiChoiceEvents: HustEvent[] = [];

  // Phase 1: Handle 0-criterion and 1-criterion events deterministically
  for (const ev of selectedEvents) {
    if (ev.matchedCriterionIds.length === 0) {
      fixedAssignment.set(ev.id, null);
    } else if (ev.matchedCriterionIds.length === 1) {
      const cId = ev.matchedCriterionIds[0];
      const entry = byId[cId];
      if (!entry) {
        fixedAssignment.set(ev.id, null);
        continue;
      }
      const cur = baseScores[cId] ?? 0;
      if (cur < entry.criterion.maxPoints) {
        baseScores[cId] = entry.criterion.maxPoints;
        fixedAssignment.set(ev.id, cId);
      } else {
        fixedAssignment.set(ev.id, null);
      }
    } else {
      multiChoiceEvents.push(ev);
    }
  }

  // Filter options for multi-choice events (skip criteria already filled in Phase 1)
  const branchItems = multiChoiceEvents
    .map((ev) => ({
      ev,
      options: ev.matchedCriterionIds.filter((cId) => {
        const entry = byId[cId];
        return entry && (baseScores[cId] ?? 0) < entry.criterion.maxPoints;
      }),
    }))
    .sort((a, b) => a.options.length - b.options.length);

  // Phase 2: Exact Branch-and-Bound for multi-choice events
  const workingScores: Record<string, number> = { ...baseScores };
  let bestScore = evaluateScores(rubric, workingScores).totalCapped;
  let bestUsed = 0;
  let bestChoice: Array<string | null> = new Array(branchItems.length).fill(null);
  const currentChoice: Array<string | null> = new Array(branchItems.length).fill(null);

  // Precompute max single-event gain per branch item for fast upper bound
  const maxItemPoints = branchItems.map((item) =>
    item.options.reduce((mx, cId) => Math.max(mx, byId[cId]?.criterion.maxPoints ?? 0), 0),
  );
  const suffixMaxGain = new Array(branchItems.length + 1).fill(0);
  for (let i = branchItems.length - 1; i >= 0; i--) {
    suffixMaxGain[i] = suffixMaxGain[i + 1] + maxItemPoints[i];
  }

  const MAX_NODES = 60000;
  let visitedNodes = 0;
  let hitBudget = false;

  // Quick greedy warm-start so pruning is immediately tight
  {
    const greedyScores = { ...baseScores };
    const greedyChoice: Array<string | null> = new Array(branchItems.length).fill(null);
    let greedyUsed = 0;
    for (let i = 0; i < branchItems.length; i++) {
      const before = evaluateScores(rubric, greedyScores).totalCapped;
      let bestOpt: string | null = null;
      let bestAfter = before;
      for (const cId of branchItems[i].options) {
        const prevVal = greedyScores[cId] ?? 0;
        const maxVal = byId[cId].criterion.maxPoints;
        if (prevVal >= maxVal) continue;
        greedyScores[cId] = maxVal;
        const after = evaluateScores(rubric, greedyScores).totalCapped;
        greedyScores[cId] = prevVal;
        if (after > bestAfter) {
          bestAfter = after;
          bestOpt = cId;
        }
      }
      if (bestOpt) {
        greedyScores[bestOpt] = byId[bestOpt].criterion.maxPoints;
        greedyChoice[i] = bestOpt;
        greedyUsed++;
      }
    }
    const greedyTotal = evaluateScores(rubric, greedyScores).totalCapped;
    if (greedyTotal > bestScore || (greedyTotal === bestScore && greedyUsed < bestUsed)) {
      bestScore = greedyTotal;
      bestUsed = greedyUsed;
      bestChoice = greedyChoice;
    }
  }

  function dfs(idx: number, usedSoFar: number) {
    if (visitedNodes >= MAX_NODES) {
      hitBudget = true;
      return;
    }
    visitedNodes++;

    const evalNow = evaluateScores(rubric, workingScores);
    const curTotal = evalNow.totalCapped;

    if (idx === branchItems.length) {
      if (curTotal > bestScore || (curTotal === bestScore && usedSoFar < bestUsed)) {
        bestScore = curTotal;
        bestUsed = usedSoFar;
        bestChoice = [...currentChoice];
      }
      return;
    }

    // Admissible upper bound: cannot exceed totalMax or curTotal + remaining max points
    const upperBound = Math.min(rubric.totalMax, curTotal + suffixMaxGain[idx]);
    if (upperBound < bestScore) return;
    if (upperBound === bestScore && usedSoFar >= bestUsed) return;

    const item = branchItems[idx];

    // Order options by immediate marginal gain descending for faster pruning
    const scoredOptions: Array<{ cId: string; gain: number }> = [];
    for (const cId of item.options) {
      const entry = byId[cId];
      if (!entry) continue;
      if ((workingScores[cId] ?? 0) >= entry.criterion.maxPoints) continue;
      const gEval = evalNow.groups[entry.group.id];
      const sEval = gEval.subGroups[entry.subGroup.id];
      const marginal = Math.min(entry.criterion.maxPoints, sEval.remainingRoom, gEval.remainingRoom);
      if (marginal > 0) {
        scoredOptions.push({ cId, gain: marginal });
      }
    }
    scoredOptions.sort((a, b) => b.gain - a.gain);

    for (const opt of scoredOptions) {
      const prev = workingScores[opt.cId] ?? 0;
      workingScores[opt.cId] = byId[opt.cId].criterion.maxPoints;
      currentChoice[idx] = opt.cId;
      dfs(idx + 1, usedSoFar + 1);
      workingScores[opt.cId] = prev;
      currentChoice[idx] = null;
      if (hitBudget) return;
    }

    // Also allow leaving this event unassigned (in case skipping avoids wasting a slot)
    if (scoredOptions.length === 0 || curTotal + suffixMaxGain[idx + 1] >= bestScore) {
      currentChoice[idx] = null;
      dfs(idx + 1, usedSoFar);
    }
  }

  dfs(0, 0);

  // Build final assignment map & final scores
  const finalAssignment = new Map<number, string | null>(fixedAssignment);
  const finalScores: Record<string, number> = { ...baseScores };
  for (let i = 0; i < branchItems.length; i++) {
    const chosen = bestChoice[i];
    finalAssignment.set(branchItems[i].ev.id, chosen);
    if (chosen) {
      finalScores[chosen] = byId[chosen].criterion.maxPoints;
    }
  }

  const finalEval = evaluateScores(rubric, finalScores);

  // Build detailed assignment report with marginal contribution check
  const assignments: EventAssignment[] = selectedEvents.map((ev) => {
    const cId = finalAssignment.get(ev.id) ?? null;
    if (ev.matchedCriterionIds.length === 0) {
      return {
        event: ev,
        assignedCriterion: null,
        subGroup: null,
        group: null,
        awardedPoints: 0,
        effectiveContribution: 0,
        alternativeCount: 0,
        status: 'unmatched',
        note: 'Sự kiện chưa có tiêu chí khớp trong khung 2026-1.',
      };
    }

    if (!cId || !byId[cId]) {
      return {
        event: ev,
        assignedCriterion: null,
        subGroup: null,
        group: null,
        awardedPoints: 0,
        effectiveContribution: 0,
        alternativeCount: ev.matchedCriterionIds.length,
        status: 'redundant',
        note: 'Dư minh chứng — các tiêu chí phù hợp đều đã đủ điểm hoặc chạm trần.',
      };
    }

    const entry = byId[cId];
    // Compute exact marginal contribution by removing this single criterion
    const withoutScores = { ...finalScores, [cId]: extraManualScores[cId] ?? 0 };
    const withoutTotal = evaluateScores(rubric, withoutScores).totalCapped;
    const effectiveContribution = Math.max(0, finalEval.totalCapped - withoutTotal);

    if (effectiveContribution === 0) {
      return {
        event: ev,
        assignedCriterion: entry.criterion,
        subGroup: entry.subGroup,
        group: entry.group,
        awardedPoints: entry.criterion.maxPoints,
        effectiveContribution: 0,
        alternativeCount: ev.matchedCriterionIds.length,
        status: 'redundant',
        note: `${entry.group.code} (${entry.subGroup.code}) đã đủ trần từ các sự kiện khác.`,
      };
    }

    const altNote =
      ev.matchedCriterionIds.length > 1
        ? `Chọn tối ưu trong ${ev.matchedCriterionIds.length} tiêu chí khả dụng`
        : `Tiêu chí duy nhất của sự kiện`;

    return {
      event: ev,
      assignedCriterion: entry.criterion,
      subGroup: entry.subGroup,
      group: entry.group,
      awardedPoints: entry.criterion.maxPoints,
      effectiveContribution,
      alternativeCount: ev.matchedCriterionIds.length,
      status: 'assigned',
      note: altNote,
    };
  });

  // Sort assignments: assigned first (highest effectiveContribution), then redundant
  assignments.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'assigned' ? -1 : b.status === 'assigned' ? 1 : 0;
    }
    return b.effectiveContribution - a.effectiveContribution;
  });

  const usedCount = assignments.filter((a) => a.status === 'assigned').length;
  const redundantCount = assignments.filter((a) => a.status !== 'assigned').length;

  // Phase 3: Recommend top unselected events that yield highest immediate marginal gain
  const recommendations: NextEventRecommendation[] = [];
  if (finalEval.totalCapped < rubric.totalMax) {
    for (const ev of allEvents) {
      if (seenIds.has(ev.id) || ev.matchedCriterionIds.length === 0) continue;
      let bestGain = 0;
      let bestEntry = null;
      for (const cId of ev.matchedCriterionIds) {
        const entry = byId[cId];
        if (!entry) continue;
        if ((finalScores[cId] ?? 0) >= entry.criterion.maxPoints) continue;
        const gEval = finalEval.groups[entry.group.id];
        const sEval = gEval.subGroups[entry.subGroup.id];
        const gain = Math.min(
          entry.criterion.maxPoints,
          sEval.remainingRoom,
          gEval.remainingRoom,
          rubric.totalMax - finalEval.totalCapped,
        );
        if (gain > bestGain) {
          bestGain = gain;
          bestEntry = entry;
        }
      }
      if (bestGain > 0 && bestEntry) {
        recommendations.push({
          event: ev,
          marginalGain: bestGain,
          projectedTotal: finalEval.totalCapped + bestGain,
          bestCriterion: bestEntry.criterion,
          group: bestEntry.group,
          subGroup: bestEntry.subGroup,
        });
      }
    }

    recommendations.sort((a, b) => {
      if (b.marginalGain !== a.marginalGain) return b.marginalGain - a.marginalGain;
      return b.event.id - a.event.id; // Prefer newest events first
    });
  }

  return {
    evaluation: finalEval,
    scoresByCriterion: finalScores,
    assignments,
    usedCount,
    redundantCount,
    isExactOptimal: !hitBudget,
    recommendations: recommendations.slice(0, 12),
  };
}
