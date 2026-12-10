import { describe, expect, it } from 'vitest';
import {
  HUST_RUBRIC_2026_1,
  createEmptyScores,
  createSampleScores,
} from '../data/hustRubric2026';
import { evaluateScores, optimizePlan } from './optimizer';

describe('HUST 2026-1 DRL Optimizer', () => {
  it('computes exact 2-level hierarchical caps for the 2026-1 sample (83 pts)', () => {
    const sample = createSampleScores(HUST_RUBRIC_2026_1);
    const result = evaluateScores(HUST_RUBRIC_2026_1, sample);

    // Sub-group 1.1: 6 + 6 + 4 = 16 -> capped at 15
    expect(result.groups.g1.subGroups.g1_1.rawScore).toBe(16);
    expect(result.groups.g1.subGroups.g1_1.cappedScore).toBe(15);
    expect(result.groups.g1.cappedScore).toBe(21);

    // Group 2: 2.1 = 15/15, 2.2 = 0, 2.3 = 0 -> 15/20
    expect(result.groups.g2.cappedScore).toBe(15);

    // Group 3: 3.1 = 12, 3.2 = 3, 3.3 = min(6, 4+4) = 6 -> sum 21 -> capped at 20
    expect(result.groups.g3.subGroups.g3_3.rawScore).toBe(8);
    expect(result.groups.g3.subGroups.g3_3.cappedScore).toBe(6);
    expect(result.groups.g3.rawSubSum).toBe(21);
    expect(result.groups.g3.cappedScore).toBe(20);
    expect(result.groups.g3.isFull).toBe(true);

    // Group 4: 10/15, Group 5: 17/20
    expect(result.groups.g4.cappedScore).toBe(10);
    expect(result.groups.g5.cappedScore).toBe(17);

    // Total = 21 + 15 + 20 + 10 + 17 = 83
    expect(result.totalCapped).toBe(83);
    expect(result.rank.label).toBe('Tốt');
  });

  it('never suggests criteria in already-saturated groups or sub-groups', () => {
    const sample = createSampleScores(HUST_RUBRIC_2026_1);
    const plan = optimizePlan(HUST_RUBRIC_2026_1, sample, {
      targetScore: 100,
      excludeGpaDependent: false,
      maxEffort: 'longterm',
    });

    // Group 3 is already 20/20 -> no step should belong to g3
    expect(plan.steps.some((s) => s.groupId === 'g3')).toBe(false);
    // Sub-group 1.1 and 2.1 are already 15/15 -> no step should belong to them
    expect(plan.steps.some((s) => s.subGroupId === 'g1_1')).toBe(false);
    expect(plan.steps.some((s) => s.subGroupId === 'g2_1')).toBe(false);

    // Should reach 100/100
    expect(plan.projectedEvaluation.totalCapped).toBe(100);
    expect(plan.isTargetReachable).toBe(true);
  });

  it('respects excludeGpaDependent and maxEffort constraints', () => {
    const empty = createEmptyScores(HUST_RUBRIC_2026_1);
    const plan = optimizePlan(HUST_RUBRIC_2026_1, empty, {
      targetScore: 90,
      excludeGpaDependent: true,
      maxEffort: 'quick',
    });

    for (const step of plan.steps) {
      expect(step.criterion.requiresGpa).not.toBe(true);
      expect(step.criterion.effort).toBe('quick');
    }
  });
});
