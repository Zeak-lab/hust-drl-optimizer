import { describe, expect, it } from 'vitest';
import { HUST_EVENTS_2026_1 } from '../data/events2026';
import { HUST_RUBRIC_2026_1 } from '../data/hustRubric2026';
import { optimizeEventAssignment } from './eventOptimizer';

describe('Exact Event-to-Criterion Optimizer (2026-1)', () => {
  it('resolves all 197 scraped events cleanly against the 2026-1 rubric', () => {
    expect(HUST_EVENTS_2026_1.length).toBeGreaterThanOrEqual(190);
    const matchedEvents = HUST_EVENTS_2026_1.filter((e) => e.matchedCriterionIds.length > 0);
    expect(matchedEvents.length).toBe(HUST_EVENTS_2026_1.length);
  });

  it('optimally routes multi-criteria events to avoid collisions and maximize total score', () => {
    // Event 16040 (Career Day): c1_1_2 (6đ), c2_1_4 (3đ), c4_1_5 (4đ)
    // Event 16038 (SHCD): c1_1_2 (6đ) ONLY
    // Event 16071 (Hyosung): c2_1_4 (3đ) ONLY
    // Optimal assignment MUST assign:
    //   16038 -> c1_1_2 (+6đ)
    //   16071 -> c2_1_4 (+3đ)
    //   16040 -> c4_1_5 (+4đ)  <-- routed away from c1_1_2 and c2_1_4!
    // Total = 6 + 3 + 4 = 13đ!
    const res = optimizeEventAssignment(HUST_RUBRIC_2026_1, HUST_EVENTS_2026_1, [
      16040,
      16038,
      16071,
    ]);

    expect(res.isExactOptimal).toBe(true);
    expect(res.evaluation.totalCapped).toBe(13);
    const careerDay = res.assignments.find((a) => a.event.id === 16040);
    expect(careerDay?.assignedCriterion?.id).toBe('c4_1_5');
    expect(careerDay?.effectiveContribution).toBe(4);
  });

  it('flags redundant events when criteria are already covered', () => {
    // Two identical single-criterion events for c1_2_1 (Họp lớp: 6đ): 16070 and 16053
    const res = optimizeEventAssignment(HUST_RUBRIC_2026_1, HUST_EVENTS_2026_1, [16070, 16053]);
    expect(res.evaluation.totalCapped).toBe(6);
    expect(res.usedCount).toBe(1);
    expect(res.redundantCount).toBe(1);
  });

  it('recommends unselected events that increase total score', () => {
    const res = optimizeEventAssignment(HUST_RUBRIC_2026_1, HUST_EVENTS_2026_1, [16040]);
    expect(res.recommendations.length).toBeGreaterThan(0);
    expect(res.recommendations[0].marginalGain).toBeGreaterThan(0);
  });
});
