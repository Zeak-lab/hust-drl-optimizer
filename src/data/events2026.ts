import rawEvents from '../../data/events-2026-1.json';
import { HUST_RUBRIC_2026_1, LeafCriterion, MainGroup, RubricConfig, SubGroup } from './hustRubric2026';

export interface RawHustEvent {
  id: number;
  title: string;
  criteria: string[];
}

export interface HustEvent extends RawHustEvent {
  matchedCriterionIds: string[];
}

export interface CriterionLookupEntry {
  criterion: LeafCriterion;
  subGroup: SubGroup;
  group: MainGroup;
}

export function normalizeCriterionText(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/chủ chương/g, 'chủ trương')
    .replace(/[.,…:;!?()[\]"'“”‘’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCriterionLookup(rubric: RubricConfig): {
  byId: Record<string, CriterionLookupEntry>;
  byNormalizedTitle: Map<string, string>;
} {
  const byId: Record<string, CriterionLookupEntry> = {};
  const byNormalizedTitle = new Map<string, string>();

  for (const group of rubric.groups) {
    for (const subGroup of group.subGroups) {
      for (const criterion of subGroup.criteria) {
        byId[criterion.id] = { criterion, subGroup, group };
        byNormalizedTitle.set(normalizeCriterionText(criterion.title), criterion.id);
      }
    }
  }
  return { byId, byNormalizedTitle };
}

export const MAX_EVENT_TITLE_WORDS = 10;

export function truncateTitleWords(title: string, maxWords = MAX_EVENT_TITLE_WORDS): string {
  const cleaned = title.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  if (words.length <= maxWords) return cleaned;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

export function resolveEventsWithRubric(
  events: RawHustEvent[],
  rubric: RubricConfig,
): HustEvent[] {
  const { byNormalizedTitle } = buildCriterionLookup(rubric);

  return events.map((ev) => {
    const matched = new Set<string>();
    for (const rawTitle of ev.criteria) {
      const norm = normalizeCriterionText(rawTitle);
      const exact = byNormalizedTitle.get(norm);
      if (exact) {
        matched.add(exact);
      } else {
        // Fallback substring match for minor portal phrasing variants
        for (const [key, id] of byNormalizedTitle.entries()) {
          if (key.includes(norm) || norm.includes(key)) {
            matched.add(id);
            break;
          }
        }
      }
    }
    return {
      ...ev,
      title: truncateTitleWords(ev.title, MAX_EVENT_TITLE_WORDS),
      matchedCriterionIds: Array.from(matched),
    };
  });
}

export const HUST_EVENTS_2026_1: HustEvent[] = resolveEventsWithRubric(
  rawEvents as RawHustEvent[],
  HUST_RUBRIC_2026_1,
);
